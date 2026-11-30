import { PropsWithChildren, useMemo } from 'react'

import { HttpClient } from '@/libraries/http/HttpClient'
import { MemoryAccessTokenSource } from '@/libraries/session/MemoryAccessTokenSource'

import { ContainerContext, ContainerContextValue } from './ContainerContext'

/** Propriedades aceitas pelo `ContainerProvider` (inclui `children` via `PropsWithChildren`). */
interface ContainerProviderProps extends PropsWithChildren {
  /** URL base da API usada por todas as requisições do `HttpClient`. */
  baseUrl: string
}

/**
 * Provedor raiz de infraestrutura (injeção de dependências) do aplicativo.
 *
 * Cria uma única instância de `MemoryAccessTokenSource` e de `HttpClient` e as
 * compartilha com toda a aplicação. Em `App.tsx`, ele fica acima de `AuthProvider`
 * justamente para que o `AuthProvider` possa registrar tokens e handlers no `HttpClient`.
 */
export function ContainerProvider({ children, baseUrl }: ContainerProviderProps) {
  // `useMemo` com `[]` garante que o repositório em memória do token seja criado só uma vez
  const accessTokenSource = useMemo(() => new MemoryAccessTokenSource(), [])

  // Só recria o `HttpClient` se `baseUrl` (ou `accessTokenSource`) mudar, preservando
  // os interceptors e callbacks de refresh/401 configurados pelo `AuthProvider`
  const httpClient = useMemo(
    () => new HttpClient({
      baseUrl,
      accessTokenSource,
    }),
    [baseUrl, accessTokenSource],
  )

  // Mantém a mesma referência do objeto de contexto entre re-renderizações do Provider,
  // evitando que todos os consumidores re-renderizem sem necessidade
  const contextValue = useMemo<ContainerContextValue>(() => ({
    httpClient,
    accessTokenSource,
  }), [httpClient, accessTokenSource])

  return (
    <ContainerContext.Provider value={contextValue}>
      {children}
    </ContainerContext.Provider>
  )
}
