export type Unidade = "g" | "ml" | "un";

export interface Produto {
  id: string;
  nome: string;
  ativo: boolean;
}

export interface Sabor {
  id: string;
  produto_id: string;
  nome: string;
  preco_venda: number;
  validade_dias: number;
  rendimento: number;
  media_manual: number | null;
  ativo: boolean;
  descricao: string | null;
  foto_url: string | null;
  no_catalogo: boolean;
}

export interface Ingrediente {
  id: string;
  nome: string;
  unidade: Unidade;
  custo_por_unidade: number;
  atualizado_em: string;
}

export interface ReceitaItem {
  sabor_id: string;
  ingrediente_id: string;
  quantidade: number;
}

export interface Lote {
  id: string;
  sabor_id: string;
  qtd_produzida: number;
  receitas_feitas: number;
  data_producao: string;
  data_validade: string;
  custo_unitario: number;
}

export interface CustoSabor {
  sabor_id: string;
  custo_receita: number;
  custo_unitario: number;
}

export interface SugestaoProducao {
  sabor_id: string;
  produto: string;
  sabor: string;
  rendimento: number;
  media_diaria: number;
  fonte_media: "historico" | "manual" | "produto" | "sem_dados";
  estoque_util: number;
  necessidade: number;
  receitas: number;
}
