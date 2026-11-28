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
  // Tabela nutricional
  peso_final_g: number | null;
  porcao_g: number | null;
  medida_caseira: string | null;
  porcoes_embalagem: number | null;
}

export interface Ingrediente {
  id: string;
  nome: string;
  unidade: Unidade;
  custo_por_unidade: number;
  atualizado_em: string;
  // Nutrientes por 100 g (ou 100 ml)
  kcal: number | null;
  carboidratos_g: number | null;
  acucares_totais_g: number | null;
  acucares_adicionados_g: number | null;
  proteinas_g: number | null;
  gorduras_totais_g: number | null;
  gorduras_saturadas_g: number | null;
  gorduras_trans_g: number | null;
  fibras_g: number | null;
  sodio_mg: number | null;
  peso_unidade_g: number | null;
  densidade_g_ml: number | null;
  nao_alimento: boolean;
  contem_gluten: boolean;
  contem_lactose: boolean;
  alergenicos: string | null;
  fonte_nutricional: string | null;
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
