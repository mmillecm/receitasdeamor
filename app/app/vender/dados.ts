import { supabase } from "@/lib/supabase";
import { ok } from "@/lib/useDados";
import { diasAte, hojeISO } from "@/lib/format";

export interface SaborVenda {
  id: string;
  nome: string;
  produto: string;
  preco: number;
  bolsa: number; // não vencido
  casa: number; // não vencido
  venceBolsa: number | null; // dias até o lote da bolsa que vence antes
  venceCasa: number | null;
}

export interface DadosVender {
  sabores: SaborVenda[];
  clientes: { id: string; nome: string }[];
  pontos: { id: string; nome: string; bairro: string | null }[];
  doCache: boolean;
}

export const TABELAS_VENDER = ["movimentacoes", "lotes", "sabores", "produtos", "clientes", "pontos"];

const CACHE = "rda-cache-vender";

/** Carrega o necessário para vender. Sem internet, usa a última cópia salva no celular. */
export async function carregarVender(): Promise<DadosVender> {
  try {
    const sb = supabase();
    const [todosSabores, produtos, estoque, clientes, pontos] = await Promise.all([
      sb
        .from("sabores")
        .select("id, nome, preco_venda, produto_id")
        .eq("ativo", true)
        .order("nome")
        .then(ok<{ id: string; nome: string; preco_venda: number; produto_id: string }[]>),
      sb.from("produtos").select("id, nome").eq("ativo", true).then(ok<{ id: string; nome: string }[]>),
      sb
        .from("estoque_lotes")
        .select("sabor_id, local, quantidade, data_validade")
        .gte("data_validade", hojeISO())
        .gt("quantidade", 0)
        .then(ok<{ sabor_id: string; local: "casa" | "bolsa"; quantidade: number; data_validade: string }[]>),
      sb.from("clientes").select("id, nome").eq("ativo", true).order("nome").then(ok<{ id: string; nome: string }[]>),
      sb.from("pontos").select("id, nome, bairro").order("nome").then(ok<DadosVender["pontos"]>),
    ]);

    const nomeProduto = new Map(produtos.map((p) => [p.id, p.nome]));
    const sabores = todosSabores.filter((s) => nomeProduto.has(s.produto_id)); // só de produtos ativos

    const lista: SaborVenda[] = sabores.map((s) => {
      const linhas = estoque.filter((e) => e.sabor_id === s.id);
      const soma = (l: string) => linhas.filter((e) => e.local === l).reduce((t, e) => t + e.quantidade, 0);
      const vence = (l: string) => {
        const d = linhas.filter((e) => e.local === l).map((e) => diasAte(e.data_validade));
        return d.length ? Math.min(...d) : null;
      };
      return {
        id: s.id,
        nome: s.nome,
        produto: nomeProduto.get(s.produto_id) ?? "",
        preco: Number(s.preco_venda),
        bolsa: soma("bolsa"),
        casa: soma("casa"),
        venceBolsa: vence("bolsa"),
        venceCasa: vence("casa"),
      };
    });

    const dados: DadosVender = { sabores: lista, clientes, pontos, doCache: false };
    localStorage.setItem(CACHE, JSON.stringify(dados));
    return dados;
  } catch (e) {
    const salvo = localStorage.getItem(CACHE);
    if (salvo) return { ...(JSON.parse(salvo) as DadosVender), doCache: true };
    throw e;
  }
}

/** UUID v4. crypto.randomUUID só existe em HTTPS/localhost; no Wi-Fi (http://192.168…) usa o fallback. */
export function novoId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
