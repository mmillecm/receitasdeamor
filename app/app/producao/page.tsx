"use client";

import { useState } from "react";
import { useDados } from "@/lib/useDados";
import { Tabs } from "../ui";
import Registrar from "./Registrar";
import Sabores from "./Sabores";
import Produtos from "./Produtos";
import Ingredientes from "./Ingredientes";
import Receitas from "./Receitas";
import { carregarCadastro, TABELAS_CADASTRO } from "./dados";

type Secao = "registrar" | "ingredientes" | "receitas" | "produtos" | "sabores";

// "Registrar lote" é o foco (uso diário). Os cadastros seguem a ordem de preenchimento:
// cada um usa o anterior.
const SECOES: { id: Secao; rotulo: string; destaque?: boolean }[] = [
  { id: "registrar", rotulo: "Registrar lote", destaque: true },
  { id: "ingredientes", rotulo: "Ingredientes" },
  { id: "receitas", rotulo: "Receitas" },
  { id: "produtos", rotulo: "Produtos" },
  { id: "sabores", rotulo: "Sabores" },
];

export default function ProducaoPage() {
  const cad = useDados(carregarCadastro, TABELAS_CADASTRO);
  const [escolhida, setEscolhida] = useState<Secao | null>(null);

  // Enquanto faltar cadastro, abre no primeiro passo pendente; depois, sempre em "Registrar lote".
  const d = cad.dados;
  const inicial: Secao = !d
    ? "registrar"
    : d.ingredientes.length === 0
      ? "ingredientes"
      : !d.receitas.some((r) => r.ativo)
        ? "receitas"
        : !d.produtos.some((p) => p.ativo)
          ? "produtos"
          : !d.sabores.some((s) => s.ativo)
            ? "sabores"
            : "registrar";
  // Fixa a aba inicial assim que os dados chegam, para não pular de aba sozinha
  // quando a pessoa cadastra o primeiro item.
  if (escolhida === null && d) setEscolhida(inicial);
  const secao = escolhida ?? inicial;

  if (!d && cad.carregando) return <h1>Produção</h1>;

  return (
    <>
      <h1>Produção</h1>
      <Tabs opcoes={SECOES} valor={secao} aoMudar={setEscolhida} />
      {secao === "registrar" && <Registrar />}
      {secao === "ingredientes" && <Ingredientes />}
      {secao === "receitas" && <Receitas />}
      {secao === "produtos" && <Produtos />}
      {secao === "sabores" && <Sabores />}
    </>
  );
}
