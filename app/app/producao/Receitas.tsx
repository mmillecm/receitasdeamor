"use client";

import { useMemo, useState, type FormEvent } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { ok, useDados } from "@/lib/useDados";
import { brl, casaBusca, num, parseNum } from "@/lib/format";
import { pesoCruReceita } from "@/lib/nutricional";
import type { Receita } from "@/lib/types";
import { CampoNumero, Carregando, Folha } from "../ui";
import { useNotificar } from "../Notificacoes";
import { carregarCadastro, TABELAS_CADASTRO, type Cadastro } from "./dados";
import { custoUnit } from "./Ingredientes";
import ListaItens, { linhasValidas, paraLinhas, type Linha } from "./ListaItens";

/** Receitas base: massas, recheios, coberturas… usadas em gramas na composição dos sabores. */
export default function Receitas() {
  const { dados, erro, carregando, recarregar } = useDados(carregarCadastro, TABELAS_CADASTRO);
  const [editando, setEditando] = useState<Receita | "novo" | null>(null);
  const [verArquivados, setVerArquivados] = useState(false);
  const [busca, setBusca] = useState("");

  const lista = dados?.receitas.filter((r) => (verArquivados || r.ativo) && casaBusca(r.nome, busca)) ?? [];

  return (
    <>
      <Carregando erro={erro} carregando={carregando} />
      <p className="sutil" style={{ marginBottom: 10 }}>
        Massas, recheios e coberturas. Cada sabor usa essas receitas em gramas.
      </p>
      <label className="campo busca">
        <input type="search" placeholder="Buscar receita" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={verArquivados} onChange={(e) => setVerArquivados(e.target.checked)} />
        Mostrar arquivados
      </label>
      {dados && dados.ingredientes.length === 0 && (
        <div className="vazio">Cadastre os ingredientes primeiro (aba Ingredientes).</div>
      )}
      {dados && dados.ingredientes.length > 0 && lista.length === 0 && (
        <div className="vazio">
          {busca.trim() ? "Nenhuma receita encontrada." : "Nenhuma receita. Ex.: Massa de brownie, Recheio de brigadeiro…"}
        </div>
      )}
      <div className="lista">
        {lista.map((r) => {
          const c = dados!.custosReceita.get(r.id);
          const nSabores = new Set(dados!.saborReceitas.filter((x) => x.receita_id === r.id).map((x) => x.sabor_id)).size;
          return (
            <button key={r.id} className={r.ativo ? "item" : "item arquivado"} onClick={() => setEditando(r)}>
              <div className="corpo">
                <h3>
                  {r.nome}
                  {!r.ativo && <span className="selo neutro">arquivada</span>}
                </h3>
                <div className="sutil">
                  rende {num(r.rendimento_g, 0)} g · usada em {nSabores} {nSabores === 1 ? "sabor" : "sabores"}
                </div>
              </div>
              <div className="valor">
                {brl((c?.custo_por_g ?? 0) * 100)}
                <div className="sutil">a cada 100 g</div>
              </div>
            </button>
          );
        })}
      </div>

      {dados && dados.ingredientes.length > 0 && (
        <div className="rodape-acao">
          <div>
            <button className="btn primario largo" onClick={() => setEditando("novo")}>
              + Nova receita
            </button>
          </div>
        </div>
      )}

      {editando && dados && (
        <FormReceita
          key={editando === "novo" ? "novo" : editando.id}
          receita={editando === "novo" ? null : editando}
          cad={dados}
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

function FormReceita({
  receita,
  cad,
  aoFechar,
  aoSalvar,
}: {
  receita: Receita | null;
  cad: Cadastro;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const [nome, setNome] = useState(receita?.nome ?? "");
  const [rende, setRende] = useState(receita ? String(receita.rendimento_g).replace(".", ",") : "");
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    paraLinhas(
      cad.receitaIngredientes.filter((i) => i.receita_id === receita?.id),
      (i) => i.ingrediente_id,
      (i) => i.quantidade,
    ),
  );
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const notificar = useNotificar();

  const ingPorId = useMemo(() => new Map(cad.ingredientes.map((i) => [i.id, i])), [cad.ingredientes]);
  const itens = linhasValidas(linhas);
  const custoTotal = itens.reduce((t, l) => t + (l.quantidade > 0 ? l.quantidade * (ingPorId.get(l.id)?.custo_por_unidade ?? 0) : 0), 0);
  const pesoCru = pesoCruReceita(
    itens.filter((i) => i.quantidade > 0).map((i) => ({ ingrediente_id: i.id, quantidade: i.quantidade })),
    ingPorId,
  );
  const rendeNum = parseNum(rende);
  const custoG = rendeNum > 0 ? custoTotal / rendeNum : 0;
  const perda = pesoCru > 0 && rendeNum > 0 && rendeNum < pesoCru ? (1 - rendeNum / pesoCru) * 100 : null;
  const usadaEm = receita ? cad.saborReceitas.filter((x) => x.receita_id === receita.id).length : 0;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!(rendeNum > 0)) return setErro("Informe quanto a receita rende em gramas (peso final).");
    if (itens.some((i) => !(i.quantidade > 0))) return setErro("Preencha a quantidade de todos os ingredientes.");
    setEnviando(true);
    setErro(null);
    try {
      const sb = supabase();
      const linha = { nome: nome.trim(), rendimento_g: rendeNum };
      const salva = ok<Receita>(
        receita
          ? await sb.from("receitas").update(linha).eq("id", receita.id).select().single()
          : await sb.from("receitas").insert(linha).select().single(),
      );
      ok(await sb.from("receita_ingredientes").delete().eq("receita_id", salva.id));
      if (itens.length)
        ok(
          await sb
            .from("receita_ingredientes")
            .insert(itens.map((i) => ({ receita_id: salva.id, ingrediente_id: i.id, quantidade: i.quantidade }))),
        );
      notificar({
        tipo: "ok",
        titulo: `Receita “${linha.nome}” ${receita ? "salva" : "criada"}`,
        detalhe: `${brl(custoTotal)} · ${brl(custoG * 100)} a cada 100 g`,
      });
      aoSalvar();
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setEnviando(false);
    }
  }

  async function alternarArquivo() {
    if (!receita) return;
    setEnviando(true);
    const { error } = await supabase().from("receitas").update({ ativo: !receita.ativo }).eq("id", receita.id);
    setEnviando(false);
    if (error) setErro(mensagemErro(error));
    else {
      notificar({ tipo: "ok", titulo: `Receita “${receita.nome}” ${receita.ativo ? "arquivada" : "reativada"}` });
      aoSalvar();
    }
  }

  return (
    <Folha titulo={receita ? "Editar receita" : "Nova receita"} aoFechar={aoFechar}>
      <form onSubmit={salvar}>
        <label className="campo">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Massa de brownie" required />
        </label>

        <h2>Ingredientes</h2>
        <ListaItens
          linhas={linhas}
          aoMudar={setLinhas}
          opcoes={cad.ingredientes.map((i) => ({ id: i.id, rotulo: i.nome, unidade: i.unidade }))}
          rotuloItem="Ingrediente"
          rotuloAdicionar="Ingrediente"
        />

        <h2>Rendimento</h2>
        <CampoNumero
          rotulo="Rende"
          sufixo="g, peso final"
          valor={rende}
          aoMudar={setRende}
          placeholder={pesoCru ? String(Math.round(pesoCru)) : ""}
        />
        <p className="sutil" style={{ marginTop: -6, marginBottom: 10 }}>
          Pese a receita pronta (a massa, depois de assada). Soma crua dos ingredientes: {num(Math.round(pesoCru), 0)} g
          {perda != null && ` · perda no forno ${num(perda, 0)}%`}.
        </p>

        <div className="resumo-custo" style={{ marginBottom: 16 }}>
          <div>
            <span className="sutil">Custo receita</span>
            <strong>{brl(custoTotal)}</strong>
          </div>
          <div>
            <span className="sutil">Custo/g</span>
            <strong>{custoUnit(custoG)}</strong>
          </div>
          <div>
            <span className="sutil">100 g</span>
            <strong>{brl(custoG * 100)}</strong>
          </div>
        </div>
        {usadaEm > 0 && (
          <p className="sutil" style={{ marginBottom: 10 }}>
            Usada em {usadaEm} {usadaEm === 1 ? "sabor" : "sabores"}: mudar aqui atualiza o custo de todos.
          </p>
        )}

        {erro && <p className="erro">{erro}</p>}
        <button className="btn primario largo" disabled={enviando || !nome.trim()}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
        {receita && (
          <div className="acoes">
            <button type="button" className="btn" disabled={enviando} onClick={alternarArquivo}>
              {receita.ativo ? "Arquivar" : "Reativar"}
            </button>
          </div>
        )}
      </form>
    </Folha>
  );
}
