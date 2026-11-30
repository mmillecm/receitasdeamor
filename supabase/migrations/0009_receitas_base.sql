-- =====================================================================
-- Receitas base (massas, recheios…) e sabor montado POR UNIDADE.
-- Rode no SQL Editor do Supabase depois do 0008.
--
--   Ingredientes ─► Receitas base (rendem X g, peso final)
--                          │
--   Sabor = 1 unidade: gramas de cada receita base + itens avulsos (embalagem…)
--   Lote  = quantas unidades ficaram prontas × custo da unidade.
--
-- ATENÇÃO: apaga TODOS os dados (eram de teste) para aplicar o novo modelo.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Zera os dados de teste
-- ---------------------------------------------------------------------
truncate table
  public.movimentacoes, public.venda_itens, public.vendas, public.fechamentos,
  public.pagamentos_conta, public.lotes, public.receita_itens, public.sabores,
  public.produtos, public.ingredientes, public.clientes, public.pontos
  cascade;

-- ---------------------------------------------------------------------
-- 1. Receitas base
-- ---------------------------------------------------------------------
create table public.receitas (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (length(trim(nome)) > 0),
  rendimento_g  numeric(10,1) not null check (rendimento_g > 0),  -- peso FINAL (massa: depois de assada)
  ativo         boolean not null default true,
  atualizado_em timestamptz not null default now()
);
create trigger receitas_atualizado_em
  before update on public.receitas
  for each row execute function public.set_atualizado_em();

-- Ingredientes da receita base (quantidade na unidade do ingrediente).
create table public.receita_ingredientes (
  receita_id     uuid not null references public.receitas (id) on delete cascade,
  ingrediente_id uuid not null references public.ingredientes (id),
  quantidade     numeric(12,3) not null check (quantidade > 0),
  primary key (receita_id, ingrediente_id)
);
create index on public.receita_ingredientes (ingrediente_id);

-- Quanto de cada receita base vai em 1 unidade do sabor.
create table public.sabor_receitas (
  sabor_id   uuid not null references public.sabores (id) on delete cascade,
  receita_id uuid not null references public.receitas (id),
  gramas     numeric(10,2) not null check (gramas > 0),
  primary key (sabor_id, receita_id)
);
create index on public.sabor_receitas (receita_id);

-- receita_itens continua ligando sabor → ingrediente, agora POR UNIDADE
-- (embalagem, decoração, ingrediente avulso).
comment on table public.receita_itens is 'Itens avulsos de 1 unidade do sabor (embalagem, decoração…).';

-- ---------------------------------------------------------------------
-- 2. Views de custo (precisam sair antes de remover sabores.rendimento)
-- ---------------------------------------------------------------------
drop function if exists public.sugestao_producao(integer);
drop function if exists public.registrar_producao(uuid, numeric, integer, date, date);
drop view if exists public.custo_sabor;

create view public.custo_receita
with (security_invoker = true) as
select
  r.id as receita_id,
  coalesce(sum(ri.quantidade * i.custo_por_unidade), 0)::numeric(12,4) as custo_total,
  (coalesce(sum(ri.quantidade * i.custo_por_unidade), 0) / r.rendimento_g)::numeric(14,6) as custo_por_g
from public.receitas r
left join public.receita_ingredientes ri on ri.receita_id = r.id
left join public.ingredientes i on i.id = ri.ingrediente_id
group by r.id, r.rendimento_g;

-- Custo de 1 unidade = Σ gramas × custo/g das receitas base + Σ itens avulsos.
create view public.custo_sabor
with (security_invoker = true) as
select
  s.id as sabor_id,
  (
    coalesce((select sum(sr.gramas * cr.custo_por_g)
              from public.sabor_receitas sr
              join public.custo_receita cr on cr.receita_id = sr.receita_id
              where sr.sabor_id = s.id), 0)
    + coalesce((select sum(it.quantidade * i.custo_por_unidade)
                from public.receita_itens it
                join public.ingredientes i on i.id = it.ingrediente_id
                where it.sabor_id = s.id), 0)
  )::numeric(12,4) as custo_unitario
from public.sabores s;

revoke all on public.custo_receita, public.custo_sabor from anon;
grant select on public.custo_receita, public.custo_sabor to authenticated;

-- ---------------------------------------------------------------------
-- 3. Histórico sem "receitas feitas" (precisa sair antes de remover a coluna)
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
  p.nome || ' ' || s.nome || ' · vence ' || to_char(l.data_validade, 'DD/MM'),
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

-- ---------------------------------------------------------------------
-- 4. Colunas que deixam de existir
-- ---------------------------------------------------------------------
alter table public.sabores
  drop column rendimento,      -- o sabor agora é 1 unidade
  drop column peso_final_g;    -- peso da unidade = soma das gramas da composição
comment on column public.sabores.porcao_g is 'Porção do rótulo; vazio = peso de 1 unidade.';

alter table public.lotes drop column receitas_feitas;  -- o lote é só a quantidade pronta

