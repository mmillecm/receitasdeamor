"use client";

import { useMemo, useState } from "react";
import { useDados } from "@/lib/useDados";
import { brl, dataLocalBR } from "@/lib/format";
import { Carregando, Tabs } from "../ui";
import { carregarClientes, TABELAS_CLIENTES, type Cliente } from "./dados";
import DetalheCliente from "./DetalheCliente";
import FormCliente from "./FormCliente";
import Pontos from "./Pontos";

type Secao = "clientes" | "pontos";
type Filtro = "todos" | "devendo" | "arquivados";

export default function ClientesPage() {
  const { dados, erro, carregando, recarregar } = useDados(carregarClientes, TABELAS_CLIENTES);
  const [secao, setSecao] = useState<Secao>("clientes");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);

  const nomePonto = useMemo(() => new Map((dados?.pontos ?? []).map((p) => [p.id, p.nome])), [dados]);

  const lista = useMemo(() => {
    if (!dados) return [];
    const termo = busca.trim().toLowerCase();
    const digitos = termo.replace(/\D/g, "");
    return dados.clientes
      .filter((c) => (filtro === "arquivados" ? !c.ativo : c.ativo))
      .filter((c) => filtro !== "devendo" || (dados.saldos.get(c.id)?.saldo ?? 0) > 0)
      .filter(
        (c) =>
          !termo ||
          c.nome.toLowerCase().includes(termo) ||
          (digitos.length >= 3 && (c.telefone ?? "").replace(/\D/g, "").includes(digitos)),
      )
      .sort((a, b) =>
        filtro === "devendo"
          ? (dados.saldos.get(b.id)?.saldo ?? 0) - (dados.saldos.get(a.id)?.saldo ?? 0)
          : a.nome.localeCompare(b.nome),
      );
  }, [dados, busca, filtro]);

  const devedores = (dados?.clientes ?? []).filter((c) => (dados?.saldos.get(c.id)?.saldo ?? 0) > 0);
  const aReceber = devedores.reduce((t, c) => t + (dados?.saldos.get(c.id)?.saldo ?? 0), 0);
  const aberto: Cliente | undefined = dados?.clientes.find((c) => c.id === abertoId);

  return (
    <>
      <h1>Clientes</h1>
      <Tabs
        opcoes={[
          { id: "clientes", rotulo: "Clientes" },
          { id: "pontos", rotulo: "Pontos" },
        ]}
        valor={secao}
        aoMudar={setSecao}
      />

      {secao === "pontos" && <Pontos />}

      {secao === "clientes" && (
        <>
          <Carregando erro={erro} carregando={carregando && !dados} />
          {dados && (
            <button type="button" className="cartao a-receber" onClick={() => setFiltro("devendo")}>
              <span className="sutil">Total a receber</span>
              <strong>{brl(aReceber)}</strong>
              <span className="sutil">
                {devedores.length === 0
                  ? "ninguém devendo 🎉"
                  : `${devedores.length} ${devedores.length === 1 ? "cliente devendo" : "clientes devendo"}`}
              </span>
            </button>
          )}

          <label className="campo busca">
            <input type="search" placeholder="Buscar por nome ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
          <div className="chips">
            {(
              [
                ["todos", "Todos"],
                ["devendo", "Devendo"],
                ["arquivados", "Arquivados"],
              ] as const
            ).map(([id, rotulo]) => (
              <button key={id} type="button" className={filtro === id ? "ativo" : ""} onClick={() => setFiltro(id)}>
                {rotulo}
              </button>
            ))}
          </div>

          {dados && lista.length === 0 && (
            <div className="vazio">
              {busca ? "Nenhum cliente encontrado." : filtro === "devendo" ? "Ninguém devendo." : "Nenhum cliente ainda."}
            </div>
          )}

          <div className="lista">
            {lista.map((c) => {
              const s = dados!.saldos.get(c.id);
              const deve = (s?.saldo ?? 0) > 0;
              const info = [
                c.ponto_id ? nomePonto.get(c.ponto_id) : null,
                c.telefone,
                s?.ultima_compra ? `última compra ${dataLocalBR(s.ultima_compra)}` : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <button key={c.id} type="button" className={c.ativo ? "item" : "item arquivado"} onClick={() => setAbertoId(c.id)}>
                  <div className="corpo">
                    <h3>{c.nome}</h3>
                    {info && <div className="sutil">{info}</div>}
                  </div>
                  <div className="valor">
                    {deve ? (
                      <>
                        <span className="deve">{brl(s!.saldo)}</span>
                        <div className="sutil">deve</div>
                      </>
                    ) : (
                      <span className="sutil">em dia</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rodape-acao">
            <div>
              <button className="btn primario largo" onClick={() => setNovo(true)}>
                + Novo cliente
              </button>
            </div>
          </div>
        </>
      )}

      {aberto && dados && (
        <DetalheCliente
          cliente={aberto}
          saldo={dados.saldos.get(aberto.id)}
          pontos={dados.pontos}
          aoFechar={() => setAbertoId(null)}
          aoMudar={recarregar}
        />
      )}

      {novo && dados && (
        <FormCliente
          cliente={null}
          pontos={dados.pontos}
          aoFechar={() => setNovo(false)}
          aoSalvar={(id) => {
            setNovo(false);
            recarregar();
            setAbertoId(id);
          }}
        />
      )}
    </>
  );
}
