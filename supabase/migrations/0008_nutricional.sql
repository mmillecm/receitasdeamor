-- =====================================================================
-- Tabela nutricional: nutrientes dos ingredientes e peso/porção dos sabores.
-- Rode no SQL Editor do Supabase depois do 0007.
-- Todos os campos são opcionais: a tabela avisa o que falta.
-- =====================================================================

-- Ingredientes: valores por 100 g (ou 100 ml), como no rótulo ou na TACO.
alter table public.ingredientes
  add column kcal                   numeric(8,2)  check (kcal >= 0),
  add column carboidratos_g         numeric(8,2)  check (carboidratos_g >= 0),
  add column acucares_totais_g      numeric(8,2)  check (acucares_totais_g >= 0),
  add column acucares_adicionados_g numeric(8,2)  check (acucares_adicionados_g >= 0),
  add column proteinas_g            numeric(8,2)  check (proteinas_g >= 0),
  add column gorduras_totais_g      numeric(8,2)  check (gorduras_totais_g >= 0),
  add column gorduras_saturadas_g   numeric(8,2)  check (gorduras_saturadas_g >= 0),
  add column gorduras_trans_g       numeric(8,2)  check (gorduras_trans_g >= 0),
  add column fibras_g               numeric(8,2)  check (fibras_g >= 0),
  add column sodio_mg               numeric(9,2)  check (sodio_mg >= 0),
  -- Conversões para gramas
  add column peso_unidade_g         numeric(8,2)  check (peso_unidade_g > 0),   -- ingredientes em "un" (ex.: 1 ovo = 50 g)
  add column densidade_g_ml         numeric(6,3)  check (densidade_g_ml > 0),   -- ingredientes em "ml" (vazio = 1 g/ml)
  -- Embalagens e afins não entram no cálculo
  add column nao_alimento           boolean not null default false,
  -- Alérgenos e declarações obrigatórias
  add column contem_gluten          boolean not null default false,
  add column contem_lactose         boolean not null default false,
  add column alergenicos            text,     -- ex.: "amêndoa, castanha-de-caju, ovo"
  add column fonte_nutricional      text;     -- ex.: "rótulo Marca X", "TACO"

-- Sabores: peso depois de pronto e porção do rótulo.
alter table public.sabores
  add column peso_final_g        numeric(9,1) check (peso_final_g > 0),   -- peso da receita inteira depois de assada
  add column porcao_g            numeric(8,1) check (porcao_g > 0),       -- vazio = peso final ÷ rendimento
  add column medida_caseira      text,                                     -- ex.: "1 unidade", "1 fatia"
  add column porcoes_embalagem   numeric(6,1) check (porcoes_embalagem > 0);  -- vazio = 1

notify pgrst, 'reload schema';
