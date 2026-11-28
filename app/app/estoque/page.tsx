"use client";

import { useMemo, useState } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { ok, useDados } from "@/lib/useDados";
import { dataBR, diasAte } from "@/lib/format";
import { Carregando, Folha } from "../ui";
import { useNotificar } from "../Notificacoes";

type Local = "casa" | "bolsa";
type Motivo = "perda" | "brinde" | "consumo_interno";

interface LinhaEstoque {
  lote_id: string;
  sabor_id: string;
  local: Local;
  quantidade: number;
  data_producao: string;
  data_validade: string;
}

interface LoteView {
  id: string;
  producao: string;
  validade: string;
  dias: number;
  casa: number;
  bolsa: number;
}

interface SaborView {
  id: string;
  nome: string;
  produto: string;
  casa: number;
  bolsa: number;
  lotes: LoteView[];
}

const MOTIVOS: { id: Motivo; rotulo: string }[] = [
  { id: "perda", rotulo: "Perda" },
  { id: "brinde", rotulo: "Brinde" },
  { id: "consumo_interno", rotulo: "Consumo interno" },
];

const LOCAL: Record<Local, string> = { casa: "Casa", bolsa: "Bolsa" };

function textoValidade(d: number) {
  if (d < 0) return d === -1 ? "venceu ontem" : `venceu há ${-d} dias`;
  if (d === 0) return "vence hoje";
  if (d === 1) return "vence amanhã";
  return `vence em ${d} dias`;
}

async function carregar() {
  const sb = supabase();
  const [estoque, sabores, produtos] = await Promise.all([
    sb.from("estoque_lotes").select("*").gt("quantidade", 0).then(ok<LinhaEstoque[]>),
    sb.from("sabores").select("id, nome, produto_id, ativo").order("nome").then(ok<{ id: string; nome: string; produto_id: string; ativo: boolean }[]>),
    sb.from("produtos").select("id, nome").order("nome").then(ok<{ id: string; nome: string }[]>),
  ]);
  return { estoque, sabores, produtos };
}

