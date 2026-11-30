import { useCallback, useEffect, useMemo, useState } from 'react'

import { useContainer } from '@/contexts/Container/useContainer'
import { useQuery } from '@/hooks/query/useQuery'

import { ExpedicaoService } from '../ExpedicaoService'
import type { FiltrosExpedicao } from '../types'

/**
 * Hook de consulta paginada de expedições diretamente na API (`/v1/expedicoes`).
 *
 * Como funciona na prática:
 * - Mantém o número da página atual em estado local (`page`) e injeta esse valor nos
 *   filtros enviados ao `ExpedicaoService.listar`.
 * - Sempre que os filtros (exceto `pagina`) mudam, volta automaticamente para a página inicial.
 * - Usa `keepPreviousData: true` no `useQuery` para evitar piscar a tela durante a troca de página.
 */

/**
 * Serializa os filtros removendo `pagina` para gerar uma chave estável de comparação
 * e detectar quando algum critério de busca realmente mudou.
 */
function serializeFilters(filters: FiltrosExpedicao): string {
  const { pagina: _pagina, ...filtersWithoutPage } = filters
  return JSON.stringify(filtersWithoutPage)
}

/**
 * Lista expedições paginadas a partir da API com controle de próxima página e página anterior.
 *
 * @param filters Filtros de consulta (cidade, usuário, datas, ordenação, limite e página inicial)
 * @returns Estado da query (`data`, `loading`, `error`, `refresh`), página atual e ações de paginação
 */
export function useExpeditions(filters: FiltrosExpedicao = {}) {
  const { httpClient } = useContainer()
  // Memoriza a instância do serviço para evitar recriação a cada render
  const service = useMemo(() => new ExpedicaoService(httpClient), [httpClient])
  const filtersKey = serializeFilters(filters)
  const initialPage = filters.pagina ?? 1
  // Estado que controla a página atualmente exibida
  const [page, setPage] = useState(initialPage)

  // Quando os filtros externos mudam, reinicia a navegação para a página inicial
  useEffect(() => {
    setPage(initialPage)
  }, [filtersKey, initialPage])

  // Combina os filtros recebidos com a página controlada pelo hook
  const requestFilters = useMemo(
    () => ({ ...filters, pagina: page }),
    [filters, page],
  )

  const fetcher = useCallback(
    () => service.listar(requestFilters),
    [requestFilters, service],
  )

  // Mantém os dados da página anterior visíveis enquanto carrega a nova página
  const query = useQuery(fetcher, ['expeditions', filtersKey, page], {
    keepPreviousData: true,
  })

  // Verifica se ainda existem registros além do alcance da página atual
  const hasNextPage = Boolean(
    query.data && query.data.pagina * query.data.limite < query.data.total,
  )

  /** Avança para a próxima página apenas se houver mais registros disponíveis. */
  const nextPage = useCallback(() => {
    if (hasNextPage) setPage(currentPage => currentPage + 1)
  }, [hasNextPage])

  /** Volta para a página anterior respeitando o limite mínimo da página 1. */
  const previousPage = useCallback(() => {
    setPage(currentPage => Math.max(1, currentPage - 1))
  }, [])

  return {
    ...query,
    page,
    hasNextPage,
    nextPage,
    previousPage,
  }
}
