-- =====================================================================
-- Vender: venda, carregar bolsa e fechar o dia (FIFO por validade)
-- Rode no SQL Editor do Supabase depois do 0001_schema.sql.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Consome estoque de um sabor num local, do lote que vence antes (Regra 4).
-- Grava uma movimentação por lote usado e devolve quanto NÃO conseguiu consumir.
-- ---------------------------------------------------------------------
create or replace function public._consumir_fifo(
  p_sabor    uuid,
  p_origem   text,      -- 'casa' | 'bolsa'
  p_qtd      integer,
  p_ref      date,      -- data de referência para validade
  p_vencidos boolean,   -- true: também consome lotes vencidos (perda/brinde)
  p_tipo     text,
  p_destino  text,
  p_venda    uuid,
  p_motivo   text
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_rest integer := p_qtd;
  v_lote record;
  v_usa  integer;
begin
  for v_lote in
    select e.lote_id, e.quantidade
    from estoque_lotes e
    where e.sabor_id = p_sabor
      and e.local = p_origem
      and e.quantidade > 0
      and (p_vencidos or e.data_validade >= p_ref)
    order by e.data_validade, e.data_producao
  loop
    exit when v_rest <= 0;
    v_usa := least(v_rest, v_lote.quantidade);
    insert into movimentacoes (lote_id, tipo, origem, destino, quantidade, venda_id, motivo)
    values (v_lote.lote_id, p_tipo, p_origem, p_destino, v_usa, p_venda, p_motivo);
    v_rest := v_rest - v_usa;
  end loop;
  return v_rest;
end $$;

-- Serializa operações de estoque do mesmo sabor (os dois sócios ao mesmo tempo).
create or replace function public._travar_sabor(p_sabor uuid)
returns void
language sql
as $$ select pg_advisory_xact_lock(hashtext('sabor:' || p_sabor::text)) $$;

-- ---------------------------------------------------------------------
-- Registrar venda (idempotente: a fila offline pode reenviar a mesma venda).
-- p_venda = {id, data, cliente_id, ponto_id, forma_pagamento, desconto,
--            itens: [{sabor_id, quantidade, preco_unitario}]}
-- Consome da bolsa (FIFO, sem vencidos na data da venda); se faltar, da casa.
-- ---------------------------------------------------------------------
create or replace function public.registrar_venda(p_venda jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id       uuid := coalesce((p_venda ->> 'id')::uuid, gen_random_uuid());
  v_data     timestamptz := coalesce((p_venda ->> 'data')::timestamptz, now());
  v_ref      date := (v_data at time zone 'America/Sao_Paulo')::date;
  v_desconto numeric := coalesce((p_venda ->> 'desconto')::numeric, 0);
  v_subtotal numeric;
  v_item     record;
  v_rest     integer;
  v_nome     text;
begin
  if not is_loja() then
    raise exception 'acesso negado';
  end if;
  if exists (select 1 from vendas where id = v_id) then
    return v_id;  -- já registrada
  end if;
  if jsonb_array_length(coalesce(p_venda -> 'itens', '[]'::jsonb)) = 0 then
    raise exception 'venda sem itens';
  end if;

  select sum(x.quantidade * x.preco_unitario) into v_subtotal
  from jsonb_to_recordset(p_venda -> 'itens') as x(sabor_id uuid, quantidade integer, preco_unitario numeric);

  insert into vendas (id, data, cliente_id, ponto_id, forma_pagamento, desconto, total)
  values (
    v_id, v_data,
    nullif(p_venda ->> 'cliente_id', '')::uuid,
    nullif(p_venda ->> 'ponto_id', '')::uuid,
    p_venda ->> 'forma_pagamento',
    v_desconto,
    greatest(v_subtotal - v_desconto, 0)
  );

  for v_item in
    select x.sabor_id, sum(x.quantidade)::integer as quantidade, max(x.preco_unitario) as preco_unitario
    from jsonb_to_recordset(p_venda -> 'itens') as x(sabor_id uuid, quantidade integer, preco_unitario numeric)
    group by x.sabor_id
  loop
    insert into venda_itens (venda_id, sabor_id, quantidade, preco_unitario)
    values (v_id, v_item.sabor_id, v_item.quantidade, v_item.preco_unitario);

    perform _travar_sabor(v_item.sabor_id);
    v_rest := _consumir_fifo(v_item.sabor_id, 'bolsa', v_item.quantidade, v_ref, false, 'venda', null, v_id, null);
    if v_rest > 0 then
      v_rest := _consumir_fifo(v_item.sabor_id, 'casa', v_rest, v_ref, false, 'venda', null, v_id, null);
    end if;
    if v_rest > 0 then
      select nome into v_nome from sabores where id = v_item.sabor_id;
      raise exception 'Estoque insuficiente de %: faltam % un (lotes vencidos não podem ser vendidos).', v_nome, v_rest;
    end if;
  end loop;

  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- Carregar bolsa: casa → bolsa, lote que vence antes primeiro.
-- p_itens = [{sabor_id, quantidade}]
-- ---------------------------------------------------------------------
create or replace function public.carregar_bolsa(p_itens jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_item record;
  v_rest integer;
  v_nome text;
begin
  if not is_loja() then
    raise exception 'acesso negado';
  end if;
  for v_item in
    select x.sabor_id, sum(x.quantidade)::integer as quantidade
    from jsonb_to_recordset(p_itens) as x(sabor_id uuid, quantidade integer)
    where x.quantidade > 0
    group by x.sabor_id
  loop
    perform _travar_sabor(v_item.sabor_id);
    v_rest := _consumir_fifo(v_item.sabor_id, 'casa', v_item.quantidade, hoje(), false, 'transferencia', 'bolsa', null, null);
    if v_rest > 0 then
      select nome into v_nome from sabores where id = v_item.sabor_id;
      raise exception 'Não há % un de % na casa (sem contar vencidos).', v_item.quantidade, v_nome;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Fechar o dia (Regra 7). p_itens = [{sabor_id, contado, motivo}]
--   motivo: 'venda' (venda não registrada, vira venda sem cliente), 'perda' ou 'brinde'.
-- A falta é calculada aqui: estoque da bolsa (todos os lotes) − contagem.
-- Retorna {vendas, unidades_vendidas, unidades_baixadas}.
-- ---------------------------------------------------------------------
create or replace function public.fechar_dia(p_itens jsonb, p_forma_pagamento text default 'dinheiro')
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_item     record;
  v_atual    integer;
  v_falta    integer;
  v_rest     integer;
  v_venda    uuid;
  v_vendidas integer := 0;
  v_baixadas integer := 0;
begin
  if not is_loja() then
    raise exception 'acesso negado';
  end if;

  create temp table _faltas (sabor_id uuid, falta integer, motivo text, preco numeric) on commit drop;

  for v_item in
    select x.sabor_id, x.contado, x.motivo
    from jsonb_to_recordset(p_itens) as x(sabor_id uuid, contado integer, motivo text)
  loop
    perform _travar_sabor(v_item.sabor_id);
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

  -- Vendas não registradas: uma venda sem cliente com todos esses itens.
  if exists (select 1 from _faltas where motivo = 'venda') then
    insert into vendas (forma_pagamento, total)
    select p_forma_pagamento, sum(falta * preco) from _faltas where motivo = 'venda'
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

  return jsonb_build_object(
    'vendas', case when v_venda is null then 0 else 1 end,
    'unidades_vendidas', v_vendidas,
    'unidades_baixadas', v_baixadas
  );
end $$;

-- ---------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------
revoke execute on function public._consumir_fifo(uuid, text, integer, date, boolean, text, text, uuid, text) from public, anon;
revoke execute on function public._travar_sabor(uuid) from public, anon;
revoke execute on function public.registrar_venda(jsonb) from public, anon;
revoke execute on function public.carregar_bolsa(jsonb) from public, anon;
revoke execute on function public.fechar_dia(jsonb, text) from public, anon;
grant execute on function public._consumir_fifo(uuid, text, integer, date, boolean, text, text, uuid, text) to authenticated;
grant execute on function public._travar_sabor(uuid) to authenticated;
grant execute on function public.registrar_venda(jsonb) to authenticated;
grant execute on function public.carregar_bolsa(jsonb) to authenticated;
grant execute on function public.fechar_dia(jsonb, text) to authenticated;
