-- =====================================================================
-- Receitas de Amor — schema de gestão da confeitaria
-- Rode no SQL Editor do Supabase (ou via `supabase db push`).
-- =====================================================================


-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- "Hoje" no fuso da loja (o servidor do Supabase roda em UTC).
create or replace function public.hoje()
returns date
language sql
stable
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- A sessão é da loja? O usuário único da loja recebe app_metadata.loja = true
-- (veja supabase/README.md). app_metadata só pode ser alterado pelo service role,
-- então mesmo que alguém consiga criar outra conta, ela não acessa nada.
create or replace function public.is_loja()
returns boolean
language sql
stable
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'loja')::boolean, false) $$;

create or replace function public.set_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

create table public.produtos (
  id    uuid primary key default gen_random_uuid(),
  nome  text not null check (length(trim(nome)) > 0),
  ativo boolean not null default true
);

create table public.sabores (
  id            uuid primary key default gen_random_uuid(),
  produto_id    uuid not null references public.produtos (id),
  nome          text not null check (length(trim(nome)) > 0),
  preco_venda   numeric(10,2) not null default 0 check (preco_venda >= 0),
  validade_dias integer not null default 7 check (validade_dias > 0),
  rendimento    integer not null default 1 check (rendimento > 0),   -- unidades por receita
  media_manual  numeric(10,2) check (media_manual >= 0),              -- vendas/dia estimadas
  ativo         boolean not null default true,
  descricao     text,
  foto_url      text,
  no_catalogo   boolean not null default false
);
create index on public.sabores (produto_id);

-- Inclui embalagens (unidade 'un').
create table public.ingredientes (
  id                uuid primary key default gen_random_uuid(),
  nome              text not null check (length(trim(nome)) > 0),
  unidade           text not null check (unidade in ('g', 'ml', 'un')),
  custo_por_unidade numeric(12,5) not null default 0 check (custo_por_unidade >= 0),
  atualizado_em     timestamptz not null default now()
);
create trigger ingredientes_atualizado_em
  before update on public.ingredientes
  for each row execute function public.set_atualizado_em();

create table public.receita_itens (
  sabor_id       uuid not null references public.sabores (id) on delete cascade,
  ingrediente_id uuid not null references public.ingredientes (id),
  quantidade     numeric(12,3) not null check (quantidade > 0),
  primary key (sabor_id, ingrediente_id)
);
create index on public.receita_itens (ingrediente_id);

create table public.lotes (
  id              uuid primary key default gen_random_uuid(),
  sabor_id        uuid not null references public.sabores (id),
  qtd_produzida   integer not null check (qtd_produzida > 0),
  receitas_feitas numeric(8,2) not null check (receitas_feitas > 0),
  data_producao   date not null default public.hoje(),
  data_validade   date not null,
  custo_unitario  numeric(12,4) not null default 0,  -- congelado no momento da produção
  check (data_validade >= data_producao)
);
create index on public.lotes (sabor_id, data_validade);

create table public.pontos (
  id     uuid primary key default gen_random_uuid(),
  nome   text not null check (length(trim(nome)) > 0),
  bairro text
);

create table public.clientes (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (length(trim(nome)) > 0),
  telefone    text,
  aniversario date,
  ponto_id    uuid references public.pontos (id) on delete set null,
  observacoes text,
  ativo       boolean not null default true  -- arquivar em vez de apagar
);

create table public.vendas (
  id              uuid primary key default gen_random_uuid(),  -- pode ser gerado no celular (fila offline)
  data            timestamptz not null default now(),
  cliente_id      uuid references public.clientes (id),
  ponto_id        uuid references public.pontos (id) on delete set null,
  forma_pagamento text not null check (forma_pagamento in ('pix', 'dinheiro', 'cartao', 'conta')),
  desconto        numeric(10,2) not null default 0 check (desconto >= 0),
  total           numeric(10,2) not null check (total >= 0),
  -- Regra 6: venda na conta exige cliente.
  check (forma_pagamento <> 'conta' or cliente_id is not null)
);
create index on public.vendas (data);
create index on public.vendas (cliente_id);

create table public.venda_itens (
  venda_id       uuid not null references public.vendas (id) on delete cascade,
  sabor_id       uuid not null references public.sabores (id),
  quantidade     integer not null check (quantidade > 0),
  preco_unitario numeric(10,2) not null check (preco_unitario >= 0),
  primary key (venda_id, sabor_id)
);
create index on public.venda_itens (sabor_id);

