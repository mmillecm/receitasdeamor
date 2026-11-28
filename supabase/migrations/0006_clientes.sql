-- =====================================================================
-- Clientes: saldo devedor (Regra 6) e resumo de compras.
-- Rode no SQL Editor do Supabase depois do 0005.
-- =====================================================================

-- Saldo = soma das vendas na conta − soma dos pagamentos_conta.
create view public.saldo_clientes
with (security_invoker = true) as
select
  c.id as cliente_id,
  coalesce((select sum(v.total) from vendas v where v.cliente_id = c.id and v.forma_pagamento = 'conta'), 0)::numeric(10,2) as comprado_conta,
  coalesce((select sum(p.valor) from pagamentos_conta p where p.cliente_id = c.id), 0)::numeric(10,2) as pago,
  (coalesce((select sum(v.total) from vendas v where v.cliente_id = c.id and v.forma_pagamento = 'conta'), 0)
   - coalesce((select sum(p.valor) from pagamentos_conta p where p.cliente_id = c.id), 0))::numeric(10,2) as saldo,
  (select count(*) from vendas v where v.cliente_id = c.id)::integer as compras,
  (select coalesce(sum(v.total), 0) from vendas v where v.cliente_id = c.id)::numeric(10,2) as total_comprado,
  (select max(v.data) from vendas v where v.cliente_id = c.id) as ultima_compra
from clientes c;

revoke all on public.saldo_clientes from anon;
grant select on public.saldo_clientes to authenticated;

notify pgrst, 'reload schema';
