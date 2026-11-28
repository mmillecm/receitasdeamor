-- =====================================================================
-- Fechar o dia esvazia a bolsa: o que sobrou (contado) volta para a casa.
-- Rode no SQL Editor do Supabase depois do 0003_historico.sql.
-- =====================================================================

alter table public.fechamentos add column unidades_devolvidas integer not null default 0;

create or replace function public.fechar_dia(p_itens jsonb, p_forma_pagamento text default 'dinheiro')
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_item       record;
  v_atual      integer;
  v_falta      integer;
  v_rest       integer;
  v_venda      uuid;
  v_fech       uuid;
  v_contadas   integer := 0;
  v_vendidas   integer := 0;
  v_baixadas   integer := 0;
  v_devolvidas integer := 0;
begin
  if not is_loja() then
    raise exception 'acesso negado';
  end if;

  create temp table _faltas (sabor_id uuid, falta integer, motivo text, preco numeric) on commit drop;

  -- Trava todos os sabores que estão na bolsa (inclusive os que não vieram na contagem).
  perform _travar_sabor(sabor_id)
  from (select distinct sabor_id from estoque_lotes where local = 'bolsa') b;

  for v_item in
    select x.sabor_id, x.contado, x.motivo
    from jsonb_to_recordset(p_itens) as x(sabor_id uuid, contado integer, motivo text)
  loop
    perform _travar_sabor(v_item.sabor_id);
    v_contadas := v_contadas + greatest(coalesce(v_item.contado, 0), 0);
    select coalesce(sum(quantidade), 0) into v_atual
    from estoque_lotes where sabor_id = v_item.sabor_id and local = 'bolsa';
    v_falta := v_atual - greatest(coalesce(v_item.contado, 0), 0);
    continue when v_falta <= 0;
    if v_item.motivo is null or v_item.motivo not in ('venda', 'perda', 'brinde') then
      raise exception 'Escolha o motivo da falta de cada sabor.';
    end if;
    insert into _faltas
    select v_item.sabor_id, v_falta, v_item.motivo, s.preco_venda from sabores s where s.id = v_item.sabor_id;
  end loop;

  insert into fechamentos (unidades_contadas) values (v_contadas) returning id into v_fech;

  -- Vendas não registradas: uma venda sem cliente com todos esses itens.
  if exists (select 1 from _faltas where motivo = 'venda') then
    insert into vendas (forma_pagamento, total, fechamento_id)
    select p_forma_pagamento, sum(falta * preco), v_fech from _faltas where motivo = 'venda'
    returning id into v_venda;
    insert into venda_itens (venda_id, sabor_id, quantidade, preco_unitario)
    select v_venda, sabor_id, falta, preco from _faltas where motivo = 'venda';
  end if;

  for v_item in select * from _faltas loop
    if v_item.motivo = 'venda' then
      v_rest := _consumir_fifo(v_item.sabor_id, 'bolsa', v_item.falta, hoje(), false, 'venda', null, v_venda, null);
      v_vendidas := v_vendidas + v_item.falta - v_rest;
      -- O que sobrar só pode ser de lote vencido: não pode ser venda, entra como perda.
      if v_rest > 0 then
        delete from venda_itens
        where venda_id = v_venda and sabor_id = v_item.sabor_id and quantidade <= v_rest;
        update venda_itens set quantidade = quantidade - v_rest
        where venda_id = v_venda and sabor_id = v_item.sabor_id and quantidade > v_rest;
        v_baixadas := v_baixadas + v_rest
          - _consumir_fifo(v_item.sabor_id, 'bolsa', v_rest, hoje(), true, 'baixa', null, null, 'perda');
      end if;
    else
      v_rest := _consumir_fifo(v_item.sabor_id, 'bolsa', v_item.falta, hoje(), true, 'baixa', null, null, v_item.motivo);
      v_baixadas := v_baixadas + v_item.falta - v_rest;
    end if;
  end loop;

  -- As baixas desta transação pertencem ao fechamento (now() é o mesmo na transação toda).
  update movimentacoes set fechamento_id = v_fech
  where tipo = 'baixa' and data = now() and fechamento_id is null;

  -- O que sobrou na bolsa volta para a casa, lote por lote. A bolsa fica zerada.
  for v_item in
    select lote_id, quantidade from estoque_lotes where local = 'bolsa' and quantidade > 0
  loop
    insert into movimentacoes (lote_id, tipo, origem, destino, quantidade, fechamento_id)
    values (v_item.lote_id, 'transferencia', 'bolsa', 'casa', v_item.quantidade, v_fech);
    v_devolvidas := v_devolvidas + v_item.quantidade;
  end loop;

  -- Ajusta o total da venda (ou remove, se tudo era de lote vencido).
  if v_venda is not null then
    if exists (select 1 from venda_itens where venda_id = v_venda) then
      update vendas set total = (select sum(quantidade * preco_unitario) from venda_itens where venda_id = v_venda)
      where id = v_venda;
    else
      delete from vendas where id = v_venda;
      v_venda := null;
    end if;
  end if;

  update fechamentos set
    unidades_vendidas   = v_vendidas,
    unidades_baixadas   = v_baixadas,
    unidades_devolvidas = v_devolvidas,
    valor_vendas        = coalesce((select total from vendas where id = v_venda), 0)
  where id = v_fech;

  return jsonb_build_object(
    'vendas', case when v_venda is null then 0 else 1 end,
    'unidades_vendidas', v_vendidas,
    'unidades_baixadas', v_baixadas,
    'unidades_devolvidas', v_devolvidas
  );
