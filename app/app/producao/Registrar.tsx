"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { ok, useDados } from "@/lib/useDados";
import { brl, dataBR, diasAte, hojeISO, num, parseNum, somaDias } from "@/lib/format";
import type { Lote, SugestaoProducao } from "@/lib/types";
import { Carregando } from "../ui";
import { useNotificar } from "../Notificacoes";
import { carregarCadastro, TABELAS_CADASTRO } from "./dados";

const FONTE: Record<SugestaoProducao["fonte_media"], string> = {
  historico: "média de 14 dias",
  manual: "média manual",
  produto: "média do produto",
  sem_dados: "sem dados",
};

const CHAVE_DIAS = "rda-dias-ate-producao";

/** Aba principal da Produção: escolher o sabor (com a sugestão embutida) e registrar o lote. */
export default function Registrar() {
  const cad = useDados(carregarCadastro, TABELAS_CADASTRO);
  const lotes = useDados(
    () => supabase().from("lotes").select("*").order("data_producao", { ascending: false }).limit(15).then(ok<Lote[]>),
    ["lotes"],
  );

  // Só renderiza no navegador (depois do login), então o localStorage está disponível.
  const [dias, setDias] = useState(() => {
    const salvo = typeof window === "undefined" ? 0 : Number(localStorage.getItem(CHAVE_DIAS));
    return salvo > 0 ? salvo : 2;
  });
  const sugestao = useDados(
    () => supabase().rpc("sugestao_producao", { p_dias: dias }).then(ok<SugestaoProducao[]>),
    ["lotes", "movimentacoes", "venda_itens", "sabores", "produtos"],
    [dias],
  );

  const [saborId, setSaborId] = useState("");
  const [receitas, setReceitas] = useState("1");
  const [qtd, setQtd] = useState("");
  const [dataProducao, setDataProducao] = useState(hojeISO());
  const [dataValidade, setDataValidade] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const notificar = useNotificar();
  const formRef = useRef<HTMLFormElement>(null);

  function mudarDias(d: number) {
    const v = Math.min(30, Math.max(1, d));
    setDias(v);
    localStorage.setItem(CHAVE_DIAS, String(v));
  }

  const sugPorSabor = useMemo(
    () => new Map((sugestao.dados ?? []).map((s) => [s.sabor_id, s])),
    [sugestao.dados],
  );

  const sabor = cad.dados?.sabores.find((s) => s.id === saborId);
  const sug = sabor ? sugPorSabor.get(sabor.id) : undefined;
  const nReceitas = parseNum(receitas);

  // Valores sugeridos (o usuário pode editar)
  const qtdSugerida = sabor && nReceitas > 0 ? Math.ceil(nReceitas * sabor.rendimento) : 0;
  const validadeSugerida = sabor ? somaDias(dataProducao, sabor.validade_dias) : "";
  const qtdFinal = qtd === "" ? qtdSugerida : Number(qtd);
  const validadeFinal = dataValidade || validadeSugerida;
  const custoUnit = sabor ? cad.dados?.custos.get(sabor.id)?.custo_unitario ?? 0 : 0;

  const nomes = useMemo(() => {
    const m = new Map<string, string>();
    if (!cad.dados) return m;
    const prod = new Map(cad.dados.produtos.map((p) => [p.id, p.nome]));
    for (const s of cad.dados.sabores) m.set(s.id, `${prod.get(s.produto_id) ?? ""} · ${s.nome}`);
    return m;
  }, [cad.dados]);

  // Sabores ativos por produto; os que precisam de produção primeiro.
  const grupos = useMemo(() => {
    if (!cad.dados) return [];
    return cad.dados.produtos
      .filter((p) => p.ativo)
      .map((p) => ({
        produto: p,
        sabores: cad.dados!.sabores
          .filter((s) => s.produto_id === p.id && s.ativo)
          .sort((a, b) => (sugPorSabor.get(b.id)?.receitas ?? 0) - (sugPorSabor.get(a.id)?.receitas ?? 0)),
      }))
      .filter((g) => g.sabores.length > 0);
  }, [cad.dados, sugPorSabor]);

  function escolher(id: string) {
    setSaborId(id);
    setReceitas(String(sugPorSabor.get(id)?.receitas ?? 1));
    setQtd("");
    setDataValidade("");
    setMsg(null);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function somarReceitas(delta: number) {
    const atual = nReceitas > 0 ? nReceitas : 0;
    const novo = Math.max(0.5, atual + delta);
    setReceitas(String(novo).replace(".", ","));
    setQtd("");
  }

  async function registrar(e: FormEvent) {
    e.preventDefault();
    if (!sabor || !(nReceitas > 0) || !(qtdFinal > 0)) return;
    setEnviando(true);
    setMsg(null);
    const { error } = await supabase().rpc("registrar_producao", {
      p_sabor_id: sabor.id,
      p_receitas_feitas: nReceitas,
      p_qtd_produzida: qtdFinal,
      p_data_producao: dataProducao,
      p_data_validade: validadeFinal,
    });
    setEnviando(false);
    if (error) {
      setMsg({ ok: false, texto: mensagemErro(error) });
      return;
    }
    notificar({
      tipo: "ok",
      titulo: `Lote registrado: ${qtdFinal} un`,
      detalhe: `${nomes.get(sabor.id)} · ${receitas} rec. · vence ${dataBR(validadeFinal)}`,
    });
    setSaborId("");
    setReceitas("1");
    setQtd("");
    setDataValidade("");
    lotes.recarregar();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const nSugeridos = sugestao.dados?.length ?? 0;

  return (
    <>
      <Carregando erro={cad.erro} carregando={cad.carregando} />

      {cad.dados && grupos.length === 0 && (
        <div className="vazio">Cadastre ingredientes, um produto e um sabor nas outras abas para registrar lotes.</div>
      )}

      {grupos.length > 0 && (
        <>
          <div className="cartao passo">
            <div>
              <strong>Próxima produção em</strong>
              <div className="sutil">
                {sugestao.carregando && !sugestao.dados
                  ? "calculando…"
                  : nSugeridos === 0
                    ? "estoque cobre esse período 🎉"
                    : `${nSugeridos} ${nSugeridos === 1 ? "sabor precisa" : "sabores precisam"} de produção`}
              </div>
            </div>
            <div className="stepper pequeno">
              <button type="button" onClick={() => mudarDias(dias - 1)} aria-label="Menos um dia">
                −
              </button>
              <strong>{dias}d</strong>
              <button type="button" onClick={() => mudarDias(dias + 1)} aria-label="Mais um dia">
                +
              </button>
            </div>
          </div>
          {sugestao.erro && <p className="erro">{sugestao.erro}</p>}

          {grupos.map(({ produto, sabores }) => (
            <section key={produto.id}>
              {grupos.length > 1 && <div className="grade-titulo">{produto.nome}</div>}
              <div className="grade-sabores">
                {sabores.map((s) => {
                  const sg = sugPorSabor.get(s.id);
                  const cls = [s.id === saborId ? "escolhido" : "", sg ? "sugerido" : ""].join(" ");
                  return (
                    <button key={s.id} type="button" className={cls} onClick={() => escolher(s.id)} aria-pressed={s.id === saborId}>
                      <strong>{s.nome}</strong>
                      <span className="sutil">
                        {sg ? `fazer ${sg.receitas} ${sg.receitas === 1 ? "receita" : "receitas"}` : "em dia"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}

      {sabor && (
        <form ref={formRef} className="cartao" onSubmit={registrar} style={{ scrollMarginTop: 60 }}>
          <h2 style={{ marginTop: 0 }}>{nomes.get(sabor.id)}</h2>
          {sug && (
            <p className="sutil" style={{ marginBottom: 12 }}>
              Faltam {sug.necessidade} un para {dias} {dias === 1 ? "dia" : "dias"} · estoque útil {sug.estoque_util} ·{" "}
              {num(sug.media_diaria)}/dia ({FONTE[sug.fonte_media]})
            </p>
          )}

          <div className="passo" style={{ marginBottom: 12 }}>
            <div>
              <strong>Receitas</strong>
              <div className="sutil">{sabor.rendimento} un cada</div>
            </div>
            <div className="stepper">
              <button type="button" onClick={() => somarReceitas(-1)} aria-label="Menos uma receita">
                −
              </button>
              <input
                inputMode="decimal"
                aria-label="Receitas feitas"
                value={receitas}
                onChange={(e) => {
                  setReceitas(e.target.value.replace(/[^\d.,]/g, ""));
                  setQtd("");
                }}
              />
              <button type="button" onClick={() => somarReceitas(1)} aria-label="Mais uma receita">
                +
              </button>
            </div>
          </div>

          <label className="campo">
            Unidades produzidas
            <input
              inputMode="numeric"
              value={qtd}
              placeholder={qtdSugerida ? String(qtdSugerida) : ""}
              onChange={(e) => setQtd(e.target.value.replace(/[^\d]/g, ""))}
            />
          </label>
          <div className="linha">
            <label className="campo">
              Produção
              <input
                type="date"
                value={dataProducao}
                onChange={(e) => {
                  setDataProducao(e.target.value);
                  setDataValidade("");
                }}
                required
              />
            </label>
            <label className="campo">
              Validade
              <input
                type="date"
                value={validadeFinal}
                min={dataProducao}
                onChange={(e) => setDataValidade(e.target.value)}
                required
              />
            </label>
          </div>

          <p className="sutil">
            Custo {brl(custoUnit)}/un · total {brl(custoUnit * qtdFinal)}
            {custoUnit === 0 && " (cadastre a receita do sabor para calcular)"}
          </p>
          {msg && !msg.ok && <p className="erro">{msg.texto}</p>}
          <button
            className="btn primario largo grande"
            disabled={enviando || !(nReceitas > 0) || !(qtdFinal > 0)}
            style={{ marginTop: 12 }}
          >
            {enviando ? "Registrando…" : `Registrar lote · ${qtdFinal || 0} un`}
          </button>
        </form>
      )}

      <h2>Últimos lotes</h2>
      <Carregando erro={lotes.erro} carregando={lotes.carregando} />
      {lotes.dados?.length === 0 && <div className="vazio">Nenhum lote registrado ainda.</div>}
      <div className="lista">
        {lotes.dados?.map((l) => {
          const d = diasAte(l.data_validade);
          return (
            <div key={l.id} className="item">
              <div className="corpo">
                <h3>{nomes.get(l.sabor_id) ?? "—"}</h3>
                <div className="sutil">
                  {dataBR(l.data_producao)} · {num(l.receitas_feitas)} rec. · {brl(l.custo_unitario)}/un
                </div>
              </div>
              <div className="valor">
                {l.qtd_produzida} un
                <div className="sutil">
                  {d < 0 ? (
                    <span className="selo neutro">vencido</span>
                  ) : d <= 2 ? (
                    <span className="selo" style={{ background: "#fff1d6", color: "#8a5300" }}>
                      vence {d === 0 ? "hoje" : `em ${d}d`}
                    </span>
                  ) : (
                    `vence ${dataBR(l.data_validade)}`
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
