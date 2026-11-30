import { useOffline } from '@/features/offline/OfflineContext'
import { useMutation } from '@/hooks/query/useMutation'

import type { CriarEvidenciaPayload, RegistroExpedicao } from '../types'

import { useOffline } from '@/features/offline/OfflineContext'
import { useMutation } from '@/hooks/query/useMutation'

import type { CriarEvidenciaPayload, RegistroExpedicao } from '../types'

/**
 * Hook de mutação para anexar novas evidências a um registro existente da expedição.
 *
 * Papel no app:
 * - Usado pelo modal de "Adicionar evidência" nos cards de eventos já salvos.
 * - Salva as mídias no armazenamento offline (`store.adicionarMidias`), permitindo que
 *   funcionem sem internet e sejam enviadas na próxima sincronização.
 * - Invalida automaticamente a query `['eventos', expedicaoId]` para atualizar a lista na tela.
 */

// Salva no aparelho, ligada ao registro: pelo id da API se ele já subiu,
// ou pelo id local se ele também ainda está só no aparelho
export function useAdicionarEvidencias(expedicaoId: number | undefined) {
  const { store } = useOffline()

  return useMutation(
    (registro: RegistroExpedicao, evidencias: CriarEvidenciaPayload[]) =>
      store.adicionarMidias(
        // Eventos criados offline recebem um `id` negativo e um `local_id` string;
        // eventos já sincronizados usam o `id` positivo da API.
        registro.local_id && registro.id < 0
          ? { tipo: 'evento', expedicao_id: registro.expedicao_id, evento_local_id: registro.local_id }
          : { tipo: 'evento', expedicao_id: registro.expedicao_id, evento_id: registro.id },
        evidencias,
      ),
    expedicaoId ? ['eventos', expedicaoId] : null,
  )
}
