"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useDados } from "@/lib/useDados";

/** Cada celular guarda até quando já olhou o histórico; o que veio depois conta como novo. */
const CHAVE = "rda-historico-visto";
const EVENTO = "rda-historico-visto";

export const TABELAS_HISTORICO = ["vendas", "movimentacoes", "fechamentos", "pagamentos_conta"];

export function lerVisto(): string {
  if (typeof window === "undefined") return new Date().toISOString();
  let v = localStorage.getItem(CHAVE);
  if (!v) {
    // Primeiro uso neste celular: começa do zero, sem acusar o passado como novidade.
    v = new Date().toISOString();
    localStorage.setItem(CHAVE, v);
  }
  return v;
}

export function marcarVisto() {
  localStorage.setItem(CHAVE, new Date().toISOString());
  window.dispatchEvent(new Event(EVENTO));
}

export function useVisto() {
  const [visto, setVisto] = useState(lerVisto);
  useEffect(() => {
    const atualizar = () => setVisto(lerVisto());
    window.addEventListener(EVENTO, atualizar);
    return () => window.removeEventListener(EVENTO, atualizar);
  }, []);
  return visto;
}

export function BotaoHistorico() {
  const path = usePathname();
  const visto = useVisto();
  const { dados } = useDados(
    async () => {
      const { count, error } = await supabase()
        .from("historico")
        .select("id", { count: "exact", head: true })
        .gt("quando", visto);
      if (error) throw error;
      return count ?? 0;
    },
    TABELAS_HISTORICO,
    [visto],
  );
  const novos = path === "/app/historico" ? 0 : (dados ?? 0);

  return (
    <Link href="/app/historico" className="sino" aria-label={novos ? `Histórico, ${novos} novidades` : "Histórico"}>
      🔔 Histórico
      {novos > 0 && <span className="badge">{novos > 99 ? "99+" : novos}</span>}
    </Link>
  );
}
