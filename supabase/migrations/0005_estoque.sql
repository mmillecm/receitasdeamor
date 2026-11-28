-- =====================================================================
-- Estoque: baixa com motivo e baixa dos lotes vencidos.
-- Rode no SQL Editor do Supabase depois do 0004.
-- =====================================================================

-- Baixa de um lote específico num local (o usuário escolhe o lote na tela).
create or replace function public.dar_baixa(
  p_lote       uuid,
  p_local      text,
  p_quantidade integer,
  p_motivo     text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_sabor uuid;
  v_tem   integer;
begin
  if not is_loja() then
    raise exception 'acesso negado';
  end if;
  if p_motivo is null or p_motivo not in ('perda', 'brinde', 'consumo_interno') then
    raise exception 'Escolha o motivo da baixa.';
  end if;
  if p_local not in ('casa', 'bolsa') then
    raise exception 'Local inválido.';
  end if;
  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'Informe a quantidade.';
  end if;

  select sabor_id into v_sabor from lotes where id = p_lote;
  if v_sabor is null then
    raise exception 'Lote não encontrado.';
  end if;
  perform _travar_sabor(v_sabor);

  select coalesce(sum(quantidade), 0) into v_tem
  from estoque_lotes where lote_id = p_lote and local = p_local;
  if v_tem < p_quantidade then
    raise exception 'Só há % un deste lote na %.', v_tem, p_local;
  end if;

  insert into movimentacoes (lote_id, tipo, origem, quantidade, motivo)
  values (p_lote, 'baixa', p_local, p_quantidade, p_motivo);
end $$;

-- Tira do estoque (como perda) tudo o que já venceu, na casa e na bolsa.
create or replace function public.baixar_vencidos()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_lin   record;
  v_total integer := 0;
begin
  if not is_loja() then
    raise exception 'acesso negado';
  end if;

  perform _travar_sabor(sabor_id)
  from (select distinct sabor_id from estoque_lotes where data_validade < hoje()) s;

  for v_lin in
    select lote_id, local, quantidade
    from estoque_lotes
    where data_validade < hoje() and quantidade > 0
  loop
    insert into movimentacoes (lote_id, tipo, origem, quantidade, motivo)
    values (v_lin.lote_id, 'baixa', v_lin.local, v_lin.quantidade, 'perda');
    v_total := v_total + v_lin.quantidade;
  end loop;

  return v_total;
end $$;

revoke execute on function public.dar_baixa(uuid, text, integer, text) from public, anon;
revoke execute on function public.baixar_vencidos() from public, anon;
grant execute on function public.dar_baixa(uuid, text, integer, text) to authenticated;
grant execute on function public.baixar_vencidos() to authenticated;

notify pgrst, 'reload schema';
