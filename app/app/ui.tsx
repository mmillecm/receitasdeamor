"use client";

import { useEffect, type ReactNode } from "react";

/** Painel que sobe de baixo (bom para uso com uma mão). */
export function Folha({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    document.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
    };
  }, [aoFechar]);

  return (
    <div className="folha-fundo" onClick={aoFechar}>
      <div className="folha" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="folha-topo">
          <h2>{titulo}</h2>
          <button type="button" className="fechar" onClick={aoFechar} aria-label="Fechar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Campo numérico que aceita vírgula (teclado numérico no celular). */
export function CampoNumero({
  rotulo,
  valor,
  aoMudar,
  inteiro = false,
  placeholder,
  sufixo,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  inteiro?: boolean;
  placeholder?: string;
  sufixo?: string;
}) {
  return (
    <label className="campo">
      {rotulo}
      {sufixo ? ` (${sufixo})` : ""}
      <input
        type="text"
        inputMode={inteiro ? "numeric" : "decimal"}
        value={valor}
        placeholder={placeholder}
        onChange={(e) => aoMudar(e.target.value.replace(inteiro ? /[^\d]/g : /[^\d.,]/g, ""))}
      />
    </label>
  );
}

/** Barra de abas (sublinhado), fixa no topo ao rolar. */
export function Tabs<T extends string>({
  opcoes,
  valor,
  aoMudar,
}: {
  opcoes: { id: T; rotulo: string; destaque?: boolean }[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={valor === o.id}
          className={[valor === o.id ? "ativa" : "", o.destaque ? "destaque" : ""].join(" ")}
          onClick={() => aoMudar(o.id)}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

export function Carregando({ erro, carregando }: { erro: string | null; carregando: boolean }) {
  if (erro) return <p className="erro">{erro}</p>;
  if (carregando) return <p className="sutil">Carregando…</p>;
  return null;
}
