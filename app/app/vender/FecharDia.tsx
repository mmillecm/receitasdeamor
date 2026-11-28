"use client";

import { useState } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { ok, useDados } from "@/lib/useDados";
import { brl } from "@/lib/format";
import type { FormaPagamento } from "@/lib/filaVendas";
import { Carregando, Folha } from "../ui";
import type { SaborVenda } from "./dados";
import type { Notificacao } from "../Notificacoes";

type Motivo = "venda" | "perda" | "brinde";

const MOTIVOS: { id: Motivo; rotulo: string }[] = [
  { id: "venda", rotulo: "Venda não registrada" },
  { id: "perda", rotulo: "Perda" },
  { id: "brinde", rotulo: "Brinde" },
];

/** Regra 7: contagem real da bolsa por sabor; o que faltar precisa de um motivo. */
export default function FecharDia({
  sabores,
  bloqueado,
  aoFechar,
  aoConcluir,
}: {
  sabores: SaborVenda[];
  bloqueado: string | null;
  aoFechar: () => void;
  aoConcluir: (n: Notificacao) => void;
}) {
  // Estoque da bolsa contando também lotes vencidos (eles estão fisicamente na bolsa).
  const bolsa = useDados(
    () =>
      supabase()
        .from("estoque_lotes")
        .select("sabor_id, quantidade")
        .eq("local", "bolsa")
        .then(ok<{ sabor_id: string; quantidade: number }[]>)
        .then((linhas) => {
          const m: Record<string, number> = {};
          for (const l of linhas) m[l.sabor_id] = (m[l.sabor_id] ?? 0) + l.quantidade;
          return m;
        }),
    ["movimentacoes"],
  );

  const [contado, setContado] = useState<Record<string, number>>({});
  const [motivo, setMotivo] = useState<Record<string, Motivo>>({});
  const [forma, setForma] = useState<FormaPagamento>("dinheiro");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const linhas = sabores
    .filter((s) => (bolsa.dados?.[s.id] ?? 0) > 0)
    .map((s) => {
      const sistema = bolsa.dados![s.id];
      const real = contado[s.id] ?? sistema;
      return { s, sistema, real, falta: Math.max(sistema - real, 0) };
    });
  const comFalta = linhas.filter((l) => l.falta > 0);
  const semMotivo = comFalta.filter((l) => !motivo[l.s.id]);
  const totalSobra = linhas.reduce((t, l) => t + l.real, 0);
  const vendasNaoReg = comFalta.filter((l) => motivo[l.s.id] === "venda");
  const valorNaoReg = vendasNaoReg.reduce((t, l) => t + l.falta * l.s.preco, 0);

  const mudar = (id: string, q: number, max: number) => setContado((c) => ({ ...c, [id]: Math.min(Math.max(q, 0), max) }));

  async function fechar() {
    setEnviando(true);
    setErro(null);
    const itens = linhas.map((l) => ({ sabor_id: l.s.id, contado: l.real, motivo: motivo[l.s.id] ?? null }));
    const { data, error } = await supabase().rpc("fechar_dia", { p_itens: itens, p_forma_pagamento: forma });
    setEnviando(false);
    if (error) return setErro(mensagemErro(error));
    const r = data as { unidades_vendidas: number; unidades_baixadas: number; unidades_devolvidas?: number };
    const partes = [
      r.unidades_vendidas ? `${r.unidades_vendidas} un como venda` : null,
      r.unidades_baixadas ? `${r.unidades_baixadas} un baixadas` : null,
      r.unidades_devolvidas ? `${r.unidades_devolvidas} un voltaram para casa` : null,
    ].filter(Boolean);
    aoConcluir({
      tipo: "ok",
      titulo: "Dia fechado · bolsa vazia",
      detalhe: partes.length ? `${partes.join(", ")}.` : "A bolsa conferiu certinho.",
    });
  }

  return (
    <Folha titulo="Fechar o dia" aoFechar={aoFechar}>
      {bloqueado && <p className="erro">{bloqueado}</p>}
      <Carregando erro={bolsa.erro} carregando={bolsa.carregando} />
      {bolsa.dados && linhas.length === 0 && <p className="vazio">A bolsa está vazia. Nada para conferir.</p>}
      {linhas.length > 0 && (
        <p className="sutil" style={{ marginBottom: 12 }}>
          Conte o que sobrou na bolsa. Se faltar algo, diga o que aconteceu. Ao fechar, a sobra volta para a casa e a bolsa fica vazia.
        </p>
      )}

      <div className="lista">
        {linhas.map(({ s, sistema, real, falta }) => (
          <div key={s.id} className="item" style={{ flexWrap: "wrap" }}>
            <div className="corpo">
              <h3>{s.nome}</h3>
              <div className="sutil">
                sistema {sistema}
                {falta > 0 && <span className="selo alerta">faltam {falta}</span>}
              </div>
            </div>
            <div className="stepper pequeno">
              <button type="button" aria-label={`Menos ${s.nome}`} onClick={() => mudar(s.id, real - 1, sistema)}>
                −
              </button>
              <strong>{real}</strong>
              <button type="button" aria-label={`Mais ${s.nome}`} onClick={() => mudar(s.id, real + 1, sistema)}>
                +
              </button>
            </div>
            {falta > 0 && (
              <div className="chips" style={{ width: "100%", marginTop: 8 }}>
                {MOTIVOS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={motivo[s.id] === m.id ? "ativo" : ""}
                    onClick={() => setMotivo((c) => ({ ...c, [s.id]: m.id }))}
                  >
                    {m.rotulo}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {vendasNaoReg.length > 0 && (
        <div className="cartao">
          <p className="sutil" style={{ marginBottom: 6 }}>
            Vendas não registradas: {brl(valorNaoReg)} — recebido como?
          </p>
          <div className="chips">
            {(["dinheiro", "pix", "cartao"] as const).map((f) => (
              <button key={f} type="button" className={forma === f ? "ativo" : ""} onClick={() => setForma(f)}>
                {f === "pix" ? "Pix" : f === "cartao" ? "Cartão" : "Dinheiro"}
              </button>
            ))}
          </div>
        </div>
      )}

      {erro && <p className="erro">{erro}</p>}
      {linhas.length > 0 && (
        <button
          className="btn primario largo grande"
          disabled={!!bloqueado || enviando || semMotivo.length > 0}
          onClick={fechar}
        >
          {enviando
            ? "Fechando…"
            : semMotivo.length > 0
              ? `Escolha o motivo (${semMotivo.length})`
              : totalSobra > 0
                ? `Fechar o dia · ${totalSobra} un voltam para casa`
                : "Fechar o dia"}
        </button>
      )}
    </Folha>
  );
}
