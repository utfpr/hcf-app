import type { FichaComum } from '@/features/evento/types'
import type { Paginacao } from '@/features/expedition/types'

/**
 * Contratos de dados (interfaces e tipos) do módulo de Lembretes.
 *
 * Como funciona na prática:
 * - Espelha a entidade Lembrete do `hcf-api` (`/v1/lembretes`): a mesma ficha da
 *   coleta (`FichaComum`), mais a data e o local para voltar a coletar numa expedição futura.
 * - Define também os tipos de evidências (fotos), payloads de criação, filtros,
 *   ordenação e paginação consumidos por serviços, hooks e telas do módulo.
 */

/**
 * Representa um lembrete de coleta futura, seja ele vindo da API ou criado
 * localmente no aparelho aguardando sincronização.
 */
export interface Lembrete extends FichaComum {
  /** Identificador numérico do lembrete (negativo ou temporário enquanto não sincronizado, positivo na API). */
  id: number
  /** Data planejada para retorno à coleta, no formato `YYYY-MM-DD`. */
  data_coleta: string // YYYY-MM-DD
  /** Descrição textual do local onde a coleta deve ser realizada. */
  local_coleta: string
  /** Observações adicionais sobre o lembrete (opcional). */
  descricao?: string | null
  /** Latitude do ponto geográfico da coleta (opcional). */
  latitude?: number | null
  /** Longitude do ponto geográfico da coleta (opcional). */
  longitude?: number | null
  /** Expedição de onde o lembrete foi criado; `null` quando não veio de uma. */
  expedicao_id?: number | null
  /**
   * Fotos anexadas; a listagem da API já devolve junto de cada lembrete.
   * As ainda não enviadas aparecem com a `uri` do arquivo no aparelho.
   */
  evidencias?: FotoLembrete[]
  /** Data/hora ISO de criação do registro. */
  created_at: string
  /** Data/hora ISO da última atualização do registro. */
  updated_at: string
  /** ID do usuário que criou o registro (`null` se não informado). */
  created_by: number | null
  /** ID do usuário que atualizou o registro por último (`null` se não informado). */
  updated_by: number | null
  /** UUID gerado no cliente para evitar duplicidade ao sincronizar com o servidor. */
  client_uuid?: string | null
  /** Estado atual de sincronização offline do item (ex.: pendente ou sincronizado). */
  syncStatus?: import('@/features/sync/types').SyncStatus
}

/** Versão resumida da evidência exibida nos cards e listagens de lembretes. */
export type FotoLembrete = Pick<LembreteEvidencia, 'id' | 'nome' | 'url'>

/**
 * Foto do lembrete (`/v1/lembretes/:id/evidencias`); só aceita imagem.
 */
export interface LembreteEvidencia {
  /** Identificador único da evidência no servidor. */
  id: number
  /** ID do lembrete ao qual a foto pertence. */
  lembrete_id: number
  /** Nome do arquivo de imagem. */
  nome: string
  /** Caminho/chave do arquivo armazenado. */
  arquivo: string
  /** Tipo MIME da imagem (ex.: `image/jpeg`). */
  mime_type: string
  /** Tamanho do arquivo em bytes. */
  tamanho: number
  /** Data/hora em que a foto foi capturada. */
  data_captura: string
  /** Data/hora ISO de criação do registro da evidência. */
  created_at: string
  /** Data/hora ISO da última atualização. */
  updated_at: string
  /** ID do usuário criador. */
  created_by: number | null
  /** ID do usuário que atualizou por último. */
  updated_by: number | null
  /** UUID gerado no cliente para rastreio durante o envio offline. */
  client_uuid?: string | null
  /** URL pública/relativa ou URI local para exibição da foto no app. */
  url: string
}

/**
 * Dados enviados para criar um novo lembrete (na fila offline ou diretamente na API).
 * Herda opcionalmente os campos taxonômicos/botânicos de `FichaComum`.
 */
export interface CriarLembretePayload extends Partial<FichaComum> {
  /** Data planejada para a coleta no formato `YYYY-MM-DD`. */
  data_coleta: string // YYYY-MM-DD
  /** Nome ou descrição do local da coleta. */
  local_coleta: string
  /** Anotações extras sobre o que coletar ou observar. */
  descricao?: string | null
  /** Latitude capturada no momento do registro. */
  latitude?: number | null
  /** Longitude capturada no momento do registro. */
  longitude?: number | null
  /** ID da expedição associada, quando criado dentro de uma expedição. */
  expedicao_id?: number
  /** Identificador único gerado no aparelho para idempotência no backend. */
  client_uuid?: string
}

/** Critérios de ordenação aceitos tanto pela API quanto pelo filtro local. */
export type OrdemLembrete =
  | 'id:asc'
  | 'id:desc'
  | 'data_coleta:asc'
  | 'data_coleta:desc'

/**
 * Parâmetros de consulta para filtrar, ordenar e paginar lembretes.
 * Estende `Record` para ser passado diretamente como query params no `HttpClient`.
 */
export interface FiltrosLembrete
  extends Record<string, string | number | undefined> {
  /** Filtra apenas lembretes vinculados a uma expedição específica. */
  expedicao_id?: number
  /** Data mínima de coleta (inclusive), no formato `YYYY-MM-DD`. */
  data_coleta_de?: string
  /** Data máxima de coleta (inclusive), no formato `YYYY-MM-DD`. */
  data_coleta_ate?: string
  /** Campo e direção da ordenação (padrão geralmente `data_coleta:asc`). */
  order?: OrdemLembrete
  /** Quantidade máxima de itens por página. */
  limite?: number
  /** Número da página solicitada (começando em 1). */
  pagina?: number
}

/** Resposta paginada padrão contendo uma fatia de `Lembrete` e metadados de total. */
export type PaginacaoLembretes = Paginacao<Lembrete>
