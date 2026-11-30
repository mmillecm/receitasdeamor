import type { Ingrediente, Receita, ReceitaIngrediente, Sabor } from "./types";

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
  pesoUnidade: number; // g de 1 unidade pronta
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

/** Nutrientes de uma lista de ingredientes (soma, em valores absolutos) e o peso cru em gramas. */
interface Soma {
  total: Valores;
  peso: number;
  semDados: Set<string>;
  semPeso: Set<string>;
  alerg: Set<string>;
  gluten: boolean;
  lactose: boolean;
}

const somaVazia = (): Soma => ({
  total: zero(),
  peso: 0,
  semDados: new Set(),
  semPeso: new Set(),
  alerg: new Set(),
  gluten: false,
  lactose: false,
});

/** Soma os ingredientes em `s`. `fator` multiplica as quantidades (fração de receita). */
function somar(s: Soma, itens: { ingrediente_id: string; quantidade: number }[], ingredientes: Map<string, Ingrediente>, fator = 1) {
  for (const it of itens) {
    const ing = ingredientes.get(it.ingrediente_id);
    if (!ing || ing.nao_alimento) continue;
    s.gluten ||= ing.contem_gluten;
    s.lactose ||= ing.contem_lactose;
    for (const a of (ing.alergenicos ?? "").split(",")) if (a.trim()) s.alerg.add(a.trim().toLowerCase());

    const g = gramas(ing, Number(it.quantidade));
    if (g == null) {
      s.semPeso.add(ing.nome);
      continue;
    }
    s.peso += g * fator;
    if (ing.kcal == null) {
      s.semDados.add(ing.nome);
      continue;
    }
    for (const n of NUTRIENTES) s.total[n.chave] += ((Number(ing[n.chave] ?? 0) * g) / 100) * fator;
  }
}

/** Peso cru da receita base (soma dos ingredientes em gramas). */
export function pesoCruReceita(itens: { ingrediente_id: string; quantidade: number }[], ingredientes: Map<string, Ingrediente>) {
  const s = somaVazia();
  somar(s, itens, ingredientes);
  return s.peso;
}

export interface Composicao {
  /** Gramas de cada receita base em 1 unidade. */
  partes: { receita_id: string; gramas: number }[];
  /** Ingredientes avulsos em 1 unidade (embalagem não conta). */
  itens: { ingrediente_id: string; quantidade: number }[];
}

/**
 * Tabela de 1 unidade do sabor. Cada receita base entra na proporção
 * gramas usadas ÷ rendimento (peso final), então a perda no forno já fica embutida.
 */
export function calcularTabela(
  sabor: Pick<Sabor, "porcao_g" | "medida_caseira" | "porcoes_embalagem">,
  comp: Composicao,
  ingredientes: Map<string, Ingrediente>,
  receitas: Map<string, Receita>,
  receitaIngredientes: ReceitaIngrediente[],
): Tabela {
  const s = somaVazia();
  let pesoUnidade = 0;

  for (const p of comp.partes) {
    const r = receitas.get(p.receita_id);
    const g = Number(p.gramas);
    if (!r || !(g > 0) || !(r.rendimento_g > 0)) continue;
    pesoUnidade += g;
    const pesoAntes = s.peso;
    somar(s, receitaIngredientes.filter((i) => i.receita_id === r.id), ingredientes, g / r.rendimento_g);
    s.peso = pesoAntes; // o peso da parte é o peso pronto (g), não o cru
  }
  const antes = s.peso;
  somar(s, comp.itens, ingredientes);
  pesoUnidade += s.peso - antes;

  const porcao = Number(sabor.porcao_g ?? pesoUnidade) || 0;
  const por100 = zero();
  const porPorcao = zero();
  const vd: Tabela["vd"] = {};
  for (const n of NUTRIENTES) {
    por100[n.chave] = pesoUnidade ? (s.total[n.chave] / pesoUnidade) * 100 : 0;
    porPorcao[n.chave] = (por100[n.chave] * porcao) / 100;
    if (n.vd) vd[n.chave] = (porPorcao[n.chave] / n.vd) * 100;
  }

  return {
    pesoUnidade,
    porcao,
    medidaCaseira: sabor.medida_caseira || "1 unidade",
    porcoesEmbalagem: Number(sabor.porcoes_embalagem ?? 1),
    por100,
    porPorcao,
    vd,
    lupa: LUPA.filter((l) => por100[l.chave] >= l.limite).map((l) => l.texto),
    semDados: [...s.semDados],
    semPeso: [...s.semPeso],
    gluten: s.gluten,
    lactose: s.lactose,
    alergenicos: [...s.alerg].sort(),
    completa: s.semDados.size === 0 && s.semPeso.size === 0 && pesoUnidade > 0,
  };
}

/** Arredondamento simplificado para exibição (o rótulo final deve seguir a IN 75/2020). */
export function fmtNutriente(v: number, unidade: string): string {
  const f = (n: number, d: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: 0 });
  if (unidade === "kcal" || unidade === "mg") return f(Math.round(v), 0);
  if (v < 0.5) return v < 0.05 ? "0" : f(v, 1);
  return v >= 10 ? f(Math.round(v), 0) : f(v, 1);
}
