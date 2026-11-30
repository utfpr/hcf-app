import { useOffline } from '@/features/offline/OfflineContext'
import { useMutation } from '@/hooks/query/useMutation'

import type { CriarEventoPayload, CriarEvidenciaPayload } from '../types'

import { useOffline } from '@/features/offline/OfflineContext'
import { useMutation } from '@/hooks/query/useMutation'

import type { CriarEventoPayload, CriarEvidenciaPayload } from '../types'

/**
 * Hook de mutação para registrar um novo evento (coleta ou diário/lembrete) e suas evidências.
 *
 * Papel no app:
 * - Chamado pelos formulários de criação de coleta e lembrete ao clicar em salvar.
 * - Grava tudo localmente na fila offline (`store.adicionarEvento`), garantindo funcionamento
 *   em campo sem sinal; o envio efetivo para a API ocorre no fluxo de sincronização.
 * - Ao concluir, invalida a cache `['eventos', expedicaoId]` para refletir o novo card imediatamente.
 */

// Salva no aparelho; a coleta/diário só sobe para a API no "Sincronizar"
export function useRegistrarEvento(expedicaoId: number | undefined) {
  const { store } = useOffline()

  return useMutation(
    (payload: CriarEventoPayload, evidencias: CriarEvidenciaPayload[]) =>
      store.adicionarEvento(expedicaoId as number, payload, evidencias),
    // Sem `expedicaoId`, passa `null` como chave de invalidação para não disparar revalidação indevida
    expedicaoId ? ['eventos', expedicaoId] : null,
  )
}
