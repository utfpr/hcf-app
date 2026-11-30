import { useContext } from 'react'

import { AuthContext, AuthContextValue } from './AuthContext'

/**
 * Hook para acessar os dados da sessão e ações de autenticação em qualquer tela ou componente.
 *
 * Exemplo de uso:
 * ```ts
 * const { user, loggedIn, logOut } = useAuth()
 * ```
 *
 * @throws Erro caso seja chamado fora de `<AuthProvider>`.
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  // Falha cedo em desenvolvimento e garante ao TypeScript que `context` não é `undefined`
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}
