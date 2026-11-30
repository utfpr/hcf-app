import type { SyncStatus } from '@/features/sync/types'

/**
 * Definições de tipos TypeScript do domínio de eventos e evidências do aplicativo.
 *
 * Papel no app:
 * - Espelha as entidades `Evento` e `Evidencia` da API `hcf-api` (`/v1/eventos`).
 * - Modela a diferença entre um evento de diário/lembrete (`DIARIO`, evento genérico)
 *   e uma coleta botânica completa (`COLETA`, evento acompanhado da ficha de coleta).
 * - Define também os payloads de envio para a API e os campos extras usados localmente
 *   pela camada offline/sincronização (`local_id`, `client_uuid`, `syncStatus`).
 */

export type { SyncStatus }

/** Tipo de evento suportado pela expedição: diário/lembrete (`DIARIO`) ou coleta (`COLETA`). */
export type EventoTipo = 'DIARIO' | 'COLETA'

/**
 * Campos botânicos e ambientais compartilhados entre a ficha de coleta e o lembrete/diário.
 * Campos não preenchidos são enviados/recebidos como `null`.
 */
export interface FichaComum {
  /** Família botânica da espécie observada (ex.: Myrtaceae). */
  familia: string | null
  /** Nome popular conhecido na região (ex.: Palmito-juçara). */
  nome_popular: string | null
  /** Nome científico da espécie (ex.: Euterpe edulis). */
  nome_cientifico: string | null
  /** Município onde o registro foi feito. */
  municipio: string | null
  /** Estado (nome ou sigla) onde o registro foi feito. */
  estado: string | null
  /** Descrição ou ponto de referência do local de coleta. */
  referencia_local: string | null
  /** Fitofisionomia / tipo de vegetação predominante. */
  tipo_vegetacao: string | null
  /** Características do solo no local. */
  solo: string | null
  /** Características do relevo no local. */
  relevo: string | null
  /** Substrato em que a planta se encontra (ex.: Terrícola, Rupícola). */
  substrato: string | null
  /** Aspecto do tronco e da casca. */
  tronco_com_casca: string | null
  /** Relações ecológicas / associações (ex.: Epífita, Parasita). */
  associacoes: string | null
  /** Descrição ou características das folhas. */
  folhas: string | null
  /** Hábito de crescimento da planta (ex.: Árvore, Arbusto, Erva). */
  habito: string | null
  /** Descrição ou características dos frutos. */
  frutos: string | null
  /** Observações sobre as flores. */
  flores: string | null
  /** Condição de luminosidade no ambiente (ex.: Heliófita, Ciófita). */
  luminosidade: string | null
}

/**
 * Ficha completa de um evento de coleta (`COLETA`).
 * Estende `FichaComum` adicionando altura, exsudado (bloco Hábito da ficha)
 * e as cores específicas das partes da flor (`flores_cor_calice` e `flores_cor_corola`).
 * O campo herdado `flores` guarda as observações gerais sobre as flores.
 */
export interface FichaColeta extends FichaComum {
  /** Altura estimada da planta (ex.: "8 m"). */
  altura: string | null
  /** Presença e cor de exsudado/látex (ex.: "Látex branco"). */
  exsudado: string | null
  /** Cor do cálice da flor. */
  flores_cor_calice: string | null
  /** Cor da corola da flor. */
  flores_cor_corola: string | null
}

/**
 * Entidade `Evento` retornada pela API ou armazenada no cache offline do aparelho.
 */
export interface Evento {
  /** Identificador único do evento (positivo quando vem da API; negativo quando criado só offline). */
  id: number
  /** ID da expedição à qual o evento pertence. */
  expedicao_id: number
  /** Natureza do evento (`DIARIO` ou `COLETA`). */
  tipo: EventoTipo
  /** Data e hora da captura em formato ISO 8601. */
  data_captura: string
  /** Latitude obtida pelo GPS no momento do registro, ou `null`. */
  latitude: number | null
  /** Longitude obtida pelo GPS no momento do registro, ou `null`. */
  longitude: number | null
  /** Altitude obtida pelo GPS, ou `null`. */
  altitude: number | null
  /** Texto livre de observações do coletor. */
  observacoes: string | null
  /** Ficha de coleta associada ao evento (ou `null` quando não houver/em diário). */
  coleta: FichaColeta | null
  /** Data de criação no servidor (ISO 8601). */
  created_at: string
  /** Data da última atualização no servidor (ISO 8601). */
  updated_at: string
  /** ID do usuário que criou o evento. */
  created_by: number | null
  /** ID do usuário que atualizou o evento por último. */
  updated_by: number | null
  // Mesma coleta física registrada por várias pessoas: a API junta tudo num evento só
  /** Número da coleta em campo; registros com mesmo número na expedição são mesclados pela API. */
  numero_coleta?: string | null
  // Chave de idempotência gerada no app; null no que foi criado pelo web
  /** UUID gerado no aplicativo para evitar duplicidade ao reenviar em caso de falha de rede. */
  client_uuid?: string | null
  /** Status atual de sincronização offline do registro (usado pela UI). */
  syncStatus?: import('@/features/sync/types').SyncStatus
  // Só nos registros que ainda estão no aparelho (id negativo, sem id da API)
  /** Identificador temporário local atribuído enquanto o evento ainda não subiu para a API. */
  local_id?: string
}

