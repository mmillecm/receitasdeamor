import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Painel novo do Supabase chama de "publishable key"; o antigo, de "anon key". Aceita os dois.
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const LOJA_EMAIL = process.env.NEXT_PUBLIC_LOJA_EMAIL ?? "";

export const supabaseConfigurado = Boolean(url && anonKey && LOJA_EMAIL);

let client: SupabaseClient | null = null;

/** Cliente único no navegador. A sessão fica salva no localStorage do celular. */
export function supabase(): SupabaseClient {
  if (!client) {
    if (!url || !anonKey) {
      throw new Error("Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
    }
    client = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "rda-loja" },
    });
  }
  return client;
}

/** Converte erros do Postgres/Supabase em mensagens legíveis. */
export function mensagemErro(e: unknown): string {
  const err = e as { message?: string; code?: string } | null;
  if (!err) return "Erro desconhecido.";
  if (err.code === "23503") return "Este item está sendo usado em outro cadastro.";
  if (err.code === "42501") return `Sem permissão. Entre novamente com a senha da loja. (${err.message ?? ""})`;
  if (err.message?.includes("vendas_check")) return "Venda na conta exige cliente.";
  if (err.message?.includes("Failed to fetch")) return "Sem conexão com a internet.";
  return err.message ?? String(e);
}
