import { createContext } from 'react'

import type { Usuario } from '@/types/usuario'

/**
 * Define o contrato de autenticação do aplicativo (tipos e Context do React).
 *
 * A organização segue o padrão em três arquivos para evitar importações circulares:
 * - `AuthContext.ts`: declara os tipos e o `AuthContext`.
 * - `AuthProvider.tsx`: gerencia o estado da sessão, persistência local e renovação de token.
 * - `useAuth.ts`: hook consumido pelas telas para ler dados do usuário e disparar login/logout.
 */

/** Estado e ações de autenticação expostos para toda a árvore de componentes. */
export interface AuthContextValue {
  /** Token de acesso JWT atual em memória (`undefined` quando não há usuário autenticado). */
  token?: string
  /** Dados do usuário logado atualmente (`undefined` quando deslogado). */
  user?: Usuario
  /** Indica se há uma sessão válida carregada (`true` quando existem `token` e `user.id`). */
  loggedIn: boolean
  /**
   * Indica se a leitura inicial da sessão salva no aparelho já terminou.
   * A navegação aguarda `ready === true` antes de escolher entre tela de Login ou Home,
   * evitando piscar a tela errada na abertura do app.
   */
  ready: boolean
  // O servidor recusou o refresh, mas há coisa no aparelho para enviar: o app
  // segue aberto e pede a senha de novo na hora de sincronizar
  sessaoExpirada: boolean
  /** Registra uma sessão autenticada na memória, no estado React e no armazenamento local. */
  logIn(params: { token: string; refreshToken?: string; user: Usuario }): void
  /** Encerra a sessão no servidor (se der) e apaga a sessão e os dados do usuário do aparelho */
  logOut(): Promise<void>
  /** Renova a sessão com a senha do mesmo usuário; recusa outro usuário para não misturar dados */
  reautenticar(senha: string): Promise<{ ok: boolean; message?: string }>
}

/**
 * Context do React que transporta os dados e ações de autenticação.
 * Inicia como `undefined` para que `useAuth()` acuse erro se for usado fora de `<AuthProvider>`.
 */
export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
