"use client";

import { useCallback, useEffect, useState } from "react";
import { mensagemErro, supabase } from "./supabase";

/**
 * Fila de vendas offline (IndexedDB). Toda venda entra aqui primeiro e é enviada
 * em seguida; sem internet, fica "pendente" até a conexão voltar.
 * O envio é idempotente (o id da venda é gerado no celular).
 */

export type FormaPagamento = "pix" | "dinheiro" | "cartao" | "conta";

export interface VendaFila {
  id: string;
  data: string; // ISO
  cliente_id: string | null;
  ponto_id: string | null;
  forma_pagamento: FormaPagamento;
  desconto: number;
  itens: { sabor_id: string; quantidade: number; preco_unitario: number }[];
  // controle local
  total: number;
  erro?: string;
}

const DB = "rda-loja";
const STORE = "fila_vendas";
const EVENTO = "rda-fila-mudou";

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}

async function tx<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, falha) => {
    const t = db.transaction(STORE, modo);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      ok(req.result);
    };
    t.onerror = () => falha(t.error);
  });
}

const avisar = () => window.dispatchEvent(new Event(EVENTO));

export const listarFila = () => tx<VendaFila[]>("readonly", (s) => s.getAll() as IDBRequest<VendaFila[]>);

export async function removerDaFila(id: string) {
  await tx("readwrite", (s) => s.delete(id));
  avisar();
}

async function salvar(v: VendaFila) {
  await tx("readwrite", (s) => s.put(v));
  avisar();
}

let sincronizando: Promise<void> | null = null;

/** Envia as vendas pendentes. Para no primeiro erro de rede; erro do banco marca a venda. */
export function sincronizar(): Promise<void> {
  if (!sincronizando) {
    sincronizando = (async () => {
      try {
        if (!navigator.onLine) return;
        const fila = (await listarFila()).sort((a, b) => a.data.localeCompare(b.data));
        for (const v of fila) {
          if (v.erro) continue; // espera o usuário decidir (tentar de novo / descartar)
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { total, erro, ...payload } = v;
          const { error } = await supabase().rpc("registrar_venda", { p_venda: payload });
          if (!error) {
            await removerDaFila(v.id);
            continue;
          }
          const rede = !error.code || /fetch|network|Failed/i.test(error.message ?? "");
          if (rede) return;
          await salvar({ ...v, erro: mensagemErro(error) });
        }
      } catch {
        // falha de rede ao chamar: tenta de novo depois
      } finally {
        sincronizando = null;
      }
    })();
  }
  return sincronizando;
}

/**
 * Com internet, envia direto. Sem internet (ou se a conexão cair no envio),
 * guarda na fila como pendente. Erro do banco (ex.: estoque) volta para a tela.
 */
export async function registrarVenda(
  v: VendaFila,
): Promise<{ status: "enviada" } | { status: "pendente" } | { status: "erro"; erro: string }> {
  if (navigator.onLine) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { total, erro, ...payload } = v;
      const { error } = await supabase().rpc("registrar_venda", { p_venda: payload });
      if (!error) return { status: "enviada" };
      const rede = !error.code || /fetch|network|Failed/i.test(error.message ?? "");
      if (!rede) return { status: "erro", erro: mensagemErro(error) };
    } catch {
      // queda de conexão: segue para a fila
    }
  }
  await salvar(v);
  return { status: "pendente" };
}

export async function tentarDeNovo(id: string) {
  const fila = await listarFila();
  const v = fila.find((x) => x.id === id);
  if (v) {
    delete v.erro;
    await salvar(v);
  }
  await sincronizar();
}

/** Estado da fila para a tela, com sincronização automática ao voltar a conexão. */
export function useFila() {
  const [fila, setFila] = useState<VendaFila[]>([]);
  const [online, setOnline] = useState(true);

  const atualizar = useCallback(() => {
    listarFila()
      .then(setFila)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const voltou = () => {
      setOnline(true);
      sincronizar();
    };
    const caiu = () => setOnline(false);
    const inicial = setTimeout(() => {
      setOnline(navigator.onLine);
      atualizar();
      sincronizar();
    }, 0);
    window.addEventListener(EVENTO, atualizar);
    window.addEventListener("online", voltou);
    window.addEventListener("offline", caiu);
    const timer = setInterval(sincronizar, 30_000);
    return () => {
      clearTimeout(inicial);
      window.removeEventListener(EVENTO, atualizar);
      window.removeEventListener("online", voltou);
      window.removeEventListener("offline", caiu);
      clearInterval(timer);
    };
  }, [atualizar]);

  return {
    fila,
    online,
    pendentes: fila.filter((v) => !v.erro),
    comErro: fila.filter((v) => v.erro),
  };
}
