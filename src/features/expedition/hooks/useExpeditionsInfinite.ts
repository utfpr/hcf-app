import { useCallback, useEffect, useMemo, useState } from 'react'

import { getStatus, toApiDate } from '@/features/home/mapExpeditions'
import type { ExpeditionStatus } from '@/features/home/types'
import { statusDaExpedicao } from '@/features/offline/mesclagem'
import { useOffline } from '@/features/offline/OfflineContext'
import type { SyncStatus } from '@/features/sync/types'
import { useQuery } from '@/hooks/query/useQuery'
import { contemTermo } from '@/libraries/text/normalizar'

/**
 * Hook de listagem contínua ("scroll infinito") das expedições para a `ExpeditionListScreen`.
 *
 * Como funciona na prática:
 * - Lê a lista de expedições e a fila de pendências salvas no armazenamento offline (`useOffline`).
 * - Aplica ordenação (mais recentes primeiro), filtro por status e busca textual em memória.
 * - Controla quantos itens ficam visíveis na `FlatList` usando um corte crescente de `LIMITE` em `LIMITE`.
 */

/** Quantidade de expedições exibidas a cada "página" do scroll infinito */
const LIMITE = 10

/** Filtros aplicados na lista de expedições */
export interface FiltroExpedicoes {
  // Trecho do nome ou da cidade
  busca?: string
  /** Status desejado da expedição (ou `null` para não filtrar por status). */
  status?: ExpeditionStatus | null
}

/**
 * Lista de expedições com busca, filtro por status e scroll infinito.
 *
 * Lê todas as expedições salvas no aparelho (armazenamento offline), mais
 * recentes primeiro. A lista já está toda em memória: o "scroll infinito" só
 * vai mostrando de LIMITE em LIMITE.
 *
 * @param filtro busca (trecho do nome ou da cidade) e status desejado
 * @returns itens visíveis, total filtrado, estados de loading/erro e as funções
 *          loadMore (mostra mais), refresh (baixa do servidor e relê) e
 *          syncStatusDe (situação de sincronização de uma expedição)
 */
export function useExpeditionsInfinite(filtro: FiltroExpedicoes = {}) {
  const { store, baixar } = useOffline()
  // Quantidade atual de cards revelados na tela; cresce em múltiplos de LIMITE
  const [visiveis, setVisiveis] = useState(LIMITE)
  const { busca = '', status = null } = filtro

  // Carrega em paralelo o cache de expedições e as alterações locais pendentes de sincronização
  const fetcher = useCallback(async () => {
    const [cache, pendencias] = await Promise.all([store.lerExpedicoes(), store.pendencias()])
    return {
      // Ordena por ID decrescente para exibir as expedições mais novas no topo
      itens: [...cache.itens].sort((a, b) => b.id - a.id),
      pendencias,
    }
  }, [store])

  // Chave inclui `store.usuarioId` para isolar a consulta por usuário logado
  const query = useQuery(fetcher, ['expeditions-infinite', store.usuarioId])

  // Data atual no formato da API para calcular o status de cada expedição
  const today = toApiDate(new Date())
  // Filtra a lista completa em memória sempre que os dados, a busca ou o status mudam
  const todas = useMemo(() => (query.data?.itens ?? []).filter(item => {
    if (status && getStatus(item, today) !== status) return false
    if (busca.trim() && !contemTermo(item.descricao, busca) && !contemTermo(item.cidade_nome, busca)) return false
    return true
  }), [query.data, status, busca, today])

  // Filtro novo: volta para o começo da lista
  useEffect(() => {
    setVisiveis(LIMITE)
  }, [busca, status])

  // Recorta apenas a fatia visível no momento para evitar renderizar todos os cards de uma vez
  const itens = useMemo(() => todas.slice(0, visiveis), [todas, visiveis])
  const hasMore = visiveis < todas.length

  /** Mostra mais LIMITE itens, se ainda houver itens escondidos */
  const loadMore = useCallback(() => {
    if (hasMore) setVisiveis(atual => atual + LIMITE)
  }, [hasMore])

  /** Diz se a expedição tem alterações locais ainda não enviadas ao servidor */
  const syncStatusDe = useCallback(
    (expedicaoId: number): SyncStatus => (
      query.data ? statusDaExpedicao(query.data.pendencias, expedicaoId) : 'synced'
    ),
    [query.data],
  )

  const { refresh: reler } = query
  /** Baixa os dados mais recentes do servidor, volta ao início da lista e relê o cache */
  const refresh = useCallback(async () => {
    await baixar()
    setVisiveis(LIMITE)
    return reler()
  }, [baixar, reler])

  return {
    itens,
    total: todas.length,
    error: query.error,
    loading: query.loading,
    // Como a paginação ocorre localmente em memória, não há carregamento assíncrono extra no rodapé
    loadingMore: false,
    hasMore,
    loadMore,
    refresh,
    syncStatusDe,
  }
}