-- ---------------------------------------------------------------------
-- 5. RPC: registrar produção (unidades prontas)
-- ---------------------------------------------------------------------
create or replace function public.registrar_producao(
  p_sabor_id      uuid,
  p_qtd_produzida integer,
  p_data_producao date default null,   -- padrão: hoje
  p_data_validade date default null    -- padrão: produção + validade_dias
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_sabor public.sabores;
  v_custo numeric;
  v_prod  date := coalesce(p_data_producao, public.hoje());
  v_lote  uuid;
begin
  if not public.is_loja() then
    raise exception 'acesso negado';
  end if;

  select * into v_sabor from public.sabores where id = p_sabor_id;
  if not found then
    raise exception 'sabor não encontrado';
  end if;
  if p_qtd_produzida is null or p_qtd_produzida <= 0 then
    raise exception 'informe quantas unidades ficaram prontas';
  end if;

  -- custo da unidade congelado no lote
  select custo_unitario into v_custo from public.custo_sabor where sabor_id = p_sabor_id;

  insert into public.lotes (sabor_id, qtd_produzida, data_producao, data_validade, custo_unitario)
  values (
    p_sabor_id, p_qtd_produzida, v_prod,
    coalesce(p_data_validade, v_prod + v_sabor.validade_dias),
    coalesce(v_custo, 0)
  )
  returning id into v_lote;

  insert into public.movimentacoes (lote_id, tipo, origem, destino, quantidade)
  values (v_lote, 'producao', null, 'casa', p_qtd_produzida);

  return v_lote;
end $$;

-- ---------------------------------------------------------------------
-- 6. RPC: sugestão de produção, em unidades
-- ---------------------------------------------------------------------
create or replace function public.sugestao_producao(p_dias integer)
returns table (
  sabor_id      uuid,
  produto       text,
  sabor         text,
  media_diaria  numeric,
  fonte_media   text,      -- 'historico' | 'manual' | 'produto' | 'sem_dados'
  estoque_util  integer,
  necessidade   integer    -- unidades a produzir
)
language sql
stable
security invoker
set search_path = public
as $$
  with base as (
    select s.id, s.produto_id, p.nome as produto, s.nome as sabor, s.media_manual,
           (select min(l.data_producao) from lotes l where l.sabor_id = s.id) as primeira_producao
    from sabores s
    join produtos p on p.id = s.produto_id
    where s.ativo and p.ativo
  ),
  vendido as (
    select vi.sabor_id, sum(vi.quantidade)::numeric as qtd
    from venda_itens vi
    join vendas v on v.id = vi.venda_id
    where (v.data at time zone 'America/Sao_Paulo')::date >  hoje() - 14
      and (v.data at time zone 'America/Sao_Paulo')::date <= hoje()
    group by vi.sabor_id
  ),
  medias as (
    select b.*,
           (b.primeira_producao is not null and b.primeira_producao <= hoje() - 14) as tem_historico,
           coalesce(vd.qtd, 0) / 14.0 as media_14
    from base b
    left join vendido vd on vd.sabor_id = b.id
  ),
  media_produto as (
    select produto_id, avg(media_14) as media
    from medias where tem_historico
    group by produto_id
  ),
  final as (
    select m.*,
      case
        when m.tem_historico            then m.media_14
        when m.media_manual is not null then m.media_manual
        when mp.media is not null       then mp.media
        else 0
      end as media,
      case
        when m.tem_historico            then 'historico'
        when m.media_manual is not null then 'manual'
        when mp.media is not null       then 'produto'
        else 'sem_dados'
      end as fonte,
      coalesce((
        select sum(e.quantidade) from estoque_lotes e
        where e.sabor_id = m.id
          and e.data_validade >= hoje() + p_dias   -- não vence antes da próxima produção
      ), 0)::integer as estoque
    from medias m
    left join media_produto mp on mp.produto_id = m.produto_id
  )
  select
    f.id, f.produto, f.sabor,
    round(f.media, 2),
    f.fonte,
    f.estoque,
    ceil(f.media * p_dias - f.estoque)::integer
  from final f
  where f.media * p_dias - f.estoque > 0
  order by f.produto, f.sabor
$$;

revoke execute on function public.registrar_producao(uuid, integer, date, date) from public, anon;
revoke execute on function public.sugestao_producao(integer) from public, anon;
grant execute on function public.registrar_producao(uuid, integer, date, date) to authenticated;
grant execute on function public.sugestao_producao(integer) to authenticated;

-- ---------------------------------------------------------------------
-- 7. RLS e Realtime das tabelas novas
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['receitas', 'receita_ingredientes', 'sabor_receitas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format(
      'create policy loja_tudo on public.%I for all to authenticated
         using (public.is_loja()) with check (public.is_loja())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter publication supabase_realtime add table
  public.receitas, public.receita_ingredientes, public.sabor_receitas;

notify pgrst, 'reload schema';
