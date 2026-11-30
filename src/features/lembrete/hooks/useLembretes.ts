import { useCallback, useEffect, useState } from 'react'

import { mesclarLembretes } from '@/features/offline/mesclagem'
import { useOffline } from '@/features/offline/OfflineContext'
import { useQuery } from '@/hooks/query/useQuery'

import type { FiltrosLembrete, Lembrete, PaginacaoLembretes } from '../types'

/**
 * Hook e funções puras para filtrar, ordenar e paginar lembretes armazenados
 * localmente no aparelho (já mesclados com as pendências offline).
 *
 * Como funciona na prática:
 * - `filtrarLembretes` replica no cliente as mesmas regras de filtro e ordenação
 *   do endpoint `/v1/lembretes` da API.
 * - `useLembretes` lê os lembretes baixados + pendências via `useOffline()`, aplica
 *   paginação por página (`page`, `nextPage`, `previousPage`) e expõe o estado
 *   de `useQuery`.
 */

// Quantidade padrão de itens por página quando `filtros.limite` não é informado
const LIMITE_PADRAO = 20

/**
 * Aplica os mesmos filtros e regras de ordenação da API (`/v1/lembretes`)
 * sobre a lista de lembretes já carregada no aparelho.
 */
export function filtrarLembretes(lembretes: Lembrete[], filtros: FiltrosLembrete): Lembrete[] {
  // Divide a string de ordenação (ex.: 'data_coleta:asc') em coluna e direção
  const [coluna, direcao] = (filtros.order ?? 'data_coleta:asc').split(':') as ['id' | 'data_coleta', 'asc' | 'desc']
  const sinal = direcao === 'asc' ? 1 : -1

  return lembretes
    // Quando `expedicao_id` é informado, descarta lembretes de outras expedições ou avulsos (`null`)
    .filter(lembrete => !filtros.expedicao_id || lembrete.expedicao_id === filtros.expedicao_id)
    // Comparação lexicográfica funciona diretamente porque as datas estão em `YYYY-MM-DD`
    .filter(lembrete => !filtros.data_coleta_de || lembrete.data_coleta >= filtros.data_coleta_de)
    .filter(lembrete => !filtros.data_coleta_ate || lembrete.data_coleta <= filtros.data_coleta_ate)
    .sort((a, b) => {
      // Em ordenação por data, usa `id` como critério de desempate para manter ordem estável
      const comparacao = coluna === 'id'
        ? a.id - b.id
        : a.data_coleta.localeCompare(b.data_coleta) || a.id - b.id
      return comparacao * sinal
    })
}

/**
 * Filtra, ordena e recorta uma fatia correspondente à `pagina` solicitada,
 * devolvendo no formato `PaginacaoLembretes`.
 */
function paginar(lembretes: Lembrete[], filtros: FiltrosLembrete, pagina: number): PaginacaoLembretes {
  const filtrados = filtrarLembretes(lembretes, filtros)
  const limite = filtros.limite && filtros.limite > 0 ? filtros.limite : LIMITE_PADRAO
  const inicio = (pagina - 1) * limite
  return {
    itens: filtrados.slice(inicio, inicio + limite),
    total: filtrados.length,
    limite,
    pagina,
  }
}

/**
 * Hook paginado para consultar lembretes do armazenamento offline (sincronizados + pendentes).
 * Recebe `filtros` opcionais e retorna o resultado de `useQuery` junto com controles
 * de navegação entre páginas (`page`, `hasNextPage`, `nextPage`, `previousPage`).
 */
export function useLembretes(filtros: FiltrosLembrete = {}) {
  const { store } = useOffline()

  // Serializa os filtros para usar como dependência estável em hooks e na chave do cache
  const filtersKey = JSON.stringify(filtros)
  const initialPage = filtros.pagina ?? 1

  // Página atual controlada localmente pelo hook
  const [page, setPage] = useState(initialPage)

  // Sempre que os filtros mudarem, volta para a página inicial configurada
  useEffect(() => {
    setPage(initialPage)
  }, [filtersKey, initialPage])

  // Lê os lembretes persistidos e mescla com os ainda pendentes de sincronização antes de paginar
  const fetcher = useCallback(async () => {
    const lembretes = mesclarLembretes(await store.lerLembretes(), await store.pendencias())
    return paginar(lembretes, JSON.parse(filtersKey) as FiltrosLembrete, page)
  }, [store, filtersKey, page])

  // `keepPreviousData: true` evita piscar tela vazia ao trocar de página
  const query = useQuery(
    fetcher,
    ['lembretes', filtersKey, page],
    { keepPreviousData: true },
  )

  // Indica se existem mais registros além da página atual
  const hasNextPage = Boolean(
    query.data &&
    query.data.pagina * query.data.limite < query.data.total,
  )

  // Avança uma página apenas se houver próxima página disponível
  const nextPage = useCallback(() => {
    if (hasNextPage) {
      setPage(current => current + 1)
    }
  }, [hasNextPage])

  // Retrocede uma página garantindo que nunca fique menor que 1
  const previousPage = useCallback(() => {
    setPage(current => Math.max(1, current - 1))
  }, [])

  return {
    ...query,
    page,
    hasNextPage,
    nextPage,
    previousPage,
  }
}
