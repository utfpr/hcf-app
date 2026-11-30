import { useContext } from 'react'

import { ContainerContext, ContainerContextValue } from './ContainerContext'

/**
 * Hook para acessar os serviços compartilhados do container (`httpClient` e `accessTokenSource`).
 *
 * Exemplo de uso:
 * ```ts
 * const { httpClient } = useContainer()
 * ```
 *
 * @throws Erro caso seja chamado em um componente que não esteja dentro de `<ContainerProvider>`.
 */
export function useContainer(): ContainerContextValue {
  const context = useContext(ContainerContext)
  // Falha imediatamente com mensagem clara e garante ao TypeScript que `context` nunca é `undefined`
  if (!context) {
    throw new Error('useContainer must be used within a ContainerProvider')
  }

  return context
}
