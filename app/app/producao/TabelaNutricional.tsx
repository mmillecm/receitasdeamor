"use client";

import { fmtNutriente, NUTRIENTES, type Tabela } from "@/lib/nutricional";
import { num } from "@/lib/format";

/** Tabela no formato da IN 75/2020 (100 g, porção e %VD), com lupa e alérgenos. */
export default function TabelaNutricional({ t, titulo }: { t: Tabela; titulo: string }) {
  const g = (v: number) => num(Math.round(v), 0);

  return (
    <div className="tabela-nutri-area">
      {!t.completa && (
        <div className="aviso-nutri">
          <strong>Tabela incompleta (estimativa parcial)</strong>
          <ul>
            {!t.pesoFinalInformado && <li>Informe o peso final da receita depois de assada (usando o peso cru: {g(t.pesoCru)} g).</li>}
            {t.semDados.length > 0 && <li>Sem informação nutricional: {t.semDados.join(", ")}.</li>}
            {t.semPeso.length > 0 && <li>Sem peso por unidade: {t.semPeso.join(", ")}.</li>}
            {t.pesoCru === 0 && <li>Cadastre a receita (ingredientes e quantidades).</li>}
          </ul>
        </div>
      )}

      <div className="imprimivel">
        {t.lupa.length > 0 && (
          <div className="lupa" aria-label="Rotulagem frontal">
            <span className="lupa-icone" aria-hidden>
              🔍
            </span>
            <div>
              {t.lupa.map((l) => (
                <div key={l}>
                  ALTO EM <strong>{l}</strong>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="tabela-nutri-cabecalho">
          <strong>INFORMAÇÃO NUTRICIONAL</strong>
          <span>{titulo}</span>
          <span>
            Porções por embalagem: {num(t.porcoesEmbalagem, 1)} · Porção: {g(t.porcao)} g ({t.medidaCaseira})
          </span>
        </div>
        <table className="tabela-nutri">
          <thead>
            <tr>
              <th />
              <th>100 g</th>
              <th>{g(t.porcao)} g</th>
              <th>%VD*</th>
            </tr>
          </thead>
          <tbody>
            {NUTRIENTES.map((n) => (
              <tr key={n.chave} className={n.nivel ? "sub" : ""}>
                <th scope="row">
                  {n.rotulo} ({n.unidade})
                </th>
                <td>{fmtNutriente(t.por100[n.chave], n.unidade)}</td>
                <td>{fmtNutriente(t.porPorcao[n.chave], n.unidade)}</td>
                <td>{n.vd ? num(Math.round(t.vd[n.chave] ?? 0), 0) : ""}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>*Percentual de valores diários fornecidos pela porção.</td>
            </tr>
          </tfoot>
        </table>

        <p className="alergenos">
          {t.alergenicos.length > 0 && (
            <>
              <strong>ALÉRGICOS: CONTÉM {t.alergenicos.join(", ").toUpperCase()}.</strong>{" "}
            </>
          )}
          <strong>{t.gluten ? "CONTÉM GLÚTEN." : "NÃO CONTÉM GLÚTEN."}</strong>{" "}
          {t.lactose && <strong>CONTÉM LACTOSE.</strong>}
        </p>
      </div>

      <p className="sutil" style={{ fontSize: "0.8rem" }}>
        Estimativa calculada pela receita (peso cru {g(t.pesoCru)} g → pronto {g(t.pesoFinal)} g). Antes de usar no rótulo,
        confira os arredondamentos e as regras da RDC 429/2020 e IN 75/2020.
      </p>
    </div>
  );
}
