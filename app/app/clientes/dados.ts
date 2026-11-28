import { supabase } from "@/lib/supabase";
import { ok } from "@/lib/useDados";

export interface Cliente {
  id: string;
  nome: string;
  telefone: string | null;
  aniversario: string | null;
  ponto_id: string | null;
  observacoes: string | null;
  ativo: boolean;
}

export interface Ponto {
  id: string;
  nome: string;
  bairro: string | null;
}

export interface Saldo {
  cliente_id: string;
  comprado_conta: number;
  pago: number;
  saldo: number;
  compras: number;
  total_comprado: number;
  ultima_compra: string | null;
}

export const TABELAS_CLIENTES = ["clientes", "pontos", "vendas", "pagamentos_conta"];

export async function carregarClientes() {
  const sb = supabase();
  const [clientes, pontos, saldos] = await Promise.all([
    sb.from("clientes").select("*").order("nome").then(ok<Cliente[]>),
    sb.from("pontos").select("*").order("nome").then(ok<Ponto[]>),
    sb.from("saldo_clientes").select("*").then(ok<Saldo[]>),
  ]);
  return {
    clientes,
    pontos,
    saldos: new Map(saldos.map((s) => [s.cliente_id, { ...s, saldo: Number(s.saldo) }])),
  };
}

export type DadosClientes = Awaited<ReturnType<typeof carregarClientes>>;

/** Link do WhatsApp a partir do telefone (assume Brasil se vier sem DDI). */
export function linkWhatsApp(tel: string): string | null {
  let d = tel.replace(/\D/g, "");
  if (d.length < 10) return null;
  if (d.length <= 11) d = "55" + d;
  return `https://wa.me/${d}`;
}

export const FORMA: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão", conta: "Conta" };
