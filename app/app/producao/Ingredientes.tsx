"use client";

import { useState, type FormEvent } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { useDados } from "@/lib/useDados";
import { brl, dataLocalBR, parseNum } from "@/lib/format";
import type { Ingrediente, Unidade } from "@/lib/types";
import { CampoNumero, Carregando, Folha } from "../ui";
import { useNotificar } from "../Notificacoes";
import { carregarCadastro, TABELAS_CADASTRO } from "./dados";
import { NUTRIENTES, temNutricao, type ChaveNutriente } from "@/lib/nutricional";

const paraTexto = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));
const paraNumero = (t: string) => {
  const n = parseNum(t);
  return Number.isFinite(n) ? n : null;
};

/** Custo por unidade com casas suficientes para valores como R$ 0,0123/g. */
export const custoUnit = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 4 }).format(v);

export default function Ingredientes() {
  const { dados, erro, carregando, recarregar } = useDados(carregarCadastro, TABELAS_CADASTRO);
  const [editando, setEditando] = useState<Ingrediente | "novo" | null>(null);
  const [busca, setBusca] = useState("");

  const termo = busca.trim().toLowerCase();
  const lista = dados?.ingredientes.filter((i) => i.nome.toLowerCase().includes(termo)) ?? [];

  return (
    <>
      <label className="campo busca">
        <input type="search" placeholder="Buscar ingrediente ou embalagem" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      <Carregando erro={erro} carregando={carregando} />
      {dados && lista.length === 0 && <div className="vazio">Nenhum ingrediente encontrado.</div>}
      <div className="lista">
        {lista.map((i) => {
          const usos =
            dados!.itens.filter((r) => r.ingrediente_id === i.id).length +
            dados!.receitaIngredientes.filter((r) => r.ingrediente_id === i.id).length;
          return (
            <button key={i.id} className="item" onClick={() => setEditando(i)}>
              <div className="corpo">
                <h3>
                  {i.nome}
                  {!temNutricao(i) && <span className="selo neutro">sem tabela nutricional</span>}
                </h3>
                <div className="sutil">
                  {usos} {usos === 1 ? "receita" : "receitas"} · atualizado {dataLocalBR(i.atualizado_em)}
                </div>
              </div>
              <div className="valor">
                {custoUnit(i.custo_por_unidade)}
                <div className="sutil">por {i.unidade}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="rodape-acao">
        <div>
          <button className="btn primario largo" onClick={() => setEditando("novo")}>
            + Novo ingrediente
          </button>
        </div>
      </div>

      {editando && (
        <FormIngrediente
          ingrediente={editando === "novo" ? null : editando}
          emUso={
            editando !== "novo" &&
            !!dados &&
            [...dados.itens, ...dados.receitaIngredientes].some((r) => r.ingrediente_id === editando.id)
          }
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

function FormIngrediente({
  ingrediente,
  emUso,
  aoFechar,
  aoSalvar,
}: {
  ingrediente: Ingrediente | null;
  emUso: boolean;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const [nome, setNome] = useState(ingrediente?.nome ?? "");
  const [unidade, setUnidade] = useState<Unidade>(ingrediente?.unidade ?? "g");
  const [custo, setCusto] = useState(ingrediente ? String(ingrediente.custo_por_unidade).replace(".", ",") : "");
  // Calculadora: preço pago / tamanho da embalagem
  const [preco, setPreco] = useState("");
  const [tamanho, setTamanho] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const notificar = useNotificar();

  // Informação nutricional (por 100 g ou 100 ml)
  const [nut, setNut] = useState<Record<ChaveNutriente, string>>(
    () => Object.fromEntries(NUTRIENTES.map((n) => [n.chave, paraTexto(ingrediente?.[n.chave])])) as Record<ChaveNutriente, string>,
  );
  const [pesoUnidade, setPesoUnidade] = useState(paraTexto(ingrediente?.peso_unidade_g));
  const [densidade, setDensidade] = useState(paraTexto(ingrediente?.densidade_g_ml));
  const [naoAlimento, setNaoAlimento] = useState(ingrediente?.nao_alimento ?? false);
  const [gluten, setGluten] = useState(ingrediente?.contem_gluten ?? false);
  const [lactose, setLactose] = useState(ingrediente?.contem_lactose ?? false);
  const [alergenicos, setAlergenicos] = useState(ingrediente?.alergenicos ?? "");
  const [fonte, setFonte] = useState(ingrediente?.fonte_nutricional ?? "");
  const [abrirNutricao, setAbrirNutricao] = useState(!!ingrediente && !temNutricao(ingrediente));

  const calc = parseNum(preco) / parseNum(tamanho);
  const calcValido = Number.isFinite(calc) && calc >= 0;

  async function executar(acao: () => PromiseLike<{ error: unknown }>, titulo: string, detalhe?: string) {
    setEnviando(true);
    setErro(null);
    const { error } = await acao();
    setEnviando(false);
    if (error) setErro(mensagemErro(error));
    else {
      notificar({ tipo: "ok", titulo, detalhe });
      aoSalvar();
    }
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    const valor = parseNum(custo);
    if (!(valor >= 0)) return setErro("Informe o custo por unidade.");
    const linha = {
      nome: nome.trim(),
      unidade,
      custo_por_unidade: valor,
      ...Object.fromEntries(NUTRIENTES.map((n) => [n.chave, naoAlimento ? null : paraNumero(nut[n.chave])])),
      peso_unidade_g: unidade === "un" ? paraNumero(pesoUnidade) : null,
      densidade_g_ml: unidade === "ml" ? paraNumero(densidade) : null,
      nao_alimento: naoAlimento,
      contem_gluten: !naoAlimento && gluten,
      contem_lactose: !naoAlimento && lactose,
      alergenicos: naoAlimento ? null : alergenicos.trim() || null,
      fonte_nutricional: fonte.trim() || null,
    };
    const t = supabase().from("ingredientes");
    executar(
      () => (ingrediente ? t.update(linha).eq("id", ingrediente.id) : t.insert(linha)),
      `Ingrediente “${linha.nome}” ${ingrediente ? "salvo" : "criado"}`,
      `${custoUnit(valor)} por ${unidade}`,
    );
  }

  return (
    <Folha titulo={ingrediente ? "Editar ingrediente" : "Novo ingrediente"} aoFechar={aoFechar}>
      <form onSubmit={salvar}>
        <label className="campo">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder="Ex.: Cacau 70%, Pote 250ml" />
        </label>
        <label className="campo">
          Unidade
          <select value={unidade} onChange={(e) => setUnidade(e.target.value as Unidade)}>
            <option value="g">gramas (g)</option>
            <option value="ml">mililitros (ml)</option>
            <option value="un">unidade (un) — embalagens, ovos…</option>
          </select>
        </label>

        <div className="cartao">
          <p className="sutil" style={{ marginBottom: 8 }}>
            Calcular pelo preço da embalagem
          </p>
          <div className="linha">
            <CampoNumero rotulo="Preço pago" sufixo="R$" valor={preco} aoMudar={setPreco} />
            <CampoNumero rotulo="Conteúdo" sufixo={unidade} valor={tamanho} aoMudar={setTamanho} />
          </div>
          <button
            type="button"
            className="btn largo"
            disabled={!calcValido}
            onClick={() => setCusto(calc.toFixed(5).replace(".", ","))}
          >
            {calcValido ? `Usar ${custoUnit(calc)} por ${unidade}` : "Preencha preço e conteúdo"}
          </button>
        </div>

        <CampoNumero rotulo={`Custo por ${unidade}`} sufixo="R$" valor={custo} aoMudar={setCusto} />
        {parseNum(custo) >= 0 && (
          <p className="sutil" style={{ marginTop: -6, marginBottom: 12 }}>
            {unidade === "un" ? `${brl(parseNum(custo))} cada` : `${brl(parseNum(custo) * 1000)} por ${unidade === "g" ? "kg" : "litro"}`}
          </p>
        )}

        <label className="check">
          <input type="checkbox" checked={naoAlimento} onChange={(e) => setNaoAlimento(e.target.checked)} />
          Não é alimento (embalagem, etiqueta…) — fica fora da tabela nutricional
        </label>

        {!naoAlimento && (
          <div className="cartao">
            <button type="button" className="linha-sabor" style={{ padding: 0, minHeight: 40 }} onClick={() => setAbrirNutricao(!abrirNutricao)}>
              <div className="corpo">
                <h3>Informação nutricional</h3>
                <div className="sutil">por 100 {unidade === "ml" ? "ml" : "g"} · do rótulo ou da TACO</div>
              </div>
              <span className="seta" aria-hidden>
                {abrirNutricao ? "▴" : "▾"}
              </span>
            </button>

            {abrirNutricao && (
              <div style={{ marginTop: 12 }}>
                {unidade === "un" && (
                  <CampoNumero
                    rotulo="Peso de 1 unidade"
                    sufixo="g"
                    valor={pesoUnidade}
                    aoMudar={setPesoUnidade}
                    placeholder="ex.: 1 ovo = 50"
                  />
                )}
                {unidade === "ml" && (
                  <CampoNumero
                    rotulo="Densidade"
                    sufixo="g por ml"
                    valor={densidade}
                    aoMudar={setDensidade}
                    placeholder="vazio = 1 (água, leites)"
                  />
                )}
                <div className="linha">
                  {NUTRIENTES.map((n) => (
                    <CampoNumero
                      key={n.chave}
                      rotulo={n.rotulo}
                      sufixo={n.unidade}
                      valor={nut[n.chave]}
                      aoMudar={(v) => setNut((c) => ({ ...c, [n.chave]: v }))}
                    />
                  ))}
                </div>
                <p className="sutil" style={{ marginTop: -4, marginBottom: 12 }}>
                  Preencha pelo menos o valor energético. Campos vazios contam como zero.
                </p>
                <label className="check">
                  <input type="checkbox" checked={gluten} onChange={(e) => setGluten(e.target.checked)} />
                  Contém glúten
                </label>
                <label className="check">
                  <input type="checkbox" checked={lactose} onChange={(e) => setLactose(e.target.checked)} />
                  Contém lactose
                </label>
                <label className="campo">
                  Alérgenos (separados por vírgula)
                  <input value={alergenicos} onChange={(e) => setAlergenicos(e.target.value)} placeholder="ex.: amêndoa, ovo, soja" />
                </label>
                <label className="campo">
                  Fonte dos dados
                  <input value={fonte} onChange={(e) => setFonte(e.target.value)} placeholder="ex.: rótulo Marca X, TACO" />
                </label>
              </div>
            )}
          </div>
        )}

        {erro && <p className="erro">{erro}</p>}
        <button className="btn primario largo" disabled={enviando || !nome.trim()}>
          Salvar
        </button>
        {ingrediente && (
          <div className="acoes">
            <button
              type="button"
              className="btn perigo"
              disabled={enviando || emUso}
              onClick={() => {
                if (confirm(`Excluir "${ingrediente.nome}"?`))
                  executar(
                    () => supabase().from("ingredientes").delete().eq("id", ingrediente.id),
                    `Ingrediente “${ingrediente.nome}” excluído`,
                  );
              }}
            >
              {emUso ? "Em uso numa receita" : "Excluir"}
            </button>
          </div>
        )}
      </form>
    </Folha>
  );
}
