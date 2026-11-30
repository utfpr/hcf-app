import { useCallback, useState } from 'react'
import { z } from 'zod'

import { useAuth } from '@/contexts/Auth/useAuth'
import { useContainer } from '@/contexts/Container/useContainer'
import { useMutation } from '@/hooks/query/useMutation'
import {
  getHttpErrorMessage,
  getHttpStatus,
  isNetworkError,
} from '@/libraries/http/httpError'

import type { LoginResponse } from '../types'

/**
 * Regras de validação e lógica de negócio da tela de login (`LoginScreen`).
 *
 * Como funciona na prática:
 * 1. Define `loginSchema` (Zod) para validar formato de e-mail e tamanho mínimo da senha antes
 *    mesmo de chamar o servidor.
 * 2. Usa `useMutation` + `httpClient` (do `ContainerContext`) para enviar `POST /auth/login`.
 * 3. Em caso de sucesso, registra tokens e usuário no `AuthContext` (`logIn`).
 * 4. Em caso de falha, traduz erros de rede, 401 (credenciais inválidas) e 429 (muitas tentativas)
 *    para mensagens amigáveis exibidas na tela.
 */

// algo@dominio.ext — sem espaços, um único @ e extensão com 2+ caracteres
/** Expressão regular para validação básica do formato de e-mail. */
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Esquema Zod com as regras e mensagens de erro dos campos de login. */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Informe seu e-mail')
    .regex(EMAIL_REGEX, 'Formato de e-mail inválido (ex.: nome@utfpr.edu.br)'),
  senha: z
    .string()
    .min(1, 'Informe sua senha')
    .min(6, 'Senha deve ter pelo menos 6 caracteres'),
})

/** Tipo inferido automaticamente a partir do `loginSchema` para os campos do formulário. */
export type LoginFormValues = z.infer<typeof loginSchema>

/**
 * Hook que encapsula validação, submissão e tratamento de erros da `LoginScreen`.
 */
export function useLoginScreen() {
  // Cliente HTTP configurado no container de dependências (com baseURL e interceptadores)
  const { httpClient } = useContainer()
  // Ação do contexto de autenticação para persistir a sessão após login válido
  const { logIn } = useAuth()
  // Mensagem de erro vinda da requisição HTTP (exibida abaixo do formulário)
  const [error, setError] = useState<string | undefined>()

  // Mutation que dispara o POST de login e controla automaticamente o estado `loading`
  const { trigger: login, loading } = useMutation(
    (credentials: LoginFormValues) => httpClient.post<LoginResponse>('/auth/login', credentials),
    ['/auth/login'],
  )

  // Valores iniciais vazios entregues ao `<Form>`
  const defaultValues: LoginFormValues = {
    email: '',
    senha: '',
  }

  // Envia credenciais validadas, salva a sessão ou traduz falhas para mensagens de erro
  const submit = useCallback(async (data: LoginFormValues) => {
    // Limpa erro de tentativa anterior ao iniciar novo envio
    setError(undefined)

    try {
      const response = await login(data)
      if (!response) {
        return
      }

      // Grava access token, refresh token e dados do usuário no AuthContext (dispara troca para a Home)
      logIn({
        token: response.data.access_token,
        refreshToken: response.data.refresh_token,
        user: response.data.user,
      })
    } catch (err) {
      console.error("LOGIN_ERR_DEBUG:", JSON.stringify(err), err?.message, err?.code); console.warn("LOGIN_ERR:", JSON.stringify({code: (err as any)?.code, msg: (err as any)?.message, url: ((err as any)?.config?.baseURL || "") + ((err as any)?.config?.url || "")}));
      // Falha de conexão/timeout antes de receber resposta do servidor
      if (isNetworkError(err)) {
        setError('Verifique sua internet e tente novamente.')
        return
      }

      // /auth/login responde 401 para e-mail ou senha inválidos
      if (getHttpStatus(err) === 401) {
        setError('E-mail ou senha incorretos.')
        return
      }

      // Limite de requisições excedido (rate limit na API)
      if (getHttpStatus(err) === 429) {
        setError(getHttpErrorMessage(err) ?? 'Muitas tentativas. Aguarde um pouco e tente de novo.')
        return
      }

      // Fallback para qualquer outro status HTTP ou erro inesperado
      setError(getHttpErrorMessage(err) ?? 'Ocorreu um erro. Tente novamente.')
    }
  }, [login, logIn])

  return {
    /** Regras de validação repassadas ao `<Form>`. */
    schema: loginSchema,
    /** Valores iniciais dos campos de e-mail e senha. */
    defaultValues,
    /** Função de envio chamada quando o formulário passa na validação. */
    submit,
    /** Indica se a requisição de login está em andamento. */
    loading,
    /** Mensagem de erro de autenticação ou conexão, se houver. */
    error,
  }
}
