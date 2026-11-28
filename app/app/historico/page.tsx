"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ok, useDados } from "@/lib/useDados";
import { brl } from "@/lib/format";
import { useFila } from "@/lib/filaVendas";
import { Carregando } from "../ui";
import { lerVisto, marcarVisto, TABELAS_HISTORICO } from "./naoVistos";

interface Evento {
  id: string;
  quando: string;
  tipo: string;
  detalhe: string | null;
  valor: number | null;
  forma: string | null;
  cliente: string | null;
  unidades: number | null;
}

const TIPOS: Record<string, { icone: string; titulo: string; filtro: Filtro }> = {
  venda: { icone: "🛒", titulo: "Venda", filtro: "vendas" },
  fechamento: { icone: "🌙", titulo: "Dia fechado", filtro: "vendas" },
  pagamento: { icone: "💰", titulo: "Pagamento de conta", filtro: "vendas" },
  producao: { icone: "🧁", titulo: "Lote produzido", filtro: "producao" },
  carregar_bolsa: { icone: "👜", titulo: "Bolsa carregada", filtro: "bolsa" },
  devolver_casa: { icone: "🏠", titulo: "Voltou para casa", filtro: "bolsa" },
  baixa_perda: { icone: "🗑️", titulo: "Perda", filtro: "baixas" },
  baixa_brinde: { icone: "🎁", titulo: "Brinde", filtro: "baixas" },
  baixa_consumo_interno: { icone: "🍴", titulo: "Consumo interno", filtro: "baixas" },
};

const FORMA: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão", conta: "Conta" };

type Filtro = "tudo" | "vendas" | "producao" | "bolsa" | "baixas";
const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: "tudo", rotulo: "Tudo" },
  { id: "vendas", rotulo: "Vendas" },
  { id: "producao", rotulo: "Produção" },
  { id: "bolsa", rotulo: "Bolsa" },
  { id: "baixas", rotulo: "Perdas e brindes" },
];

function diaRotulo(d: Date): string {
  const hoje = new Date();
  const ontem = new Date();
  ontem.setDate(hoje.getDate() - 1);
  if (d.toDateString() === hoje.toDateString()) return "Hoje";
  if (d.toDateString() === ontem.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
}

export default function HistoricoPage() {
  const [dias, setDias] = useState(7);
  const [filtro, setFiltro] = useState<Filtro>("tudo");
  // O que chegou depois da última visita fica destacado como "novo".
  const [vistoAntes] = useState(lerVisto);
  const { pendentes } = useFila();

  useEffect(() => {
    marcarVisto();
  }, []);

  const { dados, erro, carregando } = useDados(
    () => {
      const desde = new Date();
      desde.setHours(0, 0, 0, 0);
      desde.setDate(desde.getDate() - (dias - 1));
      return supabase()
        .from("historico")
        .select("*")
        .gte("quando", desde.toISOString())
        .order("quando", { ascending: false })
        .limit(500)
        .then(ok<Evento[]>);
    },
    TABELAS_HISTORICO,
    [dias],
  );

  // Mantém o "visto" atualizado enquanto a tela está aberta.
  useEffect(() => {
    if (dados) marcarVisto();
  }, [dados]);

  const grupos = useMemo(() => {
    const lista = (dados ?? []).filter((e) => filtro === "tudo" || TIPOS[e.tipo]?.filtro === filtro);
    const porDia = new Map<string, Evento[]>();
    for (const e of lista) {
      const chave = new Date(e.quando).toDateString();
      porDia.set(chave, [...(porDia.get(chave) ?? []), e]);
    }
    return [...porDia.values()].map((eventos) => {
      const vendido = eventos
        .filter((e) => e.tipo === "venda" || e.tipo === "fechamento")
        .reduce((t, e) => t + Number(e.valor ?? 0), 0);
      return { dia: new Date(eventos[0].quando), eventos, vendido };
    });
  }, [dados, filtro]);

  return (
    <>
      <h1>Histórico</h1>
      <div className="chips" role="tablist">
        {FILTROS.map((f) => (
          <button key={f.id} type="button" className={filtro === f.id ? "ativo" : ""} onClick={() => setFiltro(f.id)}>
            {f.rotulo}
          </button>
        ))}
      </div>

      {pendentes.length > 0 && (filtro === "tudo" || filtro === "vendas") && (
        <>
          <div className="dia-titulo">
            <h2>Aguardando internet</h2>
          </div>
          <div className="lista">
            {pendentes.map((v) => (
              <div key={v.id} className="item evento">
                <span className="icone-evento" aria-hidden>
                  ⏳
                </span>
                <div className="corpo">
                  <h3>Venda pendente · {brl(v.total)}</h3>
                  <div className="sutil">
                    {FORMA[v.forma_pagamento]} · {v.itens.reduce((t, i) => t + i.quantidade, 0)} un · será enviada quando a conexão voltar
                  </div>
                </div>
                <span className="hora">{new Date(v.data).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <Carregando erro={erro} carregando={carregando && !dados} />
      {dados && grupos.length === 0 && <div className="vazio">Nada por aqui nos últimos {dias} dias.</div>}

      {grupos.map(({ dia, eventos, vendido }) => (
        <section key={dia.toDateString()}>
          <div className="dia-titulo">
            <h2 style={{ textTransform: "capitalize" }}>{diaRotulo(dia)}</h2>
            {vendido > 0 && <span className="sutil">vendido {brl(vendido)}</span>}
          </div>
          <div className="lista">
            {eventos.map((e) => {
              const t = TIPOS[e.tipo] ?? { icone: "•", titulo: e.tipo };
              const novo = new Date(e.quando).getTime() > Date.parse(vistoAntes);
              const linha2 = [
                e.cliente,
                e.forma ? FORMA[e.forma] : null,
                e.tipo === "producao" && e.unidades ? `${e.unidades} un` : null,
                e.tipo === "fechamento" && e.unidades != null ? `${e.unidades} un contadas` : null,
              ]
                .filter(Boolean)
                .join(" · ");
              const valor =
                e.tipo === "producao"
                  ? e.valor
                    ? `custo ${brl(e.valor)}`
                    : null
                  : e.valor != null && Number(e.valor) > 0
                    ? brl(e.valor)
                    : e.unidades && e.tipo !== "fechamento"
                      ? `${e.unidades} un`
                      : null;
              return (
                <div key={e.id} className={novo ? "item evento novo" : "item evento"}>
                  <span className="icone-evento" aria-hidden>
                    {t.icone}
                  </span>
                  <div className="corpo">
                    <h3>
                      {t.titulo}
                      {novo && <span className="selo">novo</span>}
                    </h3>
                    {e.detalhe && <div className="detalhe">{e.detalhe}</div>}
                    {linha2 && <div className="sutil">{linha2}</div>}
                  </div>
                  <div className="valor">
                    {valor}
                    <div className="hora">
                      {new Date(e.quando).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {dados && (
        <button className="btn largo" style={{ marginTop: 16 }} onClick={() => setDias((d) => d + 7)}>
          Ver 7 dias antes
        </button>
      )}
    </>
  );
}
