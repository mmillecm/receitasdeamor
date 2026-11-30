"use client";

import { useMemo, useState, type FormEvent } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { ok, useDados } from "@/lib/useDados";
import { brl, num, parseNum } from "@/lib/format";
import { enviarFotoSabor } from "@/lib/foto";
import type { Sabor } from "@/lib/types";
import { CampoNumero, Carregando, Folha } from "../ui";
import { useNotificar } from "../Notificacoes";
import { carregarCadastro, TABELAS_CADASTRO, type Cadastro } from "./dados";
import { custoUnit } from "./Ingredientes";
import { calcularTabela } from "@/lib/nutricional";
import TabelaNutricional from "./TabelaNutricional";
import ListaItens, { linhasValidas, paraLinhas, type Linha } from "./ListaItens";

const txt = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));
const numOuNull = (t: string) => {
  const n = parseNum(t);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export default function Sabores() {
  const { dados, erro, carregando, recarregar } = useDados(carregarCadastro, TABELAS_CADASTRO);
  const [editando, setEditando] = useState<Sabor | "novo" | null>(null);
  const [busca, setBusca] = useState("");
  const [produtoFiltro, setProdutoFiltro] = useState("");
  const [verArquivados, setVerArquivados] = useState(false);

  const grupos = useMemo(() => {
    if (!dados) return [];
    const termo = busca.trim().toLowerCase();
    return dados.produtos
      .filter((p) => !produtoFiltro || p.id === produtoFiltro)
      .map((p) => ({
        produto: p,
        sabores: dados.sabores.filter(
          (s) =>
            s.produto_id === p.id &&
            (verArquivados || (s.ativo && p.ativo)) &&
            (!termo || s.nome.toLowerCase().includes(termo)),
        ),
      }))
      .filter((g) => g.sabores.length > 0);
  }, [dados, busca, produtoFiltro, verArquivados]);

  return (
    <>
      <label className="campo busca">
        <input type="search" placeholder="Buscar sabor" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      {dados && dados.produtos.length > 1 && (
        <label className="campo">
          <select value={produtoFiltro} onChange={(e) => setProdutoFiltro(e.target.value)}>
            <option value="">Todos os produtos</option>
            {dados.produtos
              .filter((p) => p.ativo)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
          </select>
        </label>
      )}
      <label className="check">
        <input type="checkbox" checked={verArquivados} onChange={(e) => setVerArquivados(e.target.checked)} />
        Mostrar arquivados
      </label>

      <Carregando erro={erro} carregando={carregando} />
      {dados && dados.produtos.filter((p) => p.ativo).length === 0 && (
        <div className="vazio">Cadastre um produto primeiro (aba Produtos).</div>
      )}
      {dados && dados.produtos.length > 0 && grupos.length === 0 && <div className="vazio">Nenhum sabor encontrado.</div>}

      {grupos.map(({ produto, sabores }) => (
        <section key={produto.id}>
          <h2>{produto.nome}</h2>
          <div className="lista">
            {sabores.map((s) => {
              const c = dados!.custos.get(s.id)?.custo_unitario ?? 0;
              const margem = s.preco_venda > 0 ? ((s.preco_venda - c) / s.preco_venda) * 100 : 0;
              return (
                <button key={s.id} className={s.ativo ? "item" : "item arquivado"} onClick={() => setEditando(s)}>
                  {s.foto_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="miniatura" src={s.foto_url} alt="" />
                  ) : (
                    <div className="miniatura" aria-hidden>
                      🧁
                    </div>
                  )}
                  <div className="corpo">
                    <h3>
                      {s.nome}
                      {!s.ativo && <span className="selo neutro">arquivado</span>}
                      {s.ativo && s.no_catalogo && <span className="selo">catálogo</span>}
                    </h3>
                    <div className="sutil">
                      custo {brl(c)} · margem {num(margem, 0)}%
                    </div>
                  </div>
                  <div className="valor">{brl(s.preco_venda)}</div>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {dados && dados.produtos.some((p) => p.ativo) && (
        <div className="rodape-acao">
          <div>
            <button className="btn primario largo" onClick={() => setEditando("novo")}>
              + Novo sabor
            </button>
          </div>
        </div>
      )}

      {editando && dados && (
        <FormSabor
          key={editando === "novo" ? "novo" : editando.id}
          sabor={editando === "novo" ? null : editando}
          cad={dados}
          produtoPadrao={produtoFiltro}
          aoFechar={() => setEditando(null)}
          aoSalvar={async (s) => {
            await recarregar(); // garante a receita atualizada antes de reabrir (ex.: cópia)
            setEditando(s);
          }}
        />
      )}
    </>
  );
}

function FormSabor({
  sabor,
  cad,
  produtoPadrao,
  aoFechar,
  aoSalvar,
}: {
  sabor: Sabor | null;
  cad: Cadastro;
  produtoPadrao: string;
  aoFechar: () => void;
  /** Recebe o sabor salvo (ou null para fechar). */
  aoSalvar: (s: Sabor | null) => void;
}) {
  const produtosAtivos = cad.produtos.filter((p) => p.ativo || p.id === sabor?.produto_id);
  const [produtoId, setProdutoId] = useState(sabor?.produto_id ?? (produtoPadrao || produtosAtivos[0]?.id || ""));
  const [nome, setNome] = useState(sabor?.nome ?? "");
  const [preco, setPreco] = useState(sabor ? String(sabor.preco_venda).replace(".", ",") : "");
  const [validade, setValidade] = useState(String(sabor?.validade_dias ?? 7));
  const [mediaManual, setMediaManual] = useState(sabor?.media_manual != null ? String(sabor.media_manual).replace(".", ",") : "");
  const [descricao, setDescricao] = useState(sabor?.descricao ?? "");
  const [noCatalogo, setNoCatalogo] = useState(sabor?.no_catalogo ?? false);
  const [foto, setFoto] = useState<File | null>(null);
  // Composição de 1 unidade: gramas de cada receita base + itens avulsos (embalagem…)
  const [partes, setPartes] = useState<Linha[]>(() =>
    paraLinhas(
      cad.saborReceitas.filter((x) => x.sabor_id === sabor?.id),
      (x) => x.receita_id,
      (x) => x.gramas,
    ),
  );
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    paraLinhas(
      cad.itens.filter((i) => i.sabor_id === sabor?.id),
      (i) => i.ingrediente_id,
      (i) => i.quantidade,
    ),
  );
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const notificar = useNotificar();
  // Peso e porção (tabela nutricional)
  const [porcao, setPorcao] = useState(txt(sabor?.porcao_g));
  const [medidaCaseira, setMedidaCaseira] = useState(sabor?.medida_caseira ?? "");
  const [porcoesEmbalagem, setPorcoesEmbalagem] = useState(txt(sabor?.porcoes_embalagem));
  const [verTabela, setVerTabela] = useState(false);

  const fotoPreview = useMemo(() => (foto ? URL.createObjectURL(foto) : sabor?.foto_url ?? null), [foto, sabor]);
  const ingPorId = useMemo(() => new Map(cad.ingredientes.map((i) => [i.id, i])), [cad.ingredientes]);

  const recPorId = useMemo(() => new Map(cad.receitas.map((r) => [r.id, r])), [cad.receitas]);
  const partesOk = linhasValidas(partes);
  const itensOk = linhasValidas(linhas);

  // Custo de 1 unidade = Σ gramas × custo/g da receita base + Σ itens avulsos
  const custoPartes = partesOk.reduce(
    (t, p) => t + (p.quantidade > 0 ? p.quantidade * (cad.custosReceita.get(p.id)?.custo_por_g ?? 0) : 0),
    0,
  );
  const custoItens = itensOk.reduce(
    (t, i) => t + (i.quantidade > 0 ? i.quantidade * (ingPorId.get(i.id)?.custo_por_unidade ?? 0) : 0),
    0,
  );
  const custoUnitario = custoPartes + custoItens;
  const precoNum = parseNum(preco);
  const margem = precoNum > 0 ? ((precoNum - custoUnitario) / precoNum) * 100 : null;

  // Tabela nutricional calculada com o que está na tela (antes mesmo de salvar).
  const tabela = useMemo(
    () =>
      calcularTabela(
        {
          porcao_g: numOuNull(porcao),
          medida_caseira: medidaCaseira.trim() || null,
          porcoes_embalagem: numOuNull(porcoesEmbalagem),
        },
        {
          partes: linhasValidas(partes)
            .filter((p) => p.quantidade > 0)
            .map((p) => ({ receita_id: p.id, gramas: p.quantidade })),
          itens: linhasValidas(linhas)
            .filter((i) => i.quantidade > 0)
            .map((i) => ({ ingrediente_id: i.id, quantidade: i.quantidade })),
        },
        ingPorId,
        recPorId,
        cad.receitaIngredientes,
      ),
    [porcao, medidaCaseira, porcoesEmbalagem, partes, linhas, ingPorId, recPorId, cad.receitaIngredientes],
  );

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!(Number(validade) > 0)) return setErro("Validade deve ser maior que zero.");
    if (!(precoNum >= 0)) return setErro("Informe o preço de venda.");
    if (partesOk.some((p) => !(p.quantidade > 0))) return setErro("Preencha as gramas de todas as receitas.");
    if (itensOk.some((i) => !(i.quantidade > 0))) return setErro("Preencha a quantidade de todos os itens avulsos.");

    setEnviando(true);
    setErro(null);
    try {
      const sb = supabase();
      const mm = parseNum(mediaManual);
      const linha = {
        produto_id: produtoId,
        nome: nome.trim(),
        preco_venda: precoNum,
        validade_dias: Number(validade),
        media_manual: Number.isFinite(mm) ? mm : null,
        descricao: descricao.trim() || null,
        no_catalogo: noCatalogo,
        porcao_g: numOuNull(porcao),
        medida_caseira: medidaCaseira.trim() || null,
        porcoes_embalagem: numOuNull(porcoesEmbalagem),
      };
      const salvo = ok<Sabor>(
        sabor
          ? await sb.from("sabores").update(linha).eq("id", sabor.id).select().single()
          : await sb.from("sabores").insert(linha).select().single(),
      );

      // Composição: substitui pelo que está na tela
      ok(await sb.from("sabor_receitas").delete().eq("sabor_id", salvo.id));
      if (partesOk.length)
        ok(
          await sb
            .from("sabor_receitas")
            .insert(partesOk.map((p) => ({ sabor_id: salvo.id, receita_id: p.id, gramas: p.quantidade }))),
        );
      ok(await sb.from("receita_itens").delete().eq("sabor_id", salvo.id));
      if (itensOk.length)
        ok(
          await sb
            .from("receita_itens")
            .insert(itensOk.map((i) => ({ sabor_id: salvo.id, ingrediente_id: i.id, quantidade: i.quantidade }))),
        );

      if (foto) {
        const url = await enviarFotoSabor(salvo.id, foto);
        ok(await sb.from("sabores").update({ foto_url: url }).eq("id", salvo.id));
      }
      notificar({
        tipo: "ok",
        titulo: `Sabor “${linha.nome}” ${sabor ? "salvo" : "criado"}`,
        detalhe: `${brl(precoNum)} · custo ${brl(custoUnitario)}/un${margem != null ? ` · margem ${num(margem, 0)}%` : ""}`,
      });
      aoSalvar(null);
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setEnviando(false);
    }
  }

  async function duplicar() {
    if (!sabor) return;
    setEnviando(true);
    setErro(null);
    try {
      const sb = supabase();
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, ...resto } = sabor;
      const copia = ok<Sabor>(
        await sb
          .from("sabores")
          .insert({ ...resto, nome: `${sabor.nome} (cópia)`, no_catalogo: false, ativo: true })
          .select()
          .single(),
      );
      const partesOrig = cad.saborReceitas.filter((x) => x.sabor_id === sabor.id);
      if (partesOrig.length)
        ok(await sb.from("sabor_receitas").insert(partesOrig.map((x) => ({ ...x, sabor_id: copia.id }))));
      const itens = cad.itens.filter((i) => i.sabor_id === sabor.id);
      if (itens.length) ok(await sb.from("receita_itens").insert(itens.map((i) => ({ ...i, sabor_id: copia.id }))));
      notificar({ tipo: "ok", titulo: `Sabor duplicado`, detalhe: `“${copia.nome}” aberto para edição` });
      aoSalvar(copia); // abre a cópia para edição
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setEnviando(false);
    }
  }

  async function alternarArquivo() {
    if (!sabor) return;
    setEnviando(true);
    const { error } = await supabase().from("sabores").update({ ativo: !sabor.ativo }).eq("id", sabor.id);
    setEnviando(false);
    if (error) setErro(mensagemErro(error));
    else {
      notificar({ tipo: "ok", titulo: `Sabor “${sabor.nome}” ${sabor.ativo ? "arquivado" : "reativado"}` });
      aoSalvar(null);
    }
  }

  return (
    <Folha titulo={sabor ? "Editar sabor" : "Novo sabor"} aoFechar={aoFechar}>
      <form onSubmit={salvar}>
        <label className="campo">
          Produto
          <select value={produtoId} onChange={(e) => setProdutoId(e.target.value)} required>
            {produtosAtivos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          Nome do sabor
          <input value={nome} onChange={(e) => setNome(e.target.value)} required />
        </label>
        <h2>1 unidade leva</h2>
        <p className="sutil" style={{ marginBottom: 10 }}>
          As gramas de cada receita base numa unidade pronta (como você pesa).
        </p>
        {cad.receitas.length === 0 && <p className="sutil">Cadastre massas e recheios na aba Receitas.</p>}
        <ListaItens
          linhas={partes}
          aoMudar={setPartes}
          opcoes={cad.receitas
            .filter((r) => r.ativo || partes.some((p) => p.id === r.id))
            .map((r) => ({ id: r.id, rotulo: r.nome, unidade: "g" }))}
          rotuloItem="Receita"
          rotuloAdicionar="Receita (massa, recheio…)"
        />
        <h3 style={{ margin: "4px 0 8px" }}>Itens avulsos</h3>
        <p className="sutil" style={{ marginBottom: 10 }}>
          Embalagem, decoração ou ingrediente usado direto (por unidade).
        </p>
        <ListaItens
          linhas={linhas}
          aoMudar={setLinhas}
          opcoes={cad.ingredientes.map((i) => ({ id: i.id, rotulo: i.nome, unidade: i.unidade }))}
          rotuloItem="Item"
          rotuloAdicionar="Item avulso"
        />
        <p className="sutil" style={{ marginBottom: 12 }}>
          Peso da unidade: <strong>{num(Math.round(tabela.pesoUnidade), 0)} g</strong>
        </p>

        <h2>Venda</h2>
        <CampoNumero rotulo="Preço de venda" sufixo="R$" valor={preco} aoMudar={setPreco} />
        <div className="resumo-custo" style={{ marginBottom: 16 }}>
          <div>
            <span className="sutil">Massa/recheios</span>
            <strong>{brl(custoPartes)}</strong>
          </div>
          <div>
            <span className="sutil">Custo/un</span>
            <strong>{custoUnitario < 0.1 && custoUnitario > 0 ? custoUnit(custoUnitario) : brl(custoUnitario)}</strong>
          </div>
          <div>
            <span className="sutil">Margem</span>
            <strong>{margem == null ? "—" : `${num(margem, 0)}%`}</strong>
          </div>
        </div>
        <div className="linha">
          <CampoNumero rotulo="Validade" sufixo="dias" inteiro valor={validade} aoMudar={setValidade} />
          <CampoNumero rotulo="Média manual" sufixo="un/dia" valor={mediaManual} aoMudar={setMediaManual} placeholder="opcional" />
        </div>

        <h2>Tabela nutricional</h2>
        <CampoNumero
          rotulo="Porção"
          sufixo="g"
          valor={porcao}
          aoMudar={setPorcao}
          placeholder={tabela.pesoUnidade ? `${Math.round(tabela.pesoUnidade)} (1 un)` : ""}
        />
        <div className="linha">
          <label className="campo">
            Medida caseira
            <input value={medidaCaseira} onChange={(e) => setMedidaCaseira(e.target.value)} placeholder="1 unidade" />
          </label>
          <CampoNumero
            rotulo="Porções por embalagem"
            valor={porcoesEmbalagem}
            aoMudar={setPorcoesEmbalagem}
            placeholder="1"
          />
        </div>
        <button type="button" className="btn largo" onClick={() => setVerTabela(!verTabela)} style={{ marginBottom: 12 }}>
          {verTabela ? "Esconder tabela nutricional" : `Ver tabela nutricional${tabela.completa ? "" : " (incompleta)"}`}
        </button>
        {verTabela && (
          <>
            <TabelaNutricional t={tabela} titulo={`${cad.produtos.find((p) => p.id === produtoId)?.nome ?? ""} ${nome}`.trim()} />
            <button type="button" className="btn largo" onClick={() => window.print()} style={{ margin: "8px 0 12px" }}>
              🖨️ Imprimir tabela
            </button>
          </>
        )}

        <h2>Catálogo</h2>
        {fotoPreview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="foto-preview" src={fotoPreview} alt="Foto do sabor" />
        )}
        <label className="btn largo" style={{ marginBottom: 12 }}>
          📷 {fotoPreview ? "Trocar foto" : "Tirar foto"}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
          />
        </label>
        <label className="campo">
          Descrição
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex.: Sem açúcar refinado, adoçado com tâmaras."
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={noCatalogo} onChange={(e) => setNoCatalogo(e.target.checked)} />
          Mostrar no catálogo
        </label>

        {erro && <p className="erro">{erro}</p>}
        <button className="btn primario largo" disabled={enviando || !nome.trim() || !produtoId}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
        {sabor && (
          <div className="acoes">
            <button type="button" className="btn" disabled={enviando} onClick={duplicar}>
              Duplicar
            </button>
            <button type="button" className="btn" disabled={enviando} onClick={alternarArquivo}>
              {sabor.ativo ? "Arquivar" : "Reativar"}
            </button>
          </div>
        )}
      </form>
    </Folha>
  );
}