export default function EstoquePage() {
  const { dados, erro, carregando, recarregar } = useDados(carregar, ["movimentacoes", "lotes", "sabores", "produtos"]);
  const notificar = useNotificar();
  const [aberto, setAberto] = useState<string | null>(null);
  const [baixa, setBaixa] = useState<{ sabor: SaborView; lote: LoteView; local?: Local } | null>(null);
  const [baixandoVencidos, setBaixandoVencidos] = useState(false);

  const { sabores, semEstoque, totalCasa, totalBolsa } = useMemo(() => {
    if (!dados) return { sabores: [] as SaborView[], semEstoque: [] as string[], totalCasa: 0, totalBolsa: 0 };
    const nomeProd = new Map(dados.produtos.map((p) => [p.id, p.nome]));
    const lista: SaborView[] = [];
    const vazios: string[] = [];
    for (const s of dados.sabores) {
      const linhas = dados.estoque.filter((e) => e.sabor_id === s.id);
      if (linhas.length === 0) {
        if (s.ativo) vazios.push(s.nome);
        continue;
      }
      const porLote = new Map<string, LoteView>();
      for (const l of linhas) {
        const lv = porLote.get(l.lote_id) ?? {
          id: l.lote_id,
          producao: l.data_producao,
          validade: l.data_validade,
          dias: diasAte(l.data_validade),
          casa: 0,
          bolsa: 0,
        };
        lv[l.local] += l.quantidade;
        porLote.set(l.lote_id, lv);
      }
      const lotes = [...porLote.values()].sort((a, b) => a.validade.localeCompare(b.validade));
      lista.push({
        id: s.id,
        nome: s.nome,
        produto: nomeProd.get(s.produto_id) ?? "",
        casa: lotes.reduce((t, l) => t + l.casa, 0),
        bolsa: lotes.reduce((t, l) => t + l.bolsa, 0),
        lotes,
      });
    }
    lista.sort((a, b) => a.produto.localeCompare(b.produto) || a.nome.localeCompare(b.nome));
    return {
      sabores: lista,
      semEstoque: vazios,
      totalCasa: lista.reduce((t, s) => t + s.casa, 0),
      totalBolsa: lista.reduce((t, s) => t + s.bolsa, 0),
    };
  }, [dados]);

  // Regra 5: lotes que vencem em até 2 dias (e os já vencidos) no topo.
  const alertas = sabores
    .flatMap((s) => s.lotes.filter((l) => l.dias <= 2).map((l) => ({ sabor: s, lote: l })))
    .sort((a, b) => a.lote.dias - b.lote.dias);
  const unidadesVencidas = alertas.filter((a) => a.lote.dias < 0).reduce((t, a) => t + a.lote.casa + a.lote.bolsa, 0);
  const variosProdutos = new Set(sabores.map((s) => s.produto)).size > 1;

  async function baixarVencidos() {
    if (!confirm(`Dar baixa como perda em ${unidadesVencidas} un vencidas?`)) return;
    setBaixandoVencidos(true);
    const { data, error } = await supabase().rpc("baixar_vencidos");
    setBaixandoVencidos(false);
    if (error) return notificar({ tipo: "erro", titulo: "Não foi possível dar baixa", detalhe: mensagemErro(error) });
    notificar({ tipo: "ok", titulo: `Baixa de ${data} un vencidas`, detalhe: "Registradas como perda." });
    recarregar();
  }

  return (
    <>
      <h1>Estoque</h1>
      <Carregando erro={erro} carregando={carregando && !dados} />

      {dados && (
        <div className="resumo-custo" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 16 }}>
          <div>
            <span className="sutil">🏠 Casa</span>
            <strong>{totalCasa} un</strong>
          </div>
          <div>
            <span className="sutil">👜 Bolsa</span>
            <strong>{totalBolsa} un</strong>
          </div>
        </div>
      )}

      {alertas.length > 0 && (
        <section>
          <div className="dia-titulo">
            <h2>⚠️ Atenção à validade</h2>
          </div>
          <div className="lista">
            {alertas.map(({ sabor, lote }) => (
              <div key={lote.id} className={lote.dias < 0 ? "item alerta-item vencido" : "item alerta-item"}>
                <div className="corpo">
                  <h3>
                    {variosProdutos ? `${sabor.produto} · ` : ""}
                    {sabor.nome}
                  </h3>
                  <div className="sutil">
                    <strong className="validade">{textoValidade(lote.dias)}</strong> ·{" "}
                    {[lote.casa ? `casa ${lote.casa}` : null, lote.bolsa ? `bolsa ${lote.bolsa}` : null].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <button className="btn" onClick={() => setBaixa({ sabor, lote })}>
                  Baixa
                </button>
              </div>
            ))}
          </div>
          {unidadesVencidas > 0 && (
            <button className="btn perigo largo" disabled={baixandoVencidos} onClick={baixarVencidos} style={{ marginBottom: 8 }}>
              Baixar todos os vencidos ({unidadesVencidas} un)
            </button>
          )}
        </section>
      )}

      {dados && sabores.length === 0 && <div className="vazio">Nenhum doce em estoque. Registre uma produção.</div>}

      {sabores.length > 0 && (
        <div className="dia-titulo">
          <h2>Por sabor</h2>
          <span className="sutil">toque para ver os lotes</span>
        </div>
      )}
      <div className="lista">
        {sabores.map((s) => {
          const exp = aberto === s.id;
          const proximo = s.lotes[0];
          return (
            <div key={s.id} className="item sabor-estoque">
              <button type="button" className="linha-sabor" onClick={() => setAberto(exp ? null : s.id)} aria-expanded={exp}>
                <div className="corpo">
                  {variosProdutos && <div className="sutil">{s.produto}</div>}
                  <h3>{s.nome}</h3>
                  <div className="sutil">
                    {s.lotes.length} {s.lotes.length === 1 ? "lote" : "lotes"} · próximo {textoValidade(proximo.dias)}
                  </div>
                </div>
                <div className="qtds">
                  <span>
                    <small>casa</small>
                    {s.casa}
                  </span>
                  <span>
                    <small>bolsa</small>
                    {s.bolsa}
                  </span>
                </div>
                <span className="seta" aria-hidden>
                  {exp ? "▴" : "▾"}
                </span>
              </button>
              {exp && (
                <div className="lotes">
                  {s.lotes.map((l) => (
                    <div key={l.id} className="lote">
                      <div className="corpo">
                        <div>
                          Produzido {dataBR(l.producao)} · <span className={l.dias <= 2 ? "validade" : ""}>{textoValidade(l.dias)}</span>
                        </div>
                        <div className="sutil">
                          {[l.casa ? `casa ${l.casa}` : null, l.bolsa ? `bolsa ${l.bolsa}` : null].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                      <button className="btn" onClick={() => setBaixa({ sabor: s, lote: l })}>
                        Baixa
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {semEstoque.length > 0 && <p className="sutil">Sem estoque: {semEstoque.join(", ")}.</p>}

      {baixa && (
        <FormBaixa
          {...baixa}
          aoFechar={() => setBaixa(null)}
          aoConcluir={() => {
            setBaixa(null);
            recarregar();
          }}
        />
      )}
    </>
  );
}

function FormBaixa({
  sabor,
  lote,
  aoFechar,
  aoConcluir,
}: {
  sabor: SaborView;
  lote: LoteView;
  aoFechar: () => void;
  aoConcluir: () => void;
}) {
  const notificar = useNotificar();
  const locais = (["bolsa", "casa"] as const).filter((l) => lote[l] > 0);
  const [local, setLocal] = useState<Local>(locais[0]);
  const max = lote[local];
  const [qtd, setQtd] = useState(1);
  const [motivo, setMotivo] = useState<Motivo | null>(lote.dias < 0 ? "perda" : null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const q = Math.min(qtd, max);

  async function confirmar() {
    if (!motivo) return;
    setEnviando(true);
    setErro(null);
    const { error } = await supabase().rpc("dar_baixa", {
      p_lote: lote.id,
      p_local: local,
      p_quantidade: q,
      p_motivo: motivo,
    });
    setEnviando(false);
    if (error) return setErro(mensagemErro(error));
    notificar({
      tipo: "ok",
      titulo: `Baixa: ${q} un de ${sabor.nome}`,
      detalhe: `${MOTIVOS.find((m) => m.id === motivo)?.rotulo} · ${LOCAL[local].toLowerCase()} · lote de ${dataBR(lote.producao)}`,
    });
    aoConcluir();
  }

  return (
    <Folha titulo={`Baixa · ${sabor.nome}`} aoFechar={aoFechar}>
      <p className="sutil" style={{ marginBottom: 12 }}>
        Lote produzido em {dataBR(lote.producao)} · {textoValidade(lote.dias)}
      </p>

      {locais.length > 1 && (
        <>
          <p className="sutil" style={{ marginBottom: 6 }}>
            De onde?
          </p>
          <div className="chips">
            {locais.map((l) => (
              <button key={l} type="button" className={local === l ? "ativo" : ""} onClick={() => setLocal(l)}>
                {LOCAL[l]} ({lote[l]})
              </button>
            ))}
          </div>
        </>
      )}

      <div className="passo cartao">
        <div>
          <strong>Quantidade</strong>
          <div className="sutil">
            {max} un na {local}
          </div>
        </div>
        <div className="stepper">
          <button type="button" aria-label="Menos" onClick={() => setQtd(Math.max(1, q - 1))}>
            −
          </button>
          <input
            inputMode="numeric"
            aria-label="Quantidade"
            value={q}
            onChange={(e) => setQtd(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))}
          />
          <button type="button" aria-label="Mais" onClick={() => setQtd(Math.min(max, q + 1))}>
            +
          </button>
        </div>
      </div>
      {q < max && (
        <button type="button" className="link-limpar" onClick={() => setQtd(max)} style={{ marginBottom: 8 }}>
          todas ({max})
        </button>
      )}

      <p className="sutil" style={{ marginBottom: 6 }}>
        Motivo
      </p>
      <div className="chips">
        {MOTIVOS.map((m) => (
          <button key={m.id} type="button" className={motivo === m.id ? "ativo" : ""} onClick={() => setMotivo(m.id)}>
            {m.rotulo}
          </button>
        ))}
      </div>

      {erro && <p className="erro">{erro}</p>}
      <button className="btn primario largo grande" disabled={!motivo || enviando} onClick={confirmar}>
        {enviando ? "Registrando…" : motivo ? `Dar baixa de ${q} un` : "Escolha o motivo"}
      </button>
    </Folha>
  );
}
