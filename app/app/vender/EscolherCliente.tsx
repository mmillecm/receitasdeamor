"use client";

import { useState } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { CampoNumero, Folha } from "../ui";
import type { DadosVender } from "./dados";

/** Cliente, ponto e desconto da venda. Tocar num cliente já confirma (menos toques). */
export default function EscolherCliente({
  clientes,
  pontos,
  clienteId,
  pontoId,
  desconto,
  exigeCliente,
  online,
  aoMudar,
  aoCriarCliente,
  aoFechar,
}: {
  clientes: DadosVender["clientes"];
  pontos: DadosVender["pontos"];
  clienteId: string | null;
  pontoId: string | null;
  desconto: string;
  exigeCliente: boolean;
  online: boolean;
  aoMudar: (cliente: string | null, ponto: string | null, desconto: string) => void;
  aoCriarCliente: () => void;
  aoFechar: () => void;
}) {
  const [busca, setBusca] = useState("");
  const [ponto, setPonto] = useState(pontoId);
  const [desc, setDesc] = useState(desconto);
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);

  const termo = busca.trim().toLowerCase();
  const lista = clientes.filter((c) => !termo || c.nome.toLowerCase().includes(termo)).slice(0, 30);
  const existe = clientes.some((c) => c.nome.trim().toLowerCase() === termo);

  async function criar() {
    setCriando(true);
    setErro(null);
    const { data, error } = await supabase()
      .from("clientes")
      .insert({ nome: busca.trim(), ponto_id: ponto })
      .select("id")
      .single();
    setCriando(false);
    if (error) return setErro(mensagemErro(error));
    aoCriarCliente();
    aoMudar(data.id, ponto, desc);
  }

  return (
    <Folha titulo={exigeCliente ? "Venda na conta: cliente" : "Cliente, ponto e desconto"} aoFechar={aoFechar}>
      {pontos.length > 0 && (
        <>
          <p className="sutil" style={{ marginBottom: 6 }}>
            Ponto
          </p>
          <div className="chips">
            <button type="button" className={!ponto ? "ativo" : ""} onClick={() => setPonto(null)}>
              Nenhum
            </button>
            {pontos.map((p) => (
              <button key={p.id} type="button" className={ponto === p.id ? "ativo" : ""} onClick={() => setPonto(p.id)}>
                {p.nome}
              </button>
            ))}
          </div>
        </>
      )}

      {!exigeCliente && <CampoNumero rotulo="Desconto" sufixo="R$" valor={desc} aoMudar={setDesc} placeholder="0,00" />}

      <label className="campo">
        Cliente {exigeCliente ? "(obrigatório na conta)" : "(opcional)"}
        <input type="search" placeholder="Buscar ou digitar nome novo" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>

      {termo && !existe && (
        <button type="button" className="btn largo" disabled={criando || !online} onClick={criar} style={{ marginBottom: 8 }}>
          {online ? `+ Cadastrar “${busca.trim()}”` : "Sem internet para cadastrar cliente"}
        </button>
      )}
      {erro && <p className="erro">{erro}</p>}

      <div className="lista">
        {!exigeCliente && (
          <button type="button" className={!clienteId ? "item escolhido-item" : "item"} onClick={() => aoMudar(null, ponto, desc)}>
            <div className="corpo">
              <h3>Sem cliente</h3>
            </div>
          </button>
        )}
        {lista.map((c) => (
          <button
            key={c.id}
            type="button"
            className={c.id === clienteId ? "item escolhido-item" : "item"}
            onClick={() => aoMudar(c.id, ponto, desc)}
          >
            <div className="corpo">
              <h3>{c.nome}</h3>
            </div>
          </button>
        ))}
      </div>

      {!exigeCliente && (
        <button type="button" className="btn primario largo" onClick={() => aoMudar(clienteId, ponto, desc)}>
          Pronto
        </button>
      )}
    </Folha>
  );
}
