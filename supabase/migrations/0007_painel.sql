-- =====================================================================
-- Painel: números da semana (segunda a domingo, no fuso da loja).
-- Rode no SQL Editor do Supabase depois do 0006.
-- =====================================================================

create or replace function public.painel_semana(p_inicio date)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with
  periodo as (
    select p_inicio as ini, p_inicio + 6 as fim
  ),
  v as (
    select vd.*
    from vendas vd, periodo
    where (vd.data at time zone 'America/Sao_Paulo')::date between periodo.ini and periodo.fim
  ),
  m as (
    select mv.tipo, mv.quantidade, l.custo_unitario
    from movimentacoes mv
    join lotes l on l.id = mv.lote_id, periodo
    where (mv.data at time zone 'America/Sao_Paulo')::date between periodo.ini and periodo.fim
  ),
  top as (
    select s.nome as sabor, p.nome as produto,
           sum(vi.quantidade)::integer as unidades,
           sum(vi.quantidade * vi.preco_unitario) as valor
    from venda_itens vi
    join v on v.id = vi.venda_id
    join sabores s on s.id = vi.sabor_id
    join produtos p on p.id = s.produto_id
    group by s.nome, p.nome
    order by unidades desc, valor desc
    limit 5
  )
  select jsonb_build_object(
    'inicio',              (select ini from periodo),
    'fim',                 (select fim from periodo),
    'faturamento',         coalesce((select sum(total) from v), 0),
    'vendas',              (select count(*) from v),
    'faturamento_conta',   coalesce((select sum(total) from v where forma_pagamento = 'conta'), 0),
    'unidades_vendidas',   coalesce((select sum(quantidade) from m where tipo = 'venda'), 0),
    'custo_vendidos',      round(coalesce((select sum(quantidade * custo_unitario) from m where tipo = 'venda'), 0), 2),
    'custo_baixas',        round(coalesce((select sum(quantidade * custo_unitario) from m where tipo = 'baixa'), 0), 2),
    'unidades_baixadas',   coalesce((select sum(quantidade) from m where tipo = 'baixa'), 0),
    'unidades_produzidas', coalesce((select sum(quantidade) from m where tipo = 'producao'), 0),
    'a_receber',           coalesce((select sum(saldo) from saldo_clientes where saldo > 0), 0),
    'clientes_devendo',    (select count(*) from saldo_clientes where saldo > 0),
    'top',                 coalesce((select jsonb_agg(top) from top), '[]'::jsonb)
  )
$$;

revoke execute on function public.painel_semana(date) from public, anon;
grant execute on function public.painel_semana(date) to authenticated;

notify pgrst, 'reload schema';
