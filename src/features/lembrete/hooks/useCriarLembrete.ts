import type { CriarEvidenciaPayload } from '@/features/evento/types'
import { useOffline } from '@/features/offline/OfflineContext'
import { useMutation } from '@/hooks/query/useMutation'

import type { CriarLembretePayload } from '../types'

/**
 * Hook de mutação para criar um novo lembrete com funcionamento offline-first.
 *
 * Como funciona na prática:
 * - Grava o lembrete e suas evidências (fotos) diretamente no armazenamento local
 *   (`store.adicionarLembrete`); o envio para a API acontece depois, no fluxo de
 *   sincronização ("Sincronizar").
 * - Invalida automaticamente as queries com prefixo `['lembretes']` (como
 *   `useLembretes` e `useLembretesInfinite`) para atualizar as telas imediatamente.
 */
export function useCriarLembrete() {
  const { store } = useOffline()

  // Salva no aparelho; o lembrete e a mídia só sobem no "Sincronizar"
  return useMutation(
    (payload: CriarLembretePayload, evidencias: CriarEvidenciaPayload[]) =>
      store.adicionarLembrete(payload, evidencias),
    // Prefixo de chave usado pelo SWR/useQuery para revalidar todas as listas de lembretes
    ['lembretes'],
  )
}
