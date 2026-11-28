"use client";

import { useState } from "react";
import { mensagemErro, supabase } from "@/lib/supabase";
import { Folha } from "../ui";
import type { SaborVenda } from "./dados";
import type { Notificacao } from "../Notificacoes";

const vence = (d: number | null) => (d == null ? "" : d === 0 ? "vence hoje" : d === 1 ? "vence amanhã" : `vence em ${d}d`);

/** Casa → bolsa. Os sabores com lote que vence antes aparecem primeiro; o banco sempre tira o lote mais antigo. */
export default function CarregarBolsa({
  sabores,
  online,
  aoFechar,
  aoConcluir,
}: {
  sabores: SaborVenda[];
  online: boolean;
  aoFechar: () => void;
  aoConcluir: (n: Notificacao) => void;
}) {
  const naCasa = sabores
    .filter((s) => s.casa > 0)
    .sort((a, b) => (a.venceCasa ?? 99) - (b.venceCasa ?? 99) || a.nome.localeCompare(b.nome));
  const [qtd, setQtd] = useState<Record<string, number>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const total = Object.values(qtd).reduce((t, q) => t + q, 0);
  const mudar = (id: string, q: number, max: number) => setQtd((c) => ({ ...c, [id]: Math.min(Math.max(q, 0), max) }));

  async function carregar() {
    setEnviando(true);
    setErro(null);
    const itens = Object.entries(qtd)
      .filter(([, q]) => q > 0)
      .map(([sabor_id, quantidade]) => ({ sabor_id, quantidade }));
    const { error } = await supabase().rpc("carregar_bolsa", { p_itens: itens });
    setEnviando(false);
    if (error) return setErro(mensagemErro(error));
    aoConcluir({
      tipo: "ok",
      titulo: `Bolsa carregada: ${total} un`,
      detalhe: itens.map((i) => `${i.quantidade}× ${sabores.find((s) => s.id === i.sabor_id)?.nome}`).join(", "),
    });
  }

  return (
    <Folha titulo="Carregar bolsa" aoFechar={aoFechar}>
      {naCasa.length === 0 ? (
        <p className="vazio">Não há estoque válido na casa. Registre uma produção primeiro.</p>
      ) : (
        <p className="sutil" style={{ marginBottom: 12 }}>
          Sai primeiro o lote que vence antes. Os que vencem logo estão no topo.
        </p>
      )}
      <div className="lista">
        {naCasa.map((s) => {
          const q = qtd[s.id] ?? 0;
          const alerta = s.venceCasa != null && s.venceCasa <= 2;
          return (
            <div key={s.id} className="item">
              <div className="corpo">
                <h3>{s.nome}</h3>
                <div className="sutil">
                  casa {s.casa} · bolsa {s.bolsa}
                  {s.venceCasa != null && (
                    <span className={alerta ? "selo alerta" : "selo neutro"}>{vence(s.venceCasa)}</span>
                  )}
                </div>
                <button type="button" className="link-limpar" onClick={() => mudar(s.id, s.casa, s.casa)}>
                  levar tudo ({s.casa})
                </button>
              </div>
              <div className="stepper pequeno">
                <button type="button" aria-label={`Menos ${s.nome}`} onClick={() => mudar(s.id, q - 1, s.casa)}>
                  −
                </button>
                <strong>{q}</strong>
                <button type="button" aria-label={`Mais ${s.nome}`} onClick={() => mudar(s.id, q + 1, s.casa)}>
                  +
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {erro && <p className="erro">{erro}</p>}
      {!online && <p className="erro">Carregar a bolsa precisa de internet.</p>}
      {naCasa.length > 0 && (
        <button className="btn primario largo grande" disabled={!total || enviando || !online} onClick={carregar}>
          {enviando ? "Carregando…" : `Levar ${total} un para a bolsa`}
        </button>
      )}
    </Folha>
  );
}
