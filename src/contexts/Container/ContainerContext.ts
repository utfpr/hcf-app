import { createContext } from 'react'

import type { HttpClient } from '@/libraries/http/HttpClient'
import type { MemoryAccessTokenSource } from '@/libraries/session/MemoryAccessTokenSource'

/**
 * Define o contrato do "recipiente de dependências" (Dependency Injection Container) do app.
 *
 * A separação em três arquivos evita dependências circulares e organiza responsabilidades:
 * - `ContainerContext.ts`: define os tipos e cria o Context do React.
 * - `ContainerProvider.tsx`: instancia os serviços compartilhados e os fornece para a árvore.
 * - `useContainer.ts`: hook usado pelas telas e outros providers para acessar esses serviços.
 */

/** Serviços compartilhados disponibilizados globalmente via ContainerContext. */
export interface ContainerContextValue {
  /** Cliente HTTP centralizado do app, já configurado com `baseUrl` e interceptors de autenticação. */
  httpClient: HttpClient
  /** Fonte em memória do access token atual, lida pelo `HttpClient` a cada requisição. */
  accessTokenSource: MemoryAccessTokenSource
}

/**
 * Context do React que transporta as instâncias compartilhadas de infraestrutura.
 * Começa como `undefined` para que `useContainer()` consiga detectar se o componente
 * foi renderizado fora de `<ContainerProvider>`.
 */
export const ContainerContext = createContext<ContainerContextValue | undefined>(undefined)
