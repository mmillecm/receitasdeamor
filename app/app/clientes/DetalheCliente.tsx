"use client";

import { useState } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { ok, useDados } from "@/lib/useDados";
import { brl, dataBR, dataLocalBR, parseNum } from "@/lib/format";
import { CampoNumero, Carregando, Folha } from "../ui";
import { useNotificar } from "../Notificacoes";
import { FORMA, linkWhatsApp, type Cliente, type Ponto, type Saldo } from "./dados";
import FormCliente from "./FormCliente";

interface Movimento {
  id: string;
  data: string;
  tipo: "venda" | "pagamento";
  valor: number;
  forma: string;
  itens?: string;
}

async function carregarHistorico(clienteId: string): Promise<Movimento[]> {
  const sb = supabase();
  const [vendas, pagamentos] = await Promise.all([
    sb
      .from("vendas")
      .select("id, data, total, forma_pagamento")
      .eq("cliente_id", clienteId)
      .order("data", { ascending: false })
      .limit(60)
      .then(ok<{ id: string; data: string; total: number; forma_pagamento: string }[]>),
    sb
      .from("pagamentos_conta")
      .select("id, data, valor, forma_pagamento")
      .eq("cliente_id", clienteId)
      .order("data", { ascending: false })
      .limit(60)
      .then(ok<{ id: string; data: string; valor: number; forma_pagamento: string }[]>),
  ]);
  const ids = vendas.map((v) => v.id);
  const itens = ids.length
    ? await sb.from("venda_itens").select("venda_id, sabor_id, quantidade").in("venda_id", ids).then(ok<{ venda_id: string; sabor_id: string; quantidade: number }[]>)
    : [];
  const saborIds = [...new Set(itens.map((i) => i.sabor_id))];
  const sabores = saborIds.length
    ? await sb.from("sabores").select("id, nome").in("id", saborIds).then(ok<{ id: string; nome: string }[]>)
    : [];
  const nome = new Map(sabores.map((s) => [s.id, s.nome]));

  return [
    ...vendas.map((v) => ({
      id: v.id,
      data: v.data,
      tipo: "venda" as const,
      valor: Number(v.total),
      forma: v.forma_pagamento,
      itens: itens
        .filter((i) => i.venda_id === v.id)
        .map((i) => `${i.quantidade}× ${nome.get(i.sabor_id) ?? "?"}`)
        .join(", "),
    })),
    ...pagamentos.map((p) => ({ id: p.id, data: p.data, tipo: "pagamento" as const, valor: Number(p.valor), forma: p.forma_pagamento })),
  ].sort((a, b) => b.data.localeCompare(a.data));
}

