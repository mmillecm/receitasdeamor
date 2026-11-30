import { supabase } from "@/lib/supabase";
import { ok } from "@/lib/useDados";
import type {
  CustoReceita,
  CustoSabor,
  Ingrediente,
  Produto,
  Receita,
  ReceitaIngrediente,
  ReceitaItem,
  Sabor,
  SaborReceita,
} from "@/lib/types";

export const TABELAS_CADASTRO = [
  "produtos",
  "sabores",
  "ingredientes",
  "receita_itens",
  "receitas",
  "receita_ingredientes",
  "sabor_receitas",
];

export interface Cadastro {
  produtos: Produto[];
  sabores: Sabor[];
  ingredientes: Ingrediente[];
  /** Itens avulsos de 1 unidade do sabor (embalagem…). */
  itens: ReceitaItem[];
  receitas: Receita[];
  receitaIngredientes: ReceitaIngrediente[];
  /** Gramas de cada receita base em 1 unidade do sabor. */
  saborReceitas: SaborReceita[];
  custos: Map<string, CustoSabor>;
  custosReceita: Map<string, CustoReceita>;
}

export async function carregarCadastro(): Promise<Cadastro> {
  const sb = supabase();
  const [produtos, sabores, ingredientes, itens, receitas, receitaIngredientes, saborReceitas, custos, custosReceita] =
    await Promise.all([
      sb.from("produtos").select("*").order("nome").then(ok<Produto[]>),
      sb.from("sabores").select("*").order("nome").then(ok<Sabor[]>),
      sb.from("ingredientes").select("*").order("nome").then(ok<Ingrediente[]>),
      sb.from("receita_itens").select("*").then(ok<ReceitaItem[]>),
      sb.from("receitas").select("*").order("nome").then(ok<Receita[]>),
      sb.from("receita_ingredientes").select("*").then(ok<ReceitaIngrediente[]>),
      sb.from("sabor_receitas").select("*").then(ok<SaborReceita[]>),
      sb.from("custo_sabor").select("*").then(ok<CustoSabor[]>),
      sb.from("custo_receita").select("*").then(ok<CustoReceita[]>),
    ]);
  return {
    produtos,
    sabores,
    ingredientes,
    itens,
    receitas,
    receitaIngredientes,
    saborReceitas,
    custos: new Map(custos.map((c) => [c.sabor_id, c])),
    custosReceita: new Map(custosReceita.map((c) => [c.receita_id, c])),
  };
}

export const UNIDADE_ROTULO = { g: "g", ml: "ml", un: "un" } as const;