create table public.movimentacoes (
  id         uuid primary key default gen_random_uuid(),
  lote_id    uuid not null references public.lotes (id) on delete cascade,
  tipo       text not null check (tipo in ('producao', 'transferencia', 'venda', 'baixa', 'ajuste')),
  origem     text check (origem in ('casa', 'bolsa')),
  destino    text check (destino in ('casa', 'bolsa')),
  quantidade integer not null check (quantidade > 0),
  data       timestamptz not null default now(),
  venda_id   uuid references public.vendas (id) on delete cascade,
  motivo     text check (motivo in ('consumo_interno', 'perda', 'brinde')),
  -- Forma de cada tipo de movimentação:
  check (
    case tipo
      when 'producao'      then origem is null and destino = 'casa'
      when 'transferencia' then origem is not null and destino is not null and origem <> destino
      when 'venda'         then origem is not null and destino is null and venda_id is not null
      when 'baixa'         then origem is not null and destino is null and motivo is not null
      when 'ajuste'        then (origem is null) <> (destino is null)
    end
  )
);
create index on public.movimentacoes (lote_id);
create index on public.movimentacoes (venda_id);

create table public.pagamentos_conta (
  id              uuid primary key default gen_random_uuid(),
  cliente_id      uuid not null references public.clientes (id),
  valor           numeric(10,2) not null check (valor > 0),
  forma_pagamento text not null check (forma_pagamento in ('pix', 'dinheiro', 'cartao')),
  data            timestamptz not null default now()
);
create index on public.pagamentos_conta (cliente_id);