export default function DetalheCliente({
  cliente,
  saldo,
  pontos,
  aoFechar,
  aoMudar,
}: {
  cliente: Cliente;
  saldo: Saldo | undefined;
  pontos: Ponto[];
  aoFechar: () => void;
  aoMudar: () => void;
}) {
  const notificar = useNotificar();
  const hist = useDados(() => carregarHistorico(cliente.id), ["vendas", "pagamentos_conta"], [cliente.id]);
  const [pagando, setPagando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const deve = saldo?.saldo ?? 0;
  const ponto = pontos.find((p) => p.id === cliente.ponto_id);
  const zap = cliente.telefone ? linkWhatsApp(cliente.telefone) : null;

  async function alternarArquivo() {
    if (cliente.ativo && deve > 0 && !confirm(`${cliente.nome} ainda deve ${brl(deve)}. Arquivar mesmo assim?`)) return;
    setEnviando(true);
    const { error } = await supabase().from("clientes").update({ ativo: !cliente.ativo }).eq("id", cliente.id);
    setEnviando(false);
    if (error) return notificar({ tipo: "erro", titulo: "Não foi possível arquivar", detalhe: mensagemErro(error) });
    notificar({ tipo: "ok", titulo: `Cliente “${cliente.nome}” ${cliente.ativo ? "arquivado" : "reativado"}` });
    aoMudar();
    aoFechar();
  }

  if (editando) {
    return (
      <FormCliente
        cliente={cliente}
        pontos={pontos}
        aoFechar={() => setEditando(false)}
        aoSalvar={() => {
          setEditando(false);
          aoMudar();
        }}
      />
    );
  }

  return (
    <Folha titulo={cliente.nome} aoFechar={aoFechar}>
      <div className="sutil" style={{ marginBottom: 12, display: "grid", gap: 2 }}>
        {cliente.telefone && (
          <span>
            📞 <a href={`tel:${cliente.telefone.replace(/[^\d+]/g, "")}`}>{cliente.telefone}</a>
            {zap && (
              <>
                {" · "}
                <a href={zap} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              </>
            )}
          </span>
        )}
        {ponto && <span>📍 {ponto.nome}{ponto.bairro ? ` (${ponto.bairro})` : ""}</span>}
        {cliente.aniversario && <span>🎂 {dataBR(cliente.aniversario).slice(0, 5)}</span>}
        {cliente.observacoes && <span>📝 {cliente.observacoes}</span>}
        {!cliente.ativo && <span className="selo neutro" style={{ marginLeft: 0, width: "fit-content" }}>arquivado</span>}
      </div>

      <div className={deve > 0 ? "cartao saldo-box devendo" : "cartao saldo-box"}>
        <span className="sutil">Saldo devedor</span>
        <strong>{brl(deve)}</strong>
        <span className="sutil">
          {saldo?.compras ?? 0} {saldo?.compras === 1 ? "compra" : "compras"} · total comprado {brl(saldo?.total_comprado ?? 0)}
        </span>
        {deve > 0 && !pagando && (
          <button className="btn primario largo" style={{ marginTop: 10 }} onClick={() => setPagando(true)}>
            Registrar pagamento
          </button>
        )}
      </div>

      {pagando && (
        <FormPagamento
          cliente={cliente}
          saldo={deve}
          aoCancelar={() => setPagando(false)}
          aoConcluir={() => {
            setPagando(false);
            aoMudar();
          }}
        />
      )}

      <h2>Histórico de compras</h2>
      <Carregando erro={hist.erro} carregando={hist.carregando && !hist.dados} />
      {hist.dados?.length === 0 && <p className="sutil">Nenhuma compra ainda.</p>}
      <div className="lista">
        {hist.dados?.map((m) =>
          m.tipo === "venda" ? (
            <div key={m.id} className="item">
              <div className="corpo">
                <h3>
                  {dataLocalBR(m.data)} · {FORMA[m.forma]}
                </h3>
                <div className="sutil">{m.itens}</div>
              </div>
              <div className="valor">{brl(m.valor)}</div>
            </div>
          ) : (
            <div key={m.id} className="item pagamento-item">
              <div className="corpo">
                <h3>💰 Pagamento · {FORMA[m.forma]}</h3>
                <div className="sutil">{dataLocalBR(m.data)}</div>
              </div>
              <div className="valor pago">− {brl(m.valor)}</div>
            </div>
          ),
        )}
      </div>

      <div className="acoes">
        <button className="btn" onClick={() => setEditando(true)}>
          Editar
        </button>
        <button className="btn" disabled={enviando} onClick={alternarArquivo}>
          {cliente.ativo ? "Arquivar" : "Reativar"}
        </button>
      </div>
    </Folha>
  );
}

function FormPagamento({
  cliente,
  saldo,
  aoCancelar,
  aoConcluir,
}: {
  cliente: Cliente;
  saldo: number;
  aoCancelar: () => void;
  aoConcluir: () => void;
}) {
  const notificar = useNotificar();
  const [valor, setValor] = useState(saldo.toFixed(2).replace(".", ","));
  const [forma, setForma] = useState<"pix" | "dinheiro" | "cartao">("pix");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const v = parseNum(valor);
  const valido = v > 0 && v <= saldo + 0.001;

  async function confirmar() {
    if (!valido) return;
    setEnviando(true);
    setErro(null);
    const { error } = await supabase()
      .from("pagamentos_conta")
      .insert({ cliente_id: cliente.id, valor: Math.round(v * 100) / 100, forma_pagamento: forma });
    setEnviando(false);
    if (error) return setErro(mensagemErro(error));
    const resta = saldo - v;
    notificar({
      tipo: "ok",
      titulo: `Pagamento de ${brl(v)} recebido`,
      detalhe: `${cliente.nome} · ${FORMA[forma]} · ${resta > 0.004 ? `ainda deve ${brl(resta)}` : "conta quitada"}`,
    });
    aoConcluir();
  }

  return (
    <div className="cartao">
      <h3 style={{ marginBottom: 8 }}>Registrar pagamento</h3>
      <div className="chips">
        <button type="button" className={Math.abs(v - saldo) < 0.005 ? "ativo" : ""} onClick={() => setValor(saldo.toFixed(2).replace(".", ","))}>
          Total ({brl(saldo)})
        </button>
        <button type="button" className={Math.abs(v - saldo) >= 0.005 ? "ativo" : ""} onClick={() => setValor("")}>
          Parcial
        </button>
      </div>
      <CampoNumero rotulo="Valor recebido" sufixo="R$" valor={valor} aoMudar={setValor} />
      {v > saldo + 0.001 && <p className="erro">O valor passa do saldo ({brl(saldo)}).</p>}
      <div className="chips">
        {(["pix", "dinheiro", "cartao"] as const).map((f) => (
          <button key={f} type="button" className={forma === f ? "ativo" : ""} onClick={() => setForma(f)}>
            {FORMA[f]}
          </button>
        ))}
      </div>
      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        <button type="button" className="btn" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="button" className="btn primario" disabled={!valido || enviando} onClick={confirmar}>
          {enviando ? "Salvando…" : valido ? `Receber ${brl(v)}` : "Informe o valor"}
        </button>
      </div>
    </div>
  );
}
