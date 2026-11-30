/**
 * Tipos e contratos de dados do domínio de Expedição.
 *
 * Como funciona na prática:
 * - Espelha as estruturas enviadas e recebidas pela API `/v1/expedicoes` e também
 *   o formato guardado localmente pelo sistema offline (`store`).
 * - É importado pelo `ExpedicaoService`, pelos hooks (`useExpedition`, `useExpeditions`),
 *   pelas regras de permissão e pelas telas de listagem e detalhe.
 */

/** Integrante vinculado à equipe de uma expedição. */
export interface ParticipanteExpedicao {
  /** Identificador único do usuário participante. */
  id: number
  /** Nome de exibição do participante na equipe. */
  nome: string
}

/** Dados básicos comuns a toda expedição no sistema. */
export interface Expedicao {
  /** Identificador único da expedição. */
  id: number
  /** Título ou descrição resumida da expedição (pode ser nulo se não informado). */
  descricao: string | null
  /** Data de início no formato ISO (ex.: `"2026-02-15"`). */
  data_inicio: string
  /** Data de término no formato ISO (ex.: `"2026-02-20"`). */
  data_fim: string
  /** Identificador da cidade principal da expedição. */
  cidade_id: number
  /** Carimbo de data/hora de criação do registro na API. */
  created_at: string
  /** Carimbo de data/hora da última atualização na API. */
  updated_at: string
  /** ID do usuário que criou a expedição (ou `null`). */
  created_by: number | null
  /** ID do usuário que atualizou a expedição por último (ou `null`). */
  updated_by: number | null
}

/** Item resumido de expedição retornado nas listagens e exibido nos cards. */
export interface ExpedicaoListItem extends Expedicao {
  /** Nome da cidade principal (pode vir nulo). */
  cidade_nome: string | null
  /** Sigla do estado da cidade principal (pode vir nula). */
  estado_sigla: string | null
  /** Lista de participantes que compõem a equipe. */
  participantes: ParticipanteExpedicao[]
  /** Lista com os IDs das rotas (cidades) vinculadas à expedição. */
  rotas: number[]
}

// GET /v1/expedicoes/:id devolve a equipe e as rotas, mas não o nome da cidade
/**
 * Detalhe completo de uma expedição retornado por `GET /v1/expedicoes/:id`.
 * Traz a equipe completa e os objetos detalhados de rota com locais de coleta.
 */
export interface ExpedicaoDetalhe extends Expedicao {
  /** Equipe participante da expedição. */
  participantes: ParticipanteExpedicao[]
  /** Rotas detalhadas (cidades em ordem e seus pontos de coleta). */
  rotas: RotaExpedicao[]
}

/** Ponto específico de coleta botânica dentro de uma cidade da rota. */
export interface LocalColeta {
  /** Identificador único do local de coleta. */
  id: number
  /** Nome ou descrição do ponto de coleta (ex.: trilha, reserva). */
  descricao: string | null
}

/** Cidade incluída no roteiro da expedição, com sua ordem e locais de coleta. */
export interface RotaExpedicao {
  /** Identificador da cidade desta etapa da rota. */
  cidade_id: number
  /** Posição sequencial da cidade no roteiro da expedição. */
  ordem: number
  /** Nome da cidade da rota. */
  nome_cidade: string
  // id do estado
  /** Identificador do estado (pode vir como texto ou número, ou nulo). */
  estado: string | number | null
  // Ausentes num detalhe salvo no aparelho antes da API devolvê-los
  /** Nome completo do estado (opcional em caches antigos salvos no aparelho). */
  estado_nome?: string | null
  /** Sigla da UF do estado (opcional em caches antigos salvos no aparelho). */
  estado_sigla?: string | null
  /** Pontos de coleta cadastrados nesta cidade. */
  locais_coleta: LocalColeta[]
}

/** Envelope padrão de respostas paginadas devolvidas pelo backend. */
export interface Paginacao<T> {
  /** Lista de itens da página atual. */
  itens: T[]
  /** Quantidade total de registros disponíveis no servidor para os filtros aplicados. */
  total: number
  /** Quantidade máxima de itens retornados por página. */
  limite: number
  /** Número da página atual (começando em 1). */
  pagina: number
}

/** Opções de ordenação aceitas pelo endpoint de listagem de expedições. */
export type OrdemExpedicao =
  | 'id:asc'
  | 'id:desc'
  | 'data_inicio:asc'
  | 'data_inicio:desc'
  | 'data_fim:asc'
  | 'data_fim:desc'

/** Parâmetros opcionais enviados como query string ao listar expedições na API. */
export interface FiltrosExpedicao extends Record<string, string | number | boolean | undefined> {
  /** Filtra expedições por cidade. */
  cidade_id?: number
  /** Filtra expedições vinculadas a um usuário específico. */
  usuario_id?: number
  /** Filtra expedições com início a partir desta data (ISO). */
  data_inicio_de?: string
  /** Filtra expedições com término até esta data (ISO). */
  data_fim_ate?: string
  /** Critério e direção de ordenação dos resultados. */
  order?: OrdemExpedicao
  /** Quantidade máxima de itens por página. */
  limite?: number
  /** Número da página desejada. */
  pagina?: number
}

/** Corpo da requisição (`POST /v1/expedicoes`) para criar uma nova expedição. */
export interface CriarExpedicaoPayload {
  /** Descrição ou título da expedição. */
  descricao: string | null
  /** Data de início prevista (ISO). */
  data_inicio: string
  /** Data de término prevista (ISO). */
  data_fim: string
  /** ID da cidade sede/principal. */
  cidade_id: number
  /** ID do usuário criador. */
  created_by: number | null
  /** IDs dos usuários que farão parte da equipe. */
  participantes: number[]
  /** IDs das cidades que compõem a rota. */
  rotas: number[]
}

/** Corpo da requisição (`PUT /v1/expedicoes/:id`) para atualizar uma expedição existente. */
export interface AtualizarExpedicaoPayload {
  /** Descrição ou título atualizado da expedição. */
  descricao: string | null
  /** Data de início atualizada (ISO). */
  data_inicio: string
  /** Data de término atualizada (ISO). */
  data_fim: string
  /** ID da cidade principal atualizada. */
  cidade_id: number
  /** ID do usuário responsável pela atualização. */
  updated_by: number
}
