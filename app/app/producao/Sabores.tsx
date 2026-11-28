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

interface LinhaReceita {
  ingrediente_id: string;
  quantidade: string;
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
  const [rendimento, setRendimento] = useState(String(sabor?.rendimento ?? 1));
  const [mediaManual, setMediaManual] = useState(sabor?.media_manual != null ? String(sabor.media_manual).replace(".", ",") : "");
  const [descricao, setDescricao] = useState(sabor?.descricao ?? "");
  const [noCatalogo, setNoCatalogo] = useState(sabor?.no_catalogo ?? false);
  const [foto, setFoto] = useState<File | null>(null);
  const [linhas, setLinhas] = useState<LinhaReceita[]>(() =>
    cad.itens
      .filter((i) => i.sabor_id === sabor?.id)
      .map((i) => ({ ingrediente_id: i.ingrediente_id, quantidade: String(i.quantidade).replace(".", ",") })),
  );
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const notificar = useNotificar();
  // Peso e porção (tabela nutricional)
  const [pesoFinal, setPesoFinal] = useState(txt(sabor?.peso_final_g));
  const [porcao, setPorcao] = useState(txt(sabor?.porcao_g));
  const [medidaCaseira, setMedidaCaseira] = useState(sabor?.medida_caseira ?? "");
  const [porcoesEmbalagem, setPorcoesEmbalagem] = useState(txt(sabor?.porcoes_embalagem));
  const [verTabela, setVerTabela] = useState(false);

  const fotoPreview = useMemo(() => (foto ? URL.createObjectURL(foto) : sabor?.foto_url ?? null), [foto, sabor]);
  const ingPorId = useMemo(() => new Map(cad.ingredientes.map((i) => [i.id, i])), [cad.ingredientes]);

  // Regra 3: custo da receita = Σ quantidade × custo_por_unidade
  const custoReceita = linhas.reduce((t, l) => {
    const q = parseNum(l.quantidade);
    const ing = ingPorId.get(l.ingrediente_id);
    return t + (ing && q > 0 ? q * ing.custo_por_unidade : 0);
  }, 0);
  const rend = Number(rendimento) || 0;
  const custoUnitario = rend > 0 ? custoReceita / rend : 0;
  const precoNum = parseNum(preco);
  const margem = precoNum > 0 ? ((precoNum - custoUnitario) / precoNum) * 100 : null;

  const usados = new Set(linhas.map((l) => l.ingrediente_id));

