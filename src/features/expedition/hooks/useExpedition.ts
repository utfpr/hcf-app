import { useCallback, useMemo } from 'react'

import { useContainer } from '@/contexts/Container/useContainer'
import { useOffline } from '@/features/offline/OfflineContext'
import { useQuery } from '@/hooks/query/useQuery'
import { temInternet } from '@/libraries/network/conexao'

import { ExpedicaoService } from '../ExpedicaoService'

/**
 * Hook que obtém os detalhes completos de uma expedição (`ExpedicaoDetalhe`) com
 * estratégia offline-first.
 *
 * Como funciona na prática:
 * 1. Tenta ler primeiro o detalhe já salvo no armazenamento local (`store.lerDetalhe`).
 * 2. Se já existir localmente ou o aparelho estiver sem internet, devolve o cache local.
 * 3. Se não existir no cache e houver conexão, busca na API via `ExpedicaoService` e
 *    grava o resultado no aparelho para consultas offline futuras.
 *
 * @param expedicaoId ID da expedição desejada (quando indefinido, a consulta fica inativa)
 * @returns Resultado de `useQuery` contendo `data`, `loading`, `error` e `refresh`
 */
// Lê do aparelho. Expedição que ainda não foi baixada (ex.: de que o usuário não
// participa) é buscada na API quando há conexão, e fica salva para o offline.
export function useExpedition(expedicaoId: number | undefined) {
  const { httpClient } = useContainer()
  const { store } = useOffline()
  // Instancia o serviço apenas quando o httpClient mudar
  const service = useMemo(() => new ExpedicaoService(httpClient), [httpClient])

  // Função de carregamento executada pelo useQuery na montagem e no refresh manual
  const fetcher = useCallback(async () => {
    const id = expedicaoId as number
    // 1) Consulta o cache offline antes de tentar qualquer chamada de rede
    const salva = await store.lerDetalhe(id)
    // 2) Se já está em cache ou não há internet, retorna o que foi encontrado (ou undefined)
    if (salva || !(await temInternet())) return salva

    // 3) Ainda não baixada + online: busca na API e salva no store para uso offline posterior
    const detalhe = await service.buscarPorId(id)
    await store.gravarDetalhe(detalhe)
    return detalhe
  }, [expedicaoId, service, store])

  // Passar `null` como chave desabilita a execução automática quando não há ID
  return useQuery(
    fetcher,
    expedicaoId ? ['expedition', expedicaoId] : null,
  )
}
