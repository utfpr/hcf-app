import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { statusDaExpedicao } from '@/features/offline/mesclagem';
import { useOffline } from '@/features/offline/OfflineContext';
import { useQuery } from '@/hooks/query/useQuery';

import { HomeExpeditions, splitExpeditions, toApiDate } from '../mapExpeditions';

/**
 * Hook de dados da tela inicial (`HomeScreen`) e da tela de sincronização (`SyncScreen`).
 *
 * Como funciona na prática:
 * 1. Lê do armazenamento offline (`store`) as expedições em cache e a fila de pendências locais.
 * 2. Filtra apenas as expedições das quais o usuário logado participa (`cache.minhas`).
 * 3. Usa `splitExpeditions` + `statusDaExpedicao` para separar em `active`, `future` e `history`
 *    com seus respectivos indicadores de sincronização offline.
 * 4. Reage ao retorno do app do segundo plano (`AppState`) e fornece `refresh()` para pull-to-refresh.
 */

// Objeto constante usado antes dos dados carregarem para evitar recriar arrays vazios a cada render
const EMPTY: HomeExpeditions = { active: [], future: [], history: [] };

/**
 * Hook que fornece as expedições em que o usuário logado participa (salvas no aparelho),
 * já separadas em `active`, `future` e `history`, com suporte a pull-to-refresh e estado offline.
 *
 * Também é reutilizado pela tela de sincronização (`SyncScreen`).
 */
export function useHomeExpeditions() {
  const { store, baixar, baixando } = useOffline();
  // Guarda eventual erro da tentativa de download (`baixar`) para exibir quando não há dados locais
  const [erroBaixa, setErroBaixa] = useState<Error | undefined>();

  // Lê em paralelo o cache de expedições e a fila de pendências offline do usuário atual
  const fetcher = useCallback(async () => {
    const [cache, pendencias] = await Promise.all([store.lerExpedicoes(), store.pendencias()]);
    // `cache.itens` pode conter todas as expedições do sistema; filtramos apenas as do usuário
    const minhas = new Set(cache.minhas);
    return {
      itens: cache.itens.filter(item => minhas.has(item.id)),
      pendencias,
    };
  }, [store]);

  // A chave inclui `store.usuarioId` para não misturar o cache em memória ao trocar de usuário
  const query = useQuery(fetcher, ['home-expeditions', store.usuarioId]);
  const { refresh: reler } = query;

  // Recalculado a cada render: se o app ficar aberto de um dia para o outro, a expedição
  // que terminou ontem passa para o histórico mesmo que os dados sejam os mesmos
  const today = toApiDate(new Date());

  // Agrupa e ordena as expedições, anexando o status de sincronização (pendente/erro/sincronizado)
  const expeditions = useMemo(() => {
    if (!query.data) return EMPTY;
    const { itens, pendencias } = query.data;
    return splitExpeditions(itens, today, id => statusDaExpedicao(pendencias, id));
  }, [query.data, today]);

  // O RefreshControl precisa de refreshing=true já no onRefresh; senão o indicador some
  // e volta quando a baixa (que antes checa a conexão) começa, parecendo vários reloads
  const [puxando, setPuxando] = useState(false);

  // Puxar para atualizar: baixa da API se houver conexão; sem conexão, só relê o aparelho.
  // Depois de uma baixa as telas já releem sozinhas (um aviso só, no fim)
  const refresh = useCallback(async () => {
    setPuxando(true);
    try {
      const resultado = await baixar();
      setErroBaixa(resultado.success || !resultado.message ? undefined : new Error(resultado.message));
      // Se a baixa falhou (ex.: offline), força a releitura do armazenamento local
      if (!resultado.success) await reler();
    } finally {
      setPuxando(false);
    }
  }, [baixar, reler]);

  // Ao voltar do segundo plano, relê o aparelho (e re-renderiza com a data atual)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') reler();
    });
    return () => subscription.remove();
  }, [reler]);

  // Indica se nenhuma das três seções possui expedições no cache local
  const vazio = expeditions.active.length === 0
    && expeditions.future.length === 0
    && expeditions.history.length === 0;

  return {
    ...expeditions,
    // `loading` representa carregamento inicial (sem nada na tela ainda)
    loading: query.loading || (baixando && vazio),
    // `refreshing` representa atualização com conteúdo já visível (spinner no topo da lista)
    refreshing: puxando || (baixando && !vazio),
    // Sem nada no aparelho, o erro da baixa explica a tela vazia
    error: vazio ? erroBaixa ?? query.error : query.error,
    /** Dispara atualização manual da lista (baixa da API se online ou relê cache local). */
    refresh,
  };
}
