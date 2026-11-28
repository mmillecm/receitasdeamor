"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { ok, useDados } from "@/lib/useDados";
import { brl, dataBR, hojeISO, num, somaDias } from "@/lib/format";
import { Carregando } from "../ui";

interface Painel {
  inicio: string;
  fim: string;
  faturamento: number;
  vendas: number;
  faturamento_conta: number;
  unidades_vendidas: number;
  custo_vendidos: number;
  custo_baixas: number;
  unidades_baixadas: number;
  unidades_produzidas: number;
  a_receber: number;
  clientes_devendo: number;
  top: { sabor: string; produto: string; unidades: number; valor: number }[];
}

/** Segunda-feira da semana de uma data ISO (yyyy-mm-dd). */
function segundaDe(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
  return somaDias(iso, -((dow + 6) % 7));
}

export default function PainelPage() {
  const estaSemana = segundaDe(hojeISO());
  const [inicio, setInicio] = useState(estaSemana);
  const atual = inicio === estaSemana;

  const { dados, erro, carregando } = useDados(
    () => supabase().rpc("painel_semana", { p_inicio: inicio }).then(ok<Painel>),
    ["vendas", "movimentacoes", "pagamentos_conta"],
    [inicio],
  );

  const p = dados;
  const custo = p ? Number(p.custo_vendidos) + Number(p.custo_baixas) : 0;
  const lucro = p ? Number(p.faturamento) - custo : 0;
  const margem = p && p.faturamento > 0 ? (lucro / p.faturamento) * 100 : null;
  const desperdicio = p && p.unidades_produzidas > 0 ? (p.unidades_baixadas / p.unidades_produzidas) * 100 : null;
  const outrasPaginas = p && p.inicio !== inicio; // resposta antiga enquanto carrega outra semana

  return (
    <>
      <h1>Painel</h1>

      <div className="semana">
        <button type="button" className="btn" aria-label="Semana anterior" onClick={() => setInicio(somaDias(inicio, -7))}>
          ◀
        </button>
        <div>
          <strong>{atual ? "Esta semana" : inicio === somaDias(estaSemana, -7) ? "Semana passada" : "Semana"}</strong>
          <span className="sutil">
            {dataBR(inicio).slice(0, 5)} a {dataBR(somaDias(inicio, 6)).slice(0, 5)}
          </span>
        </div>
        <button
          type="button"
          className="btn"
          aria-label="Próxima semana"
          disabled={atual}
          onClick={() => setInicio(somaDias(inicio, 7))}
        >
          ▶
        </button>
      </div>

      <Carregando erro={erro} carregando={carregando && !dados} />

      {p && (
        <div style={{ opacity: outrasPaginas ? 0.5 : 1 }}>
          <div className="kpis">
            <div className="kpi destaque">
              <span className="sutil">Faturamento</span>
              <strong>{brl(p.faturamento)}</strong>
              <span className="sutil">
                {p.vendas} {p.vendas === 1 ? "venda" : "vendas"} · {p.unidades_vendidas} un
                {p.faturamento_conta > 0 && ` · ${brl(p.faturamento_conta)} na conta`}
              </span>
            </div>

            <div className="kpi">
              <span className="sutil">Custo</span>
              <strong>{brl(custo)}</strong>
              <span className="sutil">
                vendidos {brl(p.custo_vendidos)}
                {p.custo_baixas > 0 && ` · perdas e brindes ${brl(p.custo_baixas)}`}
              </span>
            </div>

            <div className="kpi">
              <span className="sutil">Lucro</span>
              <strong className={lucro < 0 ? "negativo" : "positivo"}>{brl(lucro)}</strong>
              <span className="sutil">{margem == null ? "sem vendas" : `margem ${num(margem, 0)}%`}</span>
            </div>

            <div className="kpi">
              <span className="sutil">Desperdício</span>
              <strong className={desperdicio != null && desperdicio > 10 ? "negativo" : ""}>
                {desperdicio == null ? "—" : `${num(desperdicio, 1)}%`}
              </strong>
              <span className="sutil">
                {p.unidades_produzidas > 0
                  ? `${p.unidades_baixadas} baixadas de ${p.unidades_produzidas} produzidas`
                  : "nada produzido na semana"}
              </span>
            </div>

            <Link href="/app/clientes" className="kpi">
              <span className="sutil">A receber (total)</span>
              <strong className={p.a_receber > 0 ? "negativo" : ""}>{brl(p.a_receber)}</strong>
              <span className="sutil">
                {p.clientes_devendo === 0
                  ? "ninguém devendo"
                  : `${p.clientes_devendo} ${p.clientes_devendo === 1 ? "cliente" : "clientes"} · ver ›`}
              </span>
            </Link>
          </div>

          <h2>Top 5 sabores</h2>
          {p.top.length === 0 && <div className="vazio">Nenhuma venda nesta semana.</div>}
          <ol className="lista top-sabores">
            {p.top.map((t, i) => (
              <li key={`${t.produto}-${t.sabor}`} className="item">
                <span className="posicao" aria-hidden>
                  {i + 1}
                </span>
                <div className="corpo">
                  <h3>{t.sabor}</h3>
                  <div className="sutil">{t.produto}</div>
                </div>
                <div className="valor">
                  {t.unidades} un
                  <div className="sutil">{brl(t.valor)}</div>
                </div>
              </li>
            ))}
          </ol>

          <p className="sutil" style={{ marginTop: 12 }}>
            Faturamento inclui vendas na conta. Custo usa o custo de cada lote vendido ou baixado. Desperdício = baixas ÷ unidades
            produzidas na semana.
          </p>
        </div>
      )}
    </>
  );
}
