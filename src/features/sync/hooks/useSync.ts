import { useCallback } from 'react'

import { useOffline } from '@/features/offline/OfflineContext'

import type { SyncResult } from '../types'

/**
 * Hook de fachada entre as telas de interface (como `SyncScreen`) e o `OfflineContext`.
 *
 * Como funciona na prática:
 * - Lê o estado global de sincronização (`sincronizando`, `meta`, `pendentes`, `progresso`) do `useOffline()`.
 * - Formata a data da última sincronização para exibição amigável em português (`dd/mm/aaaa às hh:mm`).
 * - Traduz o progresso numérico de envio em texto corrido (`Enviando 3 de 12…`).
 * - Expõe `syncAll()` para disparar a sincronização completa com referência estável.
 */

/**
 * Converte uma data ISO armazenada no aparelho para texto legível em português.
 * Retorna `'Nunca'` quando não há data salva ou quando a string é inválida.
 */
export function formatarUltimaSincronizacao(isoString: string | null | undefined): string {
  if (!isoString) return 'Nunca'

  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Nunca'

  const dateStr = date.toLocaleDateString('pt-BR')
  const timeStr = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${dateStr} às ${timeStr}`
}

/** Botões de sincronizar: envia o que está no aparelho e baixa o que mudou na API */
export function useSync() {
  const { sincronizar, sincronizando, meta, pendentes, progresso } = useOffline()

  // Memoiza a chamada sem filtros para evitar recriar a função a cada renderização
  const syncAll = useCallback(
    (): Promise<SyncResult> => sincronizar(),
    [sincronizar],
  )

  // Recupera a data/hora ISO da última sincronização completa bem-sucedida
  const lastSyncDate = meta?.ultima_sincronizacao ?? null

  return {
    isSyncing: sincronizando,
    lastSyncDate,
    lastSyncFormatted: formatarUltimaSincronizacao(lastSyncDate),
    pendentes,
    // "Enviando 3 de 12…" enquanto sobe; null fora da sincronização
    // `feitos + 1` mostra o item atualmente em andamento (limitado ao total)
    progressoTexto: progresso && progresso.total > 0 ? `Enviando ${Math.min(progresso.feitos + 1, progresso.total)} de ${progresso.total}…` : null,
    syncAll,
  }
}
