/**
 * Tipos compartilhados pela funcionalidade de sincronização entre o aparelho e a API.
 *
 * Como funciona na prática:
 * - `SyncStatus` define os estados visuais usados por indicadores (ex.: `SyncStatusIndicator`).
 * - `SyncResult` padroniza a resposta das ações de sincronização (sucesso, mensagem, data e quantidade).
 * - `SyncState` representa o estado completo de sincronização acompanhado pela interface.
 */

/** Estados possíveis do processo ou de um item em sincronização. */
export type SyncStatus = 'synced' | 'pending' | 'syncing' | 'error'

/** Resultado retornado pelas operações de sincronização, baixa ou importação taxonômica. */
export interface SyncResult {
  /** Indica se a operação foi concluída sem falhas impeditivas. */
  success: boolean
  /** Mensagem descritiva (geralmente exibida em toasts de erro ou feedback). */
  message?: string
  /** Data/hora em formato ISO de quando a sincronização foi concluída. */
  syncedAt?: string
  /** Quantidade de itens processados durante a operação. */
  itemsProcessed?: number
}

/** Estado consolidado da sincronização usado para controlar indicadores e textos na UI. */
export interface SyncState {
  /** Verdadeiro enquanto há uma sincronização em andamento. */
  isSyncing: boolean
  /** Data/hora ISO da última sincronização concluída, ou `null` se nunca ocorreu. */
  lastSyncDate: string | null
  /** Estado visual atual da sincronização. */
  status: SyncStatus
  /** Mensagem do último erro ocorrido, ou `null` quando não há erro. */
  error: string | null
}