  // Tabela nutricional calculada com o que está na tela (antes mesmo de salvar).
  const tabela = useMemo(() => {
    const id = sabor?.id ?? "novo";
    const base = {
      ...(sabor ?? ({} as Sabor)),
      id,
      rendimento: rend,
      peso_final_g: numOuNull(pesoFinal),
      porcao_g: numOuNull(porcao),
      medida_caseira: medidaCaseira.trim() || null,
      porcoes_embalagem: numOuNull(porcoesEmbalagem),
    } as Sabor;
    const itens = linhas
      .filter((l) => l.ingrediente_id && parseNum(l.quantidade) > 0)
      .map((l) => ({ sabor_id: id, ingrediente_id: l.ingrediente_id, quantidade: parseNum(l.quantidade) }));
    return calcularTabela(base, itens, ingPorId);
  }, [sabor, rend, pesoFinal, porcao, medidaCaseira, porcoesEmbalagem, linhas, ingPorId]);
  const porcaoSugerida = tabela.pesoFinal && rend ? tabela.pesoFinal / rend : 0;
  const perda = tabela.pesoCru > 0 && numOuNull(pesoFinal) ? (1 - tabela.pesoFinal / tabela.pesoCru) * 100 : null;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!(rend > 0)) return setErro("Rendimento deve ser maior que zero.");
    if (!(Number(validade) > 0)) return setErro("Validade deve ser maior que zero.");
    if (!(precoNum >= 0)) return setErro("Informe o preço de venda.");
    const itens = linhas
      .filter((l) => l.ingrediente_id)
      .map((l) => ({ ingrediente_id: l.ingrediente_id, quantidade: parseNum(l.quantidade) }));
    if (itens.some((i) => !(i.quantidade > 0))) return setErro("Preencha a quantidade de todos os ingredientes.");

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
        rendimento: rend,
        media_manual: Number.isFinite(mm) ? mm : null,
        descricao: descricao.trim() || null,
        no_catalogo: noCatalogo,
        peso_final_g: numOuNull(pesoFinal),
        porcao_g: numOuNull(porcao),
        medida_caseira: medidaCaseira.trim() || null,
        porcoes_embalagem: numOuNull(porcoesEmbalagem),
      };
      const salvo = ok<Sabor>(
        sabor
          ? await sb.from("sabores").update(linha).eq("id", sabor.id).select().single()
          : await sb.from("sabores").insert(linha).select().single(),
      );

      // Receita: substitui os itens pelos da tela
      ok(await sb.from("receita_itens").delete().eq("sabor_id", salvo.id));
      if (itens.length) ok(await sb.from("receita_itens").insert(itens.map((i) => ({ ...i, sabor_id: salvo.id }))));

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
        <h2>Receita</h2>
        {cad.ingredientes.length === 0 && <p className="sutil">Cadastre ingredientes na aba Ingredientes.</p>}
        {linhas.map((l, idx) => {
          const ing = ingPorId.get(l.ingrediente_id);
          return (
            <div key={idx} className="receita-item">
              <label className="campo" style={{ margin: 0 }}>
                <select
                  aria-label="Ingrediente"
                  value={l.ingrediente_id}
                  onChange={(e) => setLinhas(linhas.map((x, i) => (i === idx ? { ...x, ingrediente_id: e.target.value } : x)))}
                >
                  <option value="">Ingrediente…</option>
                  {cad.ingredientes
                    .filter((i) => i.id === l.ingrediente_id || !usados.has(i.id))
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.nome} ({i.unidade})
                      </option>
                    ))}
                </select>
              </label>
              <input
                aria-label={`Quantidade${ing ? ` em ${ing.unidade}` : ""}`}
                inputMode="decimal"
                placeholder={ing?.unidade ?? "qtd"}
                value={l.quantidade}
                onChange={(e) =>
                  setLinhas(linhas.map((x, i) => (i === idx ? { ...x, quantidade: e.target.value.replace(/[^\d.,]/g, "") } : x)))
                }
              />
              <button
                type="button"
                className="remover"
                aria-label="Remover ingrediente"
                onClick={() => setLinhas(linhas.filter((_, i) => i !== idx))}
              >
                ✕
              </button>
            </div>
          );
        })}
        {cad.ingredientes.length > usados.size && (
          <button
            type="button"
            className="btn largo"
            onClick={() => setLinhas([...linhas, { ingrediente_id: "", quantidade: "" }])}
            style={{ marginBottom: 12 }}
          >
            + Ingrediente
          </button>
        )}
        <CampoNumero rotulo="Rendimento" sufixo="unidades por receita" inteiro valor={rendimento} aoMudar={setRendimento} />

        <h2>Venda</h2>
        <CampoNumero rotulo="Preço de venda" sufixo="R$" valor={preco} aoMudar={setPreco} />
        <div className="resumo-custo" style={{ marginBottom: 16 }}>
          <div>
            <span className="sutil">Custo receita</span>
            <strong>{brl(custoReceita)}</strong>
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

        <h2>Peso e tabela nutricional</h2>
        <p className="sutil" style={{ marginBottom: 10 }}>
          Peso cru da receita (soma dos ingredientes): {num(Math.round(tabela.pesoCru), 0)} g. Pese tudo depois de assado para a
          tabela ficar certa.
        </p>
        <div className="linha">
          <CampoNumero
            rotulo="Peso final assado"
            sufixo="g, receita inteira"
            valor={pesoFinal}
            aoMudar={setPesoFinal}
            placeholder={tabela.pesoCru ? String(Math.round(tabela.pesoCru)) : ""}
          />
          <CampoNumero
            rotulo="Porção"
            sufixo="g"
            valor={porcao}
            aoMudar={setPorcao}
            placeholder={porcaoSugerida ? `${Math.round(porcaoSugerida)} (1 un)` : ""}
          />
        </div>
        {perda != null && (
          <p className="sutil" style={{ marginTop: -6, marginBottom: 10 }}>
            Perda no forno: {num(perda, 0)}% · cada unidade pronta ≈ {num(Math.round(porcaoSugerida), 0)} g
          </p>
        )}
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
