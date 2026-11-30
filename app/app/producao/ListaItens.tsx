"use client";

import { parseNum } from "@/lib/format";

export interface Linha {
  id: string;
  quantidade: string;
}

export interface Opcao {
  id: string;
  rotulo: string;
  unidade: string;
}

const paraTexto = (n: number) => String(n).replace(".", ",");

/** Converte registros do banco em linhas editáveis. */
export const paraLinhas = <T,>(lista: T[], id: (x: T) => string, qtd: (x: T) => number): Linha[] =>
  lista.map((x) => ({ id: id(x), quantidade: paraTexto(qtd(x)) }));

/** Linhas preenchidas (com item escolhido), quantidade já convertida. */
export const linhasValidas = (linhas: Linha[]) =>
  linhas.filter((l) => l.id).map((l) => ({ id: l.id, quantidade: parseNum(l.quantidade) }));

/** Lista editável de "item + quantidade" (ingredientes de uma receita, composição do sabor). */
export default function ListaItens({
  linhas,
  aoMudar,
  opcoes,
  rotuloItem,
  rotuloAdicionar,
}: {
  linhas: Linha[];
  aoMudar: (l: Linha[]) => void;
  opcoes: Opcao[];
  rotuloItem: string;
  rotuloAdicionar: string;
}) {
  const porId = new Map(opcoes.map((o) => [o.id, o]));
  const usados = new Set(linhas.map((l) => l.id));
  const mudar = (idx: number, parte: Partial<Linha>) => aoMudar(linhas.map((x, i) => (i === idx ? { ...x, ...parte } : x)));

  return (
    <>
      {linhas.map((l, idx) => {
        const op = porId.get(l.id);
        return (
          <div key={idx} className="receita-item">
            <label className="campo" style={{ margin: 0 }}>
              <select aria-label={rotuloItem} value={l.id} onChange={(e) => mudar(idx, { id: e.target.value })}>
                <option value="">{rotuloItem}…</option>
                {opcoes
                  .filter((o) => o.id === l.id || !usados.has(o.id))
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.rotulo} ({o.unidade})
                    </option>
                  ))}
              </select>
            </label>
            <input
              aria-label={`Quantidade${op ? ` em ${op.unidade}` : ""}`}
              inputMode="decimal"
              placeholder={op?.unidade ?? "qtd"}
              value={l.quantidade}
              onChange={(e) => mudar(idx, { quantidade: e.target.value.replace(/[^\d.,]/g, "") })}
            />
            <button
              type="button"
              className="remover"
              aria-label={`Remover ${rotuloItem.toLowerCase()}`}
              onClick={() => aoMudar(linhas.filter((_, i) => i !== idx))}
            >
              ✕
            </button>
          </div>
        );
      })}
      {opcoes.length > usados.size && (
        <button
          type="button"
          className="btn largo"
          onClick={() => aoMudar([...linhas, { id: "", quantidade: "" }])}
          style={{ marginBottom: 12 }}
        >
          + {rotuloAdicionar}
        </button>
      )}
    </>
  );
}
