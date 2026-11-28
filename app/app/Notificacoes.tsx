"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

export type TipoNotificacao = "ok" | "pendente" | "erro";

export interface Notificacao {
  tipo: TipoNotificacao;
  titulo: string;
  detalhe?: string;
}

interface NotificacaoAtiva extends Notificacao {
  id: number;
}

const ICONE: Record<TipoNotificacao, string> = { ok: "✓", pendente: "⏳", erro: "!" };

const Ctx = createContext<(n: Notificacao) => void>(() => {});

/** Mostra um aviso claro no topo da tela. Sucesso some sozinho; erro fica até fechar. */
export function useNotificar() {
  return useContext(Ctx);
}

export function NotificacoesProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<NotificacaoAtiva[]>([]);
  const seq = useRef(0);

  const fechar = useCallback((id: number) => setLista((l) => l.filter((n) => n.id !== id)), []);

  const notificar = useCallback(
    (n: Notificacao) => {
      const id = ++seq.current;
      setLista((l) => [...l.slice(-2), { ...n, id }]); // no máximo 3 na tela
      if (n.tipo !== "erro") setTimeout(() => fechar(id), n.tipo === "ok" ? 5000 : 8000);
    },
    [fechar],
  );

  return (
    <Ctx.Provider value={notificar}>
      {children}
      <div className="toasts" aria-live="polite">
        {lista.map((n) => (
          <div key={n.id} className={`toast toast-${n.tipo}`} role={n.tipo === "erro" ? "alert" : "status"}>
            <span className="toast-icone" aria-hidden>
              {ICONE[n.tipo]}
            </span>
            <div className="toast-corpo">
              <strong>{n.titulo}</strong>
              {n.detalhe && <span>{n.detalhe}</span>}
              {n.tipo !== "erro" && (
                <Link href="/app/historico" onClick={() => fechar(n.id)}>
                  Ver no histórico
                </Link>
              )}
            </div>
            <button type="button" className="toast-fechar" aria-label="Fechar aviso" onClick={() => fechar(n.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
