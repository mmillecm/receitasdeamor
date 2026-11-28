"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useDados } from "@/lib/useDados";
import { brl, parseNum } from "@/lib/format";
import { registrarVenda, removerDaFila, tentarDeNovo, useFila, type FormaPagamento } from "@/lib/filaVendas";
import { Carregando, Folha } from "../ui";
import { useNotificar, type Notificacao } from "../Notificacoes";
import { carregarVender, novoId, TABELAS_VENDER } from "./dados";
import EscolherCliente from "./EscolherCliente";
import CarregarBolsa from "./CarregarBolsa";
import FecharDia from "./FecharDia";

const FORMAS: { id: FormaPagamento; rotulo: string }[] = [
  { id: "pix", rotulo: "Pix" },
  { id: "dinheiro", rotulo: "Dinheiro" },
  { id: "cartao", rotulo: "Cartão" },
  { id: "conta", rotulo: "Conta" },
];

export default function Vender() {
  const { dados, erro, carregando, recarregar } = useDados(carregarVender, TABELAS_VENDER);
  const { pendentes, comErro, online, fila } = useFila();

  const [carrinho, setCarrinho] = useState<Record<string, number>>({});
  const [forma, setForma] = useState<FormaPagamento | null>(null);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [pontoId, setPontoId] = useState<string | null>(null);
  const [desconto, setDesconto] = useState("");
  const [folha, setFolha] = useState<null | "cliente" | "bolsa" | "fechar" | "fila">(null);
  const notificar = useNotificar();

  // Avisa quando vendas feitas sem internet terminam de ser enviadas.
  const pendentesAntes = useRef(pendentes.length);
  useEffect(() => {
    const enviadas = pendentesAntes.current - pendentes.length;
    pendentesAntes.current = pendentes.length;
    if (enviadas > 0 && comErro.length === 0) {
      notificar({
        tipo: "ok",
        titulo: enviadas === 1 ? "Venda pendente enviada" : `${enviadas} vendas pendentes enviadas`,
        detalhe: "A conexão voltou e o estoque foi atualizado.",
      });
      recarregar();
    }
  }, [pendentes.length, comErro.length, notificar, recarregar]);
  const [enviando, setEnviando] = useState(false);

  // Unidades já vendidas mas ainda não enviadas (offline) saem do que aparece na bolsa.
  const naFila = useMemo(() => {
    const m: Record<string, number> = {};
    for (const v of pendentes) for (const i of v.itens) m[i.sabor_id] = (m[i.sabor_id] ?? 0) + i.quantidade;
    return m;
  }, [pendentes]);

  const disponiveis = useMemo(
    () =>
      (dados?.sabores ?? [])
        .map((s) => ({ ...s, livre: s.bolsa - (naFila[s.id] ?? 0) }))
        .filter((s) => s.livre > 0 || carrinho[s.id]),
    [dados, naFila, carrinho],
  );
  const variosProdutos = new Set(disponiveis.map((s) => s.produto)).size > 1;

  const itens = Object.entries(carrinho)
    .filter(([, q]) => q > 0)
    .map(([id, q]) => ({ sabor: dados?.sabores.find((s) => s.id === id), quantidade: q }))
    .filter((i) => i.sabor);
  const subtotal = itens.reduce((t, i) => t + i.quantidade * i.sabor!.preco, 0);
  const desc = Math.min(Math.max(parseNum(desconto) || 0, 0), subtotal);
  const total = subtotal - desc;
  const nItens = itens.reduce((t, i) => t + i.quantidade, 0);
  const cliente = dados?.clientes.find((c) => c.id === clienteId);
  const ponto = dados?.pontos.find((p) => p.id === pontoId);

  function somar(id: string, delta: number, max: number) {
    setCarrinho((c) => {
      const q = Math.min(Math.max((c[id] ?? 0) + delta, 0), max);
      const novo = { ...c, [id]: q };
      if (q === 0) delete novo[id];
      return novo;
    });
  }

  function escolherForma(f: FormaPagamento) {
    setForma(f);
    if (f === "conta" && !clienteId) setFolha("cliente"); // Regra 6: conta exige cliente
  }

  function limpar() {
    setCarrinho({});
    setForma(null);
    setClienteId(null);
    setPontoId(null);
    setDesconto("");
  }

  async function confirmar() {
    if (!forma || nItens === 0) return;
    if (forma === "conta" && !clienteId) return setFolha("cliente");
    setEnviando(true);
    const venda = {
      id: novoId(),
      data: new Date().toISOString(),
      cliente_id: clienteId,
      ponto_id: pontoId,
      forma_pagamento: forma,
      desconto: desc,
      itens: itens.map((i) => ({ sabor_id: i.sabor!.id, quantidade: i.quantidade, preco_unitario: i.sabor!.preco })),
      total,
    };
    try {
      const r = await registrarVenda(venda);
      if (r.status === "erro") {
        // O banco recusou (ex.: estoque mudou). Mantém o carrinho para corrigir.
        notificar({ tipo: "erro", titulo: "Venda não registrada", detalhe: r.erro });
        recarregar();
        return;
      }
      limpar();
      const resumo = [
        venda.itens.map((i) => `${i.quantidade}× ${dados?.sabores.find((s) => s.id === i.sabor_id)?.nome}`).join(", "),
        FORMAS.find((f) => f.id === forma)?.rotulo,
        cliente?.nome,
      ]
        .filter(Boolean)
        .join(" · ");
      notificar(
        r.status === "enviada"
          ? { tipo: "ok", titulo: `Venda de ${brl(total)} registrada`, detalhe: resumo }
          : {
              tipo: "pendente",
              titulo: `Venda de ${brl(total)} salva no celular`,
              detalhe: `Sem internet: será enviada quando a conexão voltar. ${resumo}`,
            },
      );
      if (r.status === "enviada") recarregar();
    } catch (e) {
      notificar({ tipo: "erro", titulo: "Não foi possível salvar a venda", detalhe: String(e) });
    } finally {
      setEnviando(false);
    }
  }

  const podeConfirmar = nItens > 0 && !!forma && (forma !== "conta" || !!clienteId) && !enviando;

  return (
    <>
      <div className="topo-vender">
        <h1>Vender</h1>
        {(pendentes.length > 0 || comErro.length > 0 || !online) && (
          <button className={comErro.length ? "fila-chip erro-chip" : "fila-chip"} onClick={() => setFolha("fila")}>
            {comErro.length > 0
              ? `⚠ ${comErro.length} com erro`
              : pendentes.length > 0
                ? `⏳ ${pendentes.length} pendente${pendentes.length > 1 ? "s" : ""}`
                : "Sem internet"}
          </button>
        )}
      </div>

      <div className="acoes duas" style={{ marginTop: 0, marginBottom: 12 }}>
        <button className="btn" onClick={() => setFolha("bolsa")}>
          👜 Carregar bolsa
        </button>
        <button className="btn" onClick={() => setFolha("fechar")}>
          🌙 Fechar o dia
        </button>
      </div>

      {dados?.doCache && <p className="sutil">Sem internet: mostrando a última bolsa salva no celular.</p>}
      <Carregando erro={erro} carregando={carregando && !dados} />

      {dados && disponiveis.length === 0 && (
        <div className="vazio">
          A bolsa está vazia.
          <div className="acoes" style={{ justifyContent: "center" }}>
            <button className="btn primario" onClick={() => setFolha("bolsa")}>
              Carregar bolsa
            </button>
          </div>
        </div>
      )}

      <div className="grade-sabores grade-venda">
        {disponiveis.map((s) => {
          const noCarrinho = carrinho[s.id] ?? 0;
          const resta = s.livre - noCarrinho;
          const venceLogo = s.venceBolsa != null && s.venceBolsa <= 2;
          return (
            <button
              key={s.id}
              type="button"
              className={noCarrinho ? "escolhido" : ""}
              disabled={resta <= 0}
              onClick={() => somar(s.id, 1, s.livre)}
            >
              {noCarrinho > 0 && <span className="contador">{noCarrinho}</span>}
              {variosProdutos && <span className="sutil">{s.produto}</span>}
              <strong>{s.nome}</strong>
              <span className="preco">{brl(s.preco)}</span>
              <span className="sutil">
                {resta} na bolsa
                {venceLogo && <span className="selo alerta">vence {s.venceBolsa === 0 ? "hoje" : `em ${s.venceBolsa}d`}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {nItens > 0 && <div style={{ height: 230 }} aria-hidden />}

      {nItens > 0 && (
        <div className="carrinho">
          <div className="carrinho-itens">
            {itens.map(({ sabor, quantidade }) => (
              <span key={sabor!.id} className="carrinho-item">
                <button type="button" aria-label={`Tirar um ${sabor!.nome}`} onClick={() => somar(sabor!.id, -1, Infinity)}>
                  −
                </button>
                {quantidade}× {sabor!.nome}
              </span>
            ))}
            <button type="button" className="link-limpar" onClick={limpar}>
              Limpar
            </button>
          </div>
          <div className="pagamentos" role="radiogroup" aria-label="Forma de pagamento">
            {FORMAS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={forma === f.id}
                className={forma === f.id ? "ativo" : ""}
                onClick={() => escolherForma(f.id)}
              >
                {f.rotulo}
              </button>
            ))}
          </div>
          <button type="button" className="extras" onClick={() => setFolha("cliente")}>
            {cliente || ponto || desc > 0
              ? [cliente?.nome, ponto?.nome, desc > 0 ? `desconto ${brl(desc)}` : null].filter(Boolean).join(" · ")
              : "+ cliente, ponto ou desconto"}
          </button>
          <button className="btn primario largo grande" disabled={!podeConfirmar} onClick={confirmar}>
            {enviando
              ? "Salvando…"
              : !forma
                ? `Escolha o pagamento · ${brl(total)}`
                : forma === "conta" && !clienteId
                  ? "Escolha o cliente"
                  : `Confirmar ${brl(total)}`}
          </button>
        </div>
      )}

      {folha === "cliente" && dados && (
        <EscolherCliente
          clientes={dados.clientes}
          pontos={dados.pontos}
          clienteId={clienteId}
          pontoId={pontoId}
          desconto={desconto}
          exigeCliente={forma === "conta"}
          online={online}
          aoMudar={(c, p, d) => {
            setClienteId(c);
            setPontoId(p);
            setDesconto(d);
            setFolha(null);
          }}
          aoCriarCliente={recarregar}
          aoFechar={() => setFolha(null)}
        />
      )}

      {folha === "bolsa" && dados && (
        <CarregarBolsa
          sabores={dados.sabores}
          online={online}
          aoFechar={() => setFolha(null)}
          aoConcluir={(n: Notificacao) => {
            setFolha(null);
            notificar(n);
            recarregar();
          }}
        />
      )}

      {folha === "fechar" && dados && (
        <FecharDia
          sabores={dados.sabores}
          bloqueado={fila.length > 0 ? "Envie (ou resolva) as vendas pendentes antes de fechar o dia." : !online ? "Fechar o dia precisa de internet." : null}
          aoFechar={() => setFolha(null)}
          aoConcluir={(n: Notificacao) => {
            setFolha(null);
            notificar(n);
            recarregar();
          }}
        />
      )}

      {folha === "fila" && (
        <Folha titulo="Vendas no celular" aoFechar={() => setFolha(null)}>
          {!online && <p className="sutil">Sem internet. As vendas serão enviadas sozinhas quando a conexão voltar.</p>}
          {fila.length === 0 && <p className="sutil">Nenhuma venda aguardando envio.</p>}
          <div className="lista">
            {fila.map((v) => (
              <div key={v.id} className="item" style={{ flexWrap: "wrap" }}>
                <div className="corpo">
                  <h3>
                    {brl(v.total)} · {FORMAS.find((f) => f.id === v.forma_pagamento)?.rotulo}
                  </h3>
                  <div className="sutil">
                    {new Date(v.data).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} ·{" "}
                    {v.itens.map((i) => `${i.quantidade}× ${dados?.sabores.find((s) => s.id === i.sabor_id)?.nome ?? "?"}`).join(", ")}
                  </div>
                  {v.erro ? <p className="erro">{v.erro}</p> : <div className="sutil">⏳ pendente</div>}
                </div>
                {v.erro && (
                  <div className="acoes" style={{ width: "100%" }}>
                    <button className="btn" onClick={() => tentarDeNovo(v.id)}>
                      Tentar de novo
                    </button>
                    <button
                      className="btn perigo"
                      onClick={() => {
                        if (confirm("Descartar esta venda? Ela não será registrada.")) removerDaFila(v.id);
                      }}
                    >
                      Descartar
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Folha>
      )}
    </>
  );
}
