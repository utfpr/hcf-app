import type { Usuario } from '@/types/usuario'

/**
 * Tipos de requisição e resposta do fluxo de autenticação (`login`).
 *
 * Como funciona na prática:
 * - `LoginRequest` define o payload enviado no `POST /auth/login`.
 * - `LoginResponse` representa os tokens JWT e os dados do usuário devolvidos pela API,
 *   usados por `useLoginScreen` e armazenados no `AuthContext`.
 */

/** Credenciais enviadas pelo formulário de login para autenticar o usuário. */
export interface LoginRequest {
  /** E-mail institucional ou cadastrado do pesquisador. */
  email: string
  /** Senha em texto plano enviada via HTTPS para validação no servidor. */
  senha: string
}

// Espelha POST /auth/login e /auth/refresh do hcf-api (sessões com refresh token)
/** Resposta da API após login bem-sucedido (ou renovação de sessão). */
export interface LoginResponse {
  /** Token JWT de curta duração usado no cabeçalho `Authorization` das requisições. */
  access_token: string
  /** Token usado para obter um novo `access_token` quando o atual expirar. */
  refresh_token: string
  /** Esquema de autenticação HTTP utilizado nas chamadas protegidas. */
  token_type: 'Bearer'
  /** Tempo de validade do `access_token` em segundos. */
  expires_in: number
  /** Dados completos do usuário autenticado (nome, e-mail, cargo/permissão). */
  user: Usuario
}
