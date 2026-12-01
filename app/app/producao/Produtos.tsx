"use client";

import { useState, type FormEvent } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { useDados } from "@/lib/useDados";
import { casaBusca } from "@/lib/format";
import type { Produto } from "@/lib/types";
import { Carregando, Folha } from "../ui";
import { useNotificar } from "../Notificacoes";
import { carregarCadastro, TABELAS_CADASTRO } from "./dados";

export default function Produtos() {
  const { dados, erro, carregando, recarregar } = useDados(carregarCadastro, TABELAS_CADASTRO);
  const [editando, setEditando] = useState<Produto | "novo" | null>(null);
  const [verArquivados, setVerArquivados] = useState(false);
  const [busca, setBusca] = useState("");

  const lista = dados?.produtos.filter((p) => (verArquivados || p.ativo) && casaBusca(p.nome, busca)) ?? [];

  return (
    <>
      <label className="campo busca">
        <input type="search" placeholder="Buscar produto" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      <Carregando erro={erro} carregando={carregando} />
      <label className="check">
        <input type="checkbox" checked={verArquivados} onChange={(e) => setVerArquivados(e.target.checked)} />
        Mostrar arquivados
      </label>
      {dados && lista.length === 0 && (
        <div className="vazio">{busca.trim() ? "Nenhum produto encontrado." : "Nenhum produto. Ex.: Brownie, Bolo de pote…"}</div>
      )}
      <div className="lista">
        {lista.map((p) => {
          const n = dados!.sabores.filter((s) => s.produto_id === p.id && s.ativo).length;
          return (
            <button key={p.id} className={p.ativo ? "item" : "item arquivado"} onClick={() => setEditando(p)}>
              <div className="corpo">
                <h3>
                  {p.nome}
                  {!p.ativo && <span className="selo neutro">arquivado</span>}
                </h3>
                <div className="sutil">
                  {n} {n === 1 ? "sabor ativo" : "sabores ativos"}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="rodape-acao">
        <div>
          <button className="btn primario largo" onClick={() => setEditando("novo")}>
            + Novo produto
          </button>
        </div>
      </div>

      {editando && (
        <FormProduto
          produto={editando === "novo" ? null : editando}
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

function FormProduto({
  produto,
  aoFechar,
  aoSalvar,
}: {
  produto: Produto | null;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const [nome, setNome] = useState(produto?.nome ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const notificar = useNotificar();

  async function executar(acao: () => PromiseLike<{ error: unknown }>, titulo: string) {
    setEnviando(true);
    setErro(null);
    const { error } = await acao();
    setEnviando(false);
    if (error) setErro(mensagemErro(error));
    else {
      notificar({ tipo: "ok", titulo });
      aoSalvar();
    }
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    const t = supabase().from("produtos");
    executar(
      () => (produto ? t.update({ nome: nome.trim() }).eq("id", produto.id) : t.insert({ nome: nome.trim() })),
      produto ? `Produto “${nome.trim()}” salvo` : `Produto “${nome.trim()}” criado`,
    );
  }

  return (
    <Folha titulo={produto ? "Editar produto" : "Novo produto"} aoFechar={aoFechar}>
      <form onSubmit={salvar}>
        <label className="campo">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus />
        </label>
        {erro && <p className="erro">{erro}</p>}
        <button className="btn primario largo" disabled={enviando || !nome.trim()}>
          Salvar
        </button>
        {produto && (
          <div className="acoes">
            <button
              type="button"
              className="btn"
              disabled={enviando}
              onClick={() =>
                executar(
                  () => supabase().from("produtos").update({ ativo: !produto.ativo }).eq("id", produto.id),
                  `Produto “${produto.nome}” ${produto.ativo ? "arquivado" : "reativado"}`,
                )
              }
            >
              {produto.ativo ? "Arquivar" : "Reativar"}
            </button>
          </div>
        )}
      </form>
    </Folha>
  );
}
