"use client";

import { useState, type FormEvent } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { useDados } from "@/lib/useDados";
import { Carregando, Folha } from "../ui";
import { useNotificar } from "../Notificacoes";
import { carregarClientes, TABELAS_CLIENTES, type Ponto } from "./dados";

/** Pontos de venda (condomínio, academia, escritório…). */
export default function Pontos() {
  const { dados, erro, carregando, recarregar } = useDados(carregarClientes, TABELAS_CLIENTES);
  const [editando, setEditando] = useState<Ponto | "novo" | null>(null);

  return (
    <>
      <Carregando erro={erro} carregando={carregando && !dados} />
      {dados && dados.pontos.length === 0 && (
        <div className="vazio">Nenhum ponto ainda. Ex.: Condomínio Flores, Academia do Centro.</div>
      )}
      <div className="lista">
        {dados?.pontos.map((p) => {
          const n = dados.clientes.filter((c) => c.ativo && c.ponto_id === p.id).length;
          return (
            <button key={p.id} type="button" className="item" onClick={() => setEditando(p)}>
              <div className="corpo">
                <h3>{p.nome}</h3>
                <div className="sutil">
                  {[p.bairro, `${n} ${n === 1 ? "cliente" : "clientes"}`].filter(Boolean).join(" · ")}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="rodape-acao">
        <div>
          <button className="btn primario largo" onClick={() => setEditando("novo")}>
            + Novo ponto
          </button>
        </div>
      </div>

      {editando && (
        <FormPonto
          ponto={editando === "novo" ? null : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null);
            recarregar();
          }}
        />
      )}
    </>
  );
}

function FormPonto({ ponto, aoFechar, aoSalvar }: { ponto: Ponto | null; aoFechar: () => void; aoSalvar: () => void }) {
  const notificar = useNotificar();
  const [nome, setNome] = useState(ponto?.nome ?? "");
  const [bairro, setBairro] = useState(ponto?.bairro ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function executar(acao: () => PromiseLike<{ error: unknown }>, titulo: string) {
    setEnviando(true);
    setErro(null);
    const { error } = await acao();
    setEnviando(false);
    if (error) return setErro(mensagemErro(error));
    notificar({ tipo: "ok", titulo });
    aoSalvar();
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    const linha = { nome: nome.trim(), bairro: bairro.trim() || null };
    const t = supabase().from("pontos");
    executar(
      () => (ponto ? t.update(linha).eq("id", ponto.id) : t.insert(linha)),
      `Ponto “${linha.nome}” ${ponto ? "salvo" : "criado"}`,
    );
  }

  return (
    <Folha titulo={ponto ? "Editar ponto" : "Novo ponto"} aoFechar={aoFechar}>
      <form onSubmit={salvar}>
        <label className="campo">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus={!ponto} />
        </label>
        <label className="campo">
          Bairro
          <input value={bairro} onChange={(e) => setBairro(e.target.value)} />
        </label>
        {erro && <p className="erro">{erro}</p>}
        <button className="btn primario largo" disabled={enviando || !nome.trim()}>
          Salvar
        </button>
        {ponto && (
          <div className="acoes">
            <button
              type="button"
              className="btn perigo"
              disabled={enviando}
              onClick={() => {
                if (confirm(`Excluir o ponto “${ponto.nome}”? Clientes e vendas dele ficam sem ponto.`))
                  executar(() => supabase().from("pontos").delete().eq("id", ponto.id), `Ponto “${ponto.nome}” excluído`);
              }}
            >
              Excluir
            </button>
          </div>
        )}
      </form>
    </Folha>
  );
}