-- ---------------------------------------------------------------------
-- RLS: só a sessão da loja lê e escreve.
-- ---------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'produtos', 'sabores', 'ingredientes', 'receita_itens', 'lotes', 'movimentacoes',
    'pontos', 'clientes', 'vendas', 'venda_itens', 'pagamentos_conta'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format(
      'create policy loja_tudo on public.%I for all to authenticated
         using (public.is_loja()) with check (public.is_loja())', t);
  end loop;
end $$;

-- Projetos novos do Supabase podem não liberar as tabelas para a API automaticamente.
-- O acesso continua controlado pelo RLS acima.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ---------------------------------------------------------------------
-- Views de cálculo (security_invoker: respeitam o RLS de quem consulta)
-- ---------------------------------------------------------------------

-- Regra 3: custo da receita = soma de quantidade × custo_por_unidade.
create view public.custo_sabor
with (security_invoker = true) as
select
  s.id as sabor_id,
  coalesce(sum(ri.quantidade * i.custo_por_unidade), 0)::numeric(12,4) as custo_receita,
  (coalesce(sum(ri.quantidade * i.custo_por_unidade), 0) / s.rendimento)::numeric(12,4) as custo_unitario
from public.sabores s
left join public.receita_itens ri on ri.sabor_id = s.id
left join public.ingredientes i on i.id = ri.ingrediente_id
group by s.id, s.rendimento;

-- Regra 1: estoque calculado pela soma das movimentações, por lote e local.
create view public.estoque_lotes
with (security_invoker = true) as
with fluxo as (
  select lote_id, destino as local, quantidade from public.movimentacoes where destino is not null
  union all
  select lote_id, origem as local, -quantidade from public.movimentacoes where origem is not null
)
select
  l.id as lote_id,
  l.sabor_id,
  f.local,
  sum(f.quantidade)::integer as quantidade,
  l.data_producao,
  l.data_validade
from fluxo f
join public.lotes l on l.id = f.lote_id
group by l.id, f.local
having sum(f.quantidade) <> 0;

revoke all on public.custo_sabor, public.estoque_lotes from anon;
grant select on public.custo_sabor, public.estoque_lotes to authenticated;

-- ---------------------------------------------------------------------
-- Catálogo público (security definer: o anon só recebe o booleano)
-- ---------------------------------------------------------------------

create view public.catalogo
with (security_invoker = false) as
select
  p.nome        as produto,
  s.nome        as sabor,
  s.descricao,
  s.foto_url,
  s.preco_venda,
  exists (
    select 1
    from public.movimentacoes m
    join public.lotes l on l.id = m.lote_id
    where l.sabor_id = s.id
      and l.data_validade >= public.hoje()
    group by m.lote_id
    having sum(case when m.destino is not null then m.quantidade else 0 end)
         - sum(case when m.origem  is not null then m.quantidade else 0 end) > 0
  ) as disponivel
from public.sabores s
join public.produtos p on p.id = s.produto_id
where s.ativo and p.ativo and s.no_catalogo;

revoke all on public.catalogo from anon, authenticated;
grant select on public.catalogo to anon, authenticated;

-- ---------------------------------------------------------------------
-- RPC: registrar produção (Regra 2)
-- Cria o lote com custo congelado e a movimentação de entrada na casa.
-- ---------------------------------------------------------------------

create or replace function public.registrar_producao(
  p_sabor_id        uuid,
  p_receitas_feitas numeric,
  p_qtd_produzida   integer default null,   -- padrão: receitas × rendimento
  p_data_producao   date    default null,   -- padrão: hoje
  p_data_validade   date    default null    -- padrão: produção + validade_dias
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_sabor  public.sabores;
  v_custo  numeric;
  v_qtd    integer;
  v_prod   date := coalesce(p_data_producao, public.hoje());
  v_lote   uuid;
begin
  if not public.is_loja() then
    raise exception 'acesso negado';
  end if;

  select * into v_sabor from public.sabores where id = p_sabor_id;
  if not found then
    raise exception 'sabor não encontrado';
  end if;
  if p_receitas_feitas is null or p_receitas_feitas <= 0 then
    raise exception 'informe quantas receitas foram feitas';
  end if;

  v_qtd := coalesce(p_qtd_produzida, ceil(p_receitas_feitas * v_sabor.rendimento)::integer);
  if v_qtd <= 0 then
    raise exception 'quantidade produzida deve ser maior que zero';
  end if;

  -- custo por unidade = custo da receita / rendimento (congelado no lote)
  select custo_unitario into v_custo from public.custo_sabor where sabor_id = p_sabor_id;

  insert into public.lotes (sabor_id, qtd_produzida, receitas_feitas, data_producao, data_validade, custo_unitario)
  values (
    p_sabor_id, v_qtd, p_receitas_feitas, v_prod,
    coalesce(p_data_validade, v_prod + v_sabor.validade_dias),
    coalesce(v_custo, 0)
  )
  returning id into v_lote;

  insert into public.movimentacoes (lote_id, tipo, origem, destino, quantidade)
  values (v_lote, 'producao', null, 'casa', v_qtd);

  return v_lote;
end $$;

-- ---------------------------------------------------------------------
-- RPC: sugestão de produção (Regra 8)
-- ---------------------------------------------------------------------

create or replace function public.sugestao_producao(p_dias integer)
returns table (
  sabor_id      uuid,
  produto       text,
  sabor         text,
  rendimento    integer,
  media_diaria  numeric,
  fonte_media   text,      -- 'historico' | 'manual' | 'produto' | 'sem_dados'
  estoque_util  integer,
  necessidade   integer,
  receitas      integer
)
language sql
stable
security invoker
set search_path = public
as $$
  with base as (
    select s.id, s.produto_id, p.nome as produto, s.nome as sabor, s.rendimento, s.media_manual,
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
        when m.tem_historico           then m.media_14
        when m.media_manual is not null then m.media_manual
        when mp.media is not null       then mp.media
        else 0
      end as media,
      case
        when m.tem_historico           then 'historico'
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
    f.id, f.produto, f.sabor, f.rendimento,
    round(f.media, 2),
    f.fonte,
    f.estoque,
    ceil(f.media * p_dias - f.estoque)::integer,
    ceil((f.media * p_dias - f.estoque) / f.rendimento)::integer
  from final f
  where f.media * p_dias - f.estoque > 0
  order by f.produto, f.sabor
$$;

revoke execute on function public.registrar_producao(uuid, numeric, integer, date, date) from public, anon;
revoke execute on function public.sugestao_producao(integer) from public, anon;
grant execute on function public.registrar_producao(uuid, numeric, integer, date, date) to authenticated;
grant execute on function public.sugestao_producao(integer) to authenticated;

-- ---------------------------------------------------------------------
-- Storage: bucket público "fotos" (leitura pública, escrita só da loja)
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do update set public = true;

create policy "fotos: loja envia"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.is_loja());

create policy "fotos: loja altera"
  on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and public.is_loja());

create policy "fotos: loja apaga"
  on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and public.is_loja());

-- ---------------------------------------------------------------------
-- Realtime: os dois sócios veem as mudanças um do outro na hora.
-- ---------------------------------------------------------------------

alter publication supabase_realtime add table
  public.produtos, public.sabores, public.ingredientes, public.receita_itens,
  public.lotes, public.movimentacoes, public.pontos, public.clientes,
  public.vendas, public.venda_itens, public.pagamentos_conta;