end $$;

-- ---------------------------------------------------------------------
-- Histórico: a volta para casa aparece dentro do fechamento.
-- ---------------------------------------------------------------------
create or replace view public.historico
with (security_invoker = true) as

-- Vendas (as do fechamento aparecem dentro do fechamento)
select
  'venda:' || v.id      as id,
  v.data                as quando,
  'venda'               as tipo,
  (select string_agg(vi.quantidade || '× ' || s.nome, ', ' order by s.nome)
     from venda_itens vi join sabores s on s.id = vi.sabor_id where vi.venda_id = v.id) as detalhe,
  v.total               as valor,
  v.forma_pagamento     as forma,
  c.nome                as cliente,
  (select sum(vi.quantidade) from venda_itens vi where vi.venda_id = v.id)::integer as unidades
from vendas v
left join clientes c on c.id = v.cliente_id
where v.fechamento_id is null

union all
-- Produção
select
  'producao:' || l.id,
  m.data,
  'producao',
  p.nome || ' ' || s.nome || ' · ' || replace(rtrim(rtrim(l.receitas_feitas::text, '0'), '.'), '.', ',') || ' rec. · vence ' || to_char(l.data_validade, 'DD/MM'),
  round(l.qtd_produzida * l.custo_unitario, 2),
  null, null,
  l.qtd_produzida
from movimentacoes m
join lotes l on l.id = m.lote_id
join sabores s on s.id = l.sabor_id
join produtos p on p.id = s.produto_id
where m.tipo = 'producao'

union all
-- Bolsa carregada / devolvida avulsa (uma linha por operação)
select
  'transferencia:' || t.data || ':' || t.origem,
  t.data,
  case when t.destino = 'bolsa' then 'carregar_bolsa' else 'devolver_casa' end,
  string_agg(t.qtd || '× ' || t.nome, ', ' order by t.nome),
  null, null, null,
  sum(t.qtd)::integer
from (
  select m.data, m.origem, m.destino, s.nome, sum(m.quantidade) as qtd
  from movimentacoes m
  join lotes l on l.id = m.lote_id
  join sabores s on s.id = l.sabor_id
  where m.tipo = 'transferencia' and m.fechamento_id is null
  group by m.data, m.origem, m.destino, s.nome
) t
group by t.data, t.origem, t.destino

union all
-- Baixas avulsas (as do fechamento aparecem dentro do fechamento)
select
  'baixa:' || b.data || ':' || b.motivo,
  b.data,
  'baixa_' || b.motivo,
  string_agg(b.qtd || '× ' || b.nome, ', ' order by b.nome),
  null, null, null,
  sum(b.qtd)::integer
from (
  select m.data, m.motivo, s.nome, sum(m.quantidade) as qtd
  from movimentacoes m
  join lotes l on l.id = m.lote_id
  join sabores s on s.id = l.sabor_id
  where m.tipo = 'baixa' and m.fechamento_id is null
  group by m.data, m.motivo, s.nome
) b
group by b.data, b.motivo

union all
-- Fechamento do dia
select
  'fechamento:' || f.id,
  f.data,
  'fechamento',
  concat_ws(' · ',
    case when f.unidades_vendidas = 0 and f.unidades_baixadas = 0 then 'bolsa conferiu certinho' end,
    (select 'não registradas: ' || string_agg(vi.quantidade || '× ' || s.nome, ', ' order by s.nome)
       from vendas v join venda_itens vi on vi.venda_id = v.id join sabores s on s.id = vi.sabor_id
       where v.fechamento_id = f.id),
    (select string_agg(x.txt, ' · ' order by x.motivo) from (
       select y.motivo, y.motivo || ': ' || string_agg(y.qtd || '× ' || y.nome, ', ' order by y.nome) as txt
       from (
         select m.motivo, s.nome, sum(m.quantidade) as qtd
         from movimentacoes m join lotes l on l.id = m.lote_id join sabores s on s.id = l.sabor_id
         where m.fechamento_id = f.id and m.tipo = 'baixa'
         group by m.motivo, s.nome
       ) y
       group by y.motivo) x),
    (select 'voltou para casa: ' || string_agg(z.qtd || '× ' || z.nome, ', ' order by z.nome)
       from (
         select s.nome, sum(m.quantidade) as qtd
         from movimentacoes m join lotes l on l.id = m.lote_id join sabores s on s.id = l.sabor_id
         where m.fechamento_id = f.id and m.tipo = 'transferencia'
         group by s.nome
       ) z)
  ),
  f.valor_vendas,
  (select v.forma_pagamento from vendas v where v.fechamento_id = f.id limit 1),
  null,
  f.unidades_contadas
from fechamentos f

union all
-- Pagamentos de conta
select
  'pagamento:' || pc.id,
  pc.data,
  'pagamento',
  null,
  pc.valor,
  pc.forma_pagamento,
  c.nome,
  null
from pagamentos_conta pc
join clientes c on c.id = pc.cliente_id;

notify pgrst, 'reload schema';
