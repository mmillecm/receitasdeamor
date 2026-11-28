import type { Ingrediente, ReceitaItem, Sabor } from "./types";

/**
 * Tabela nutricional estimada a partir da receita (RDC 429/2020 e IN 75/2020 da ANVISA).
 * Valores de referência (VDR) para adultos, usados no %VD.
 */
export const NUTRIENTES = [
  { chave: "kcal", rotulo: "Valor energético", unidade: "kcal", vd: 2000, nivel: 0 },
  { chave: "carboidratos_g", rotulo: "Carboidratos totais", unidade: "g", vd: 300, nivel: 0 },
  { chave: "acucares_totais_g", rotulo: "Açúcares totais", unidade: "g", vd: null, nivel: 1 },
  { chave: "acucares_adicionados_g", rotulo: "Açúcares adicionados", unidade: "g", vd: 50, nivel: 1 },
  { chave: "proteinas_g", rotulo: "Proteínas", unidade: "g", vd: 50, nivel: 0 },
  { chave: "gorduras_totais_g", rotulo: "Gorduras totais", unidade: "g", vd: 65, nivel: 0 },
  { chave: "gorduras_saturadas_g", rotulo: "Gorduras saturadas", unidade: "g", vd: 20, nivel: 1 },
  { chave: "gorduras_trans_g", rotulo: "Gorduras trans", unidade: "g", vd: null, nivel: 1 },
  { chave: "fibras_g", rotulo: "Fibra alimentar", unidade: "g", vd: 25, nivel: 0 },
  { chave: "sodio_mg", rotulo: "Sódio", unidade: "mg", vd: 2000, nivel: 0 },
] as const;

export type ChaveNutriente = (typeof NUTRIENTES)[number]["chave"];
export type Valores = Record<ChaveNutriente, number>;

/** Limites da rotulagem frontal (lupa) para alimentos sólidos, por 100 g. */
const LUPA = [
  { chave: "acucares_adicionados_g", limite: 15, texto: "AÇÚCAR ADICIONADO" },
  { chave: "gorduras_saturadas_g", limite: 6, texto: "GORDURA SATURADA" },
  { chave: "sodio_mg", limite: 600, texto: "SÓDIO" },
] as const;

const zero = (): Valores =>
  Object.fromEntries(NUTRIENTES.map((n) => [n.chave, 0])) as Valores;

/** Quantidade do ingrediente na receita convertida para gramas (null = não dá para converter). */
export function gramas(ing: Ingrediente, quantidade: number): number | null {
  if (ing.unidade === "g") return quantidade;
  if (ing.unidade === "ml") return quantidade * (ing.densidade_g_ml ?? 1);
  return ing.peso_unidade_g ? quantidade * ing.peso_unidade_g : null;
}

export const temNutricao = (ing: Ingrediente) => ing.nao_alimento || ing.kcal != null;

export interface Tabela {
  pesoCru: number;
  pesoFinal: number;
  pesoFinalInformado: boolean;
  porcao: number;
  medidaCaseira: string;
  porcoesEmbalagem: number;
  por100: Valores;
  porPorcao: Valores;
  vd: Partial<Record<ChaveNutriente, number>>;
  lupa: string[];
  semDados: string[]; // ingredientes sem informação nutricional
  semPeso: string[]; // em "un" sem peso por unidade
  gluten: boolean;
  lactose: boolean;
  alergenicos: string[];
  completa: boolean;
}

export function calcularTabela(sabor: Sabor, itens: ReceitaItem[], ingredientes: Map<string, Ingrediente>): Tabela {
  const total = zero();
  let pesoCru = 0;
  const semDados: string[] = [];
  const semPeso: string[] = [];
  const alerg = new Set<string>();
  let gluten = false;
  let lactose = false;

  for (const it of itens.filter((i) => i.sabor_id === sabor.id)) {
    const ing = ingredientes.get(it.ingrediente_id);
    if (!ing || ing.nao_alimento) continue;
    gluten ||= ing.contem_gluten;
    lactose ||= ing.contem_lactose;
    for (const a of (ing.alergenicos ?? "").split(",")) if (a.trim()) alerg.add(a.trim().toLowerCase());

    const g = gramas(ing, Number(it.quantidade));
    if (g == null) {
      semPeso.push(ing.nome);
      continue;
    }
    pesoCru += g;
    if (ing.kcal == null) {
      semDados.push(ing.nome);
      continue;
    }
    for (const n of NUTRIENTES) total[n.chave] += (Number(ing[n.chave] ?? 0) * g) / 100;
  }

  const pesoFinalInformado = !!sabor.peso_final_g;
  const pesoFinal = Number(sabor.peso_final_g ?? pesoCru) || 0;
  const porcao = Number(sabor.porcao_g ?? (pesoFinal && sabor.rendimento ? pesoFinal / sabor.rendimento : 0));
  const por100 = zero();
  const porPorcao = zero();
  const vd: Tabela["vd"] = {};
  for (const n of NUTRIENTES) {
    por100[n.chave] = pesoFinal ? (total[n.chave] / pesoFinal) * 100 : 0;
    porPorcao[n.chave] = (por100[n.chave] * porcao) / 100;
    if (n.vd) vd[n.chave] = (porPorcao[n.chave] / n.vd) * 100;
  }

  return {
    pesoCru,
    pesoFinal,
    pesoFinalInformado,
    porcao,
    medidaCaseira: sabor.medida_caseira || "1 unidade",
    porcoesEmbalagem: Number(sabor.porcoes_embalagem ?? 1),
    por100,
    porPorcao,
    vd,
    lupa: LUPA.filter((l) => por100[l.chave] >= l.limite).map((l) => l.texto),
    semDados,
    semPeso,
    gluten,
    lactose,
    alergenicos: [...alerg].sort(),
    completa: semDados.length === 0 && semPeso.length === 0 && pesoFinalInformado && pesoCru > 0,
  };
}

/** Arredondamento simplificado para exibição (o rótulo final deve seguir a IN 75/2020). */
export function fmtNutriente(v: number, unidade: string): string {
  const f = (n: number, d: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: 0 });
  if (unidade === "kcal" || unidade === "mg") return f(Math.round(v), 0);
  if (v < 0.5) return v < 0.05 ? "0" : f(v, 1);
  return v >= 10 ? f(Math.round(v), 0) : f(v, 1);
}
