"use client";

import { useState, type FormEvent } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { Folha } from "../ui";
import { useNotificar } from "../Notificacoes";
import type { Cliente, Ponto } from "./dados";

// O aniversário é só dia e mês. No banco fica como data no ano 2000 (bissexto, aceita 29/02).
const ANO_FIXO = "2000";

/** "2000-03-14" → "14/03" */
function paraDiaMes(iso: string | null): string {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

/** Digitação com máscara: "1403" → "14/03". */
function mascararDiaMes(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

/** "14/03" → "2000-03-14"; "" → null; inválido → undefined. */
function paraData(dm: string): string | null | undefined {
  if (!dm) return null;
  const m = /^(\d{2})\/(\d{2})$/.exec(dm);
  if (!m) return undefined;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const diasNoMes = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
  if (!diasNoMes || dia < 1 || dia > diasNoMes) return undefined;
  return `${ANO_FIXO}-${m[2]}-${m[1]}`;
}

export default function FormCliente({
  cliente,
  pontos,
  aoFechar,
  aoSalvar,
}: {
  cliente: Cliente | null;
  pontos: Ponto[];
  aoFechar: () => void;
  aoSalvar: (id: string) => void;
}) {
  const notificar = useNotificar();
  const [nome, setNome] = useState(cliente?.nome ?? "");
  const [telefone, setTelefone] = useState(cliente?.telefone ?? "");
  const [aniversario, setAniversario] = useState(paraDiaMes(cliente?.aniversario ?? null));
  const aniversarioData = paraData(aniversario);
  const [pontoId, setPontoId] = useState(cliente?.ponto_id ?? "");
  const [observacoes, setObservacoes] = useState(cliente?.observacoes ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (aniversarioData === undefined) return setErro("Aniversário inválido. Use dia/mês, ex.: 14/03.");
    setEnviando(true);
    setErro(null);
    const linha = {
      nome: nome.trim(),
      telefone: telefone.trim() || null,
      aniversario: aniversarioData,
      ponto_id: pontoId || null,
      observacoes: observacoes.trim() || null,
    };
    const t = supabase().from("clientes");
    const { data, error } = cliente
      ? await t.update(linha).eq("id", cliente.id).select("id").single()
      : await t.insert(linha).select("id").single();
    setEnviando(false);
    if (error) return setErro(mensagemErro(error));
    notificar({ tipo: "ok", titulo: `Cliente “${linha.nome}” ${cliente ? "salvo" : "cadastrado"}` });
    aoSalvar(data.id);
  }

  return (
    <Folha titulo={cliente ? "Editar cliente" : "Novo cliente"} aoFechar={aoFechar}>
      <form onSubmit={salvar}>
        <label className="campo">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus={!cliente} />
        </label>
        <label className="campo">
          Telefone (WhatsApp)
          <input type="tel" inputMode="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(19) 98123-4567" />
        </label>
        <div className="linha">
          <label className="campo">
            Aniversário (dia/mês)
            <input
              inputMode="numeric"
              placeholder="14/03"
              maxLength={5}
              value={aniversario}
              onChange={(e) => setAniversario(mascararDiaMes(e.target.value))}
              aria-invalid={aniversarioData === undefined && aniversario.length === 5}
            />
          </label>
          <label className="campo">
            Ponto
            <select value={pontoId} onChange={(e) => setPontoId(e.target.value)}>
              <option value="">Nenhum</option>
              {pontos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="campo">
          Observações
          <textarea
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Ex.: prefere sem nozes, paga toda sexta"
          />
        </label>
        {erro && <p className="erro">{erro}</p>}
        <button className="btn primario largo" disabled={enviando || !nome.trim()}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
      </form>
    </Folha>
  );
}
