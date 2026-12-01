"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { casaBusca, parseNum } from "@/lib/format";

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
            <SeletorBusca
              rotulo={rotuloItem}
              valor={l.id}
              opcoes={opcoes.filter((o) => o.id === l.id || !usados.has(o.id))}
              aoEscolher={(id) => mudar(idx, { id })}
            />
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

/** Campo onde se digita parte do nome e escolhe na lista filtrada (ignora acentos). */
function SeletorBusca({
  rotulo,
  valor,
  opcoes,
  aoEscolher,
}: {
  rotulo: string;
  valor: string;
  opcoes: Opcao[];
  aoEscolher: (id: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [destaque, setDestaque] = useState(0);
  const listaId = useId();
  const escolhida = opcoes.find((o) => o.id === valor);
  const filtradas = opcoes.filter((o) => casaBusca(o.rotulo, texto));

  function escolher(o: Opcao) {
    aoEscolher(o.id);
    setAberto(false);
    setTexto("");
  }

  function tecla(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAberto(true);
      setDestaque((d) => Math.min(d + 1, filtradas.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setDestaque((d) => Math.max(d - 1, 0));
    } else if (e.key === "Enter" && aberto) {
      e.preventDefault(); // não envia o formulário
      if (filtradas[destaque]) escolher(filtradas[destaque]);
    } else if (e.key === "Escape") {
      setAberto(false);
      setTexto("");
    }
  }

  return (
    <div className="seletor">
      <input
        role="combobox"
        aria-label={rotulo}
        aria-expanded={aberto}
        aria-controls={listaId}
        aria-autocomplete="list"
        placeholder={escolhida ? `${escolhida.rotulo} (${escolhida.unidade})` : `Buscar ${rotulo.toLowerCase()}…`}
        className={escolhida && !aberto ? "escolhido" : undefined}
        value={aberto ? texto : escolhida ? `${escolhida.rotulo} (${escolhida.unidade})` : ""}
        onFocus={() => {
          setAberto(true);
          setTexto("");
          setDestaque(0);
        }}
        onChange={(e) => {
          setTexto(e.target.value);
          setDestaque(0);
          setAberto(true);
        }}
        onBlur={() => {
          setAberto(false);
          setTexto("");
        }}
        onKeyDown={tecla}
      />
      {aberto && (
        <ul id={listaId} role="listbox" className="seletor-lista">
          {filtradas.length === 0 && <li className="vazia">Nada encontrado</li>}
          {filtradas.map((o, i) => (
            <li
              key={o.id}
              role="option"
              aria-selected={o.id === valor}
              className={i === destaque ? "destaque" : undefined}
              // mousedown (antes do blur do campo) para o clique valer
              onMouseDown={(e) => {
                e.preventDefault();
                escolher(o);
              }}
            >
              {o.rotulo} <span className="sutil">({o.unidade})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