/**
 * Dados enviados ao servidor para criar um novo evento (`POST /v1/expedicoes/:id/eventos`).
 */
export interface CriarEventoPayload {
  /** Tipo do evento sendo criado (`DIARIO` ou `COLETA`). */
  tipo: EventoTipo
  /** Data e hora da captura em formato ISO 8601. */
  data_captura: string
  /** Latitude capturada (opcional). */
  latitude?: number | null
  /** Longitude capturada (opcional). */
  longitude?: number | null
  /** Altitude capturada (opcional). */
  altitude?: number | null
  /** Observações gerais em texto livre (opcional). */
  observacoes?: string | null
  // Obrigatória em COLETA e proibida em DIARIO. Campos omitidos viram null na API.
  /** Dados da ficha de coleta; obrigatória em `COLETA` e proibida em `DIARIO`. */
  coleta?: Partial<FichaColeta>
  // Só em COLETA. Mesmo número na mesma expedição = mesma coleta (a API junta)
  /** Número da coleta compartilhado entre coletores (apenas para `COLETA`). */
  numero_coleta?: string | null
  /** Chave de idempotência gerada pelo app para evitar criação duplicada. */
  client_uuid?: string
}

/**
 * Mídia (foto, áudio, vídeo ou arquivo) vinculada a um evento.
 */
export interface Evidencia {
  /** Identificador único da evidência (positivo na API, negativo enquanto pendente offline). */
  id: number
  /** ID do evento pai ao qual a evidência pertence. */
  evento_id: number
  /** Nome amigável ou nome do arquivo exibido na interface. */
  nome: string
  /** Caminho/nome interno do arquivo salvo no servidor. */
  arquivo: string
  /** Tipo MIME do arquivo (ex.: `image/jpeg`, `audio/mp4`, `video/mp4`). */
  mime_type: string
  /** Tamanho do arquivo em bytes. */
  tamanho: number
  /** Data e hora da captura da mídia (ISO 8601). */
  data_captura: string
  /** Data de criação no servidor (ISO 8601). */
  created_at: string
  /** Data da última atualização no servidor (ISO 8601). */
  updated_at: string
  /** ID do usuário que enviou a evidência. */
  created_by: number | null
  /** ID do usuário que atualizou a evidência. */
  updated_by: number | null
  /** Chave de idempotência gerada pelo aplicativo. */
  client_uuid?: string | null
  // Na API, caminho relativo (/uploads/...); no aparelho, file://
  /** Endereço para exibir/reproduzir a mídia (relativo na API ou `file://` no aparelho). */
  url: string
  /** Status de sincronização offline desta evidência. */
  syncStatus?: import('@/features/sync/types').SyncStatus
}

// Arquivo local no formato que o FormData do React Native aceita.
/**
 * Metadados de um arquivo local no formato exigido pelo `FormData` do React Native para upload multipart.
 */
export interface ArquivoLocal {
  /** Caminho local do arquivo no dispositivo (ex.: `file:///...`). */
  uri: string
  /** Nome do arquivo enviado no campo multipart (ex.: `foto_123.jpg`). */
  name: string
  /** Tipo MIME do arquivo (ex.: `image/jpeg`). */
  type: string
}

/**
 * Dados necessários para preparar e enviar uma nova evidência ao servidor ou fila offline.
 */
export interface CriarEvidenciaPayload {
  /** Referência ao arquivo local no aparelho. */
  arquivo: ArquivoLocal
  /** Nome descritivo da evidência. */
  nome: string
  /** Data e hora da captura em formato ISO 8601. */
  data_captura: string
  /** Chave de idempotência para evitar uploads duplicados em retentativas. */
  client_uuid?: string
}

// Evento já acompanhado das evidências dele, pronto para exibir na tela
/**
 * Visão consolidada de um evento com todas as suas evidências carregadas (da API e/ou pendentes offline),
 * pronta para renderização nos cards da tela de detalhes da expedição.
 */
export interface RegistroExpedicao extends Evento {
  /** Lista de evidências pertencentes a este evento. */
  evidencias: Evidencia[]
}
