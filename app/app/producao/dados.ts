import { supabase } from "@/lib/supabase";
import { ok } from "@/lib/useDados";
import type { CustoSabor, Ingrediente, Produto, ReceitaItem, Sabor } from "@/lib/types";

export const TABELAS_CADASTRO = ["produtos", "sabores", "ingredientes", "receita_itens"];

export interface Cadastro {
  produtos: Produto[];
  sabores: Sabor[];
  ingredientes: Ingrediente[];
  itens: ReceitaItem[];
  custos: Map<string, CustoSabor>;
}

export async function carregarCadastro(): Promise<Cadastro> {
  const sb = supabase();
  const [produtos, sabores, ingredientes, itens, custos] = await Promise.all([
    sb.from("produtos").select("*").order("nome").then(ok<Produto[]>),
    sb.from("sabores").select("*").order("nome").then(ok<Sabor[]>),
    sb.from("ingredientes").select("*").order("nome").then(ok<Ingrediente[]>),
    sb.from("receita_itens").select("*").then(ok<ReceitaItem[]>),
    sb.from("custo_sabor").select("*").then(ok<CustoSabor[]>),
  ]);
  return { produtos, sabores, ingredientes, itens, custos: new Map(custos.map((c) => [c.sabor_id, c])) };
}

export const UNIDADE_ROTULO = { g: "g", ml: "ml", un: "un" } as const;
