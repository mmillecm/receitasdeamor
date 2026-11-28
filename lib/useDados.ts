"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { mensagemErro, supabase } from "./supabase";

/**
 * Carrega dados e recarrega sozinho quando qualquer uma das tabelas muda
 * (Realtime) — assim os dois sócios veem as alterações um do outro.
 */
export function useDados<T>(carregar: () => PromiseLike<T>, tabelas: string[], deps: unknown[] = []) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const fnRef = useRef(carregar);
  useLayoutEffect(() => {
    fnRef.current = carregar;
  });

  const recarregar = useCallback(async () => {
    try {
      setDados(await fnRef.current());
      setErro(null);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setCarregando(false);
    }
  }, []);

  const chave = tabelas.join(",");
  const depsChave = JSON.stringify(deps);

  useEffect(() => {
    recarregar();
  }, [depsChave, recarregar]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const agenda = () => {
      clearTimeout(timer);
      timer = setTimeout(recarregar, 300);
    };
    const canal = supabase().channel(`dados:${chave}:${Math.random().toString(36).slice(2)}`);
    for (const t of chave.split(",")) {
      canal.on("postgres_changes", { event: "*", schema: "public", table: t }, agenda);
    }
    canal.subscribe();
    return () => {
      clearTimeout(timer);
      supabase().removeChannel(canal);
    };
  }, [chave, recarregar]);

  return { dados, erro, carregando, recarregar };
}

/** Lança o erro do Supabase, se houver, e devolve os dados. */
export function ok<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}
