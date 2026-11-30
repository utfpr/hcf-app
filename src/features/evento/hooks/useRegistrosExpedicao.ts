import { useCallback, useMemo } from 'react'

import { useContainer } from '@/contexts/Container/useContainer'
import { mesclarRegistros } from '@/features/offline/mesclagem'
import { useOffline } from '@/features/offline/OfflineContext'
import { useQuery } from '@/hooks/query/useQuery'
import { temInternet } from '@/libraries/network/conexao'

import { EventoService } from '../EventoService'

import { useCallback, useMemo } from 'react'

import { useContainer } from '@/contexts/Container/useContainer'
import { mesclarRegistros } from '@/features/offline/mesclagem'
import { useOffline } from '@/features/offline/OfflineContext'
import { useQuery } from '@/hooks/query/useQuery'
import { temInternet } from '@/libraries/network/conexao'

import { EventoService } from '../EventoService'

/**
 * Hook de consulta (`useQuery`) que fornece a lista unificada de registros (eventos + evidências)
 * de uma expedição para a tela de detalhes.
 *
 * Papel no app:
 * - Lê primeiro o cache local armazenado no aparelho (`store.lerRegistros`).
 * - Se ainda não houver cache local para a expedição e o dispositivo tiver internet,
 *   busca os registros na API via `EventoService.listarRegistros` e salva no cache local.
 * - Mescla os dados cacheados com as pendências locais ainda não sincronizadas (`mesclarRegistros`),
 *   garantindo que coletas/diários e mídias criadas offline apareçam imediatamente na lista.
 */

// Registros salvos no aparelho (baixados da API + criados offline). Se a
// expedição nunca foi baixada e há conexão, busca na API e guarda.
export function useRegistrosExpedicao(expedicaoId: number | undefined) {
  const { httpClient } = useContainer()
  const { store } = useOffline()
  // Instancia o serviço apenas quando `httpClient` mudar para manter a referência do fetcher estável
  const service = useMemo(() => new EventoService(httpClient), [httpClient])

  const fetcher = useCallback(async () => {
    const id = expedicaoId as number
    let cache = await store.lerRegistros(id)
    // Primeiro acesso à expedição sem cache local: baixa da API se houver conectividade
    if (!cache && (await temInternet())) {
      cache = await service.listarRegistros(id)
      await store.gravarRegistros(id, cache)
    }
    // Combina o cache da API com eventos/mídias pendentes na fila offline desta expedição
    return mesclarRegistros(cache ?? [], await store.pendencias(), id)
  }, [expedicaoId, service, store])

  // Chave `null` desativa a execução do `useQuery` enquanto `expedicaoId` não estiver definido
  return useQuery(fetcher, expedicaoId ? ['eventos', expedicaoId] : null)
}
