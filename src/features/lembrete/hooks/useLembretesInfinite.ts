import { useCallback, useEffect, useMemo, useState } from 'react'

import { mesclarLembretes } from '@/features/offline/mesclagem'
import { useOffline } from '@/features/offline/OfflineContext'
import { useQuery } from '@/hooks/query/useQuery'

import type { FiltrosLembrete } from '../types'
import { filtrarLembretes } from './useLembretes'

/**
 * Hook de listagem com "scroll infinito" local para a tela de lembretes
 * (`LembreteListScreen`) e abas de expedição.
 *
 * Como funciona na prática:
 * - Todos os lembretes salvos no aparelho (mais os pendentes de envio) já estão
 *   em memória após a leitura do `store` e mesclagem via `mesclarLembretes`.
 * - Para manter a UI fluida em listas grandes, o scroll infinito vai fatiando
 *   e exibindo os itens de `LIMITE` em `LIMITE` (10 por vez) sem novas requisições.
 * - No pull-to-refresh (`refresh`), tenta baixar atualizações da API com `baixar()`;
 *   se estiver sem conexão ou falhar, relê apenas os dados locais do aparelho.
 */

// Quantidade de itens revelada inicialmente e a cada chamada de `loadMore`
const LIMITE = 10

/**
 * Fornece a fatia visível de lembretes filtrados, controles de carregamento
 * incremental (`loadMore`, `hasMore`) e atualização manual (`refresh`, `refreshing`).
 */
export function useLembretesInfinite(filtros: Omit<FiltrosLembrete, 'limite' | 'pagina'> = {}) {
  const { store, baixar } = useOffline()
  // Quantos itens da lista filtrada estão visíveis no momento
  const [visiveis, setVisiveis] = useState(LIMITE)
  // Controla o spinner do pull-to-refresh separadamente do loading inicial do cache
  const [puxando, setPuxando] = useState(false)
  // Serializa os filtros para estabilizar dependências de `useMemo` e `useEffect`
  const filtersKey = JSON.stringify(filtros)

  // Carrega todos os lembretes persistidos no aparelho já mesclados com as pendências offline
  const fetcher = useCallback(
    async () => mesclarLembretes(await store.lerLembretes(), await store.pendencias()),
    [store],
  )

  // Prefixo 'lembretes': o useCriarLembrete revalida tudo o que começa assim
  const query = useQuery(fetcher, ['lembretes', 'infinite', store.usuarioId])

  // Aplica filtros e ordenação em memória sem precisar refazer a leitura do disco
  const todos = useMemo(
    () => filtrarLembretes(query.data ?? [], JSON.parse(filtersKey) as FiltrosLembrete),
    [query.data, filtersKey],
  )

  // Filtro novo: volta para o começo da lista
  useEffect(() => {
    setVisiveis(LIMITE)
  }, [filtersKey])

  // Recorta apenas os `visiveis` primeiros itens para renderização na FlatList
  const itens = useMemo(() => todos.slice(0, visiveis), [todos, visiveis])
  const hasMore = visiveis < todos.length

  // Revela mais `LIMITE` itens ao atingir o fim do scroll, se ainda houver restantes
  const loadMore = useCallback(() => {
    if (hasMore) setVisiveis(atual => atual + LIMITE)
  }, [hasMore])

  // Com conexão, traz o que mudou na API (e as telas releem sozinhas no fim da baixa);
  // sem conexão, só relê o aparelho
  const { refresh: reler } = query
  const refresh = useCallback(async () => {
    setPuxando(true)
    try {
      const resultado = await baixar()
      // Quando `baixar()` falha (ex.: offline), força releitura do store local
      if (!resultado.success) await reler()
      setVisiveis(LIMITE)
    } finally {
      setPuxando(false)
    }
  }, [baixar, reler])

  return {
    itens,
    total: todos.length,
    error: query.error,
    loading: query.loading,
    refreshing: puxando,
    hasMore,
    loadMore,
    refresh,
  }
}
