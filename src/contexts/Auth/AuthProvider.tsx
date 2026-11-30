import {
  ReactNode,
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react'

import { useContainer } from '@/contexts/Container/useContainer'
import { useFeedback } from '@/components/feedback/FeedbackContext'
import type { LoginResponse } from '@/features/login/types'
import { contarPendentes, OfflineStore } from '@/features/offline/OfflineStore'
import type { RefreshOutcome } from '@/libraries/http/HttpClient'
import { getHttpStatus, getUserFacingHttpError, isNetworkError } from '@/libraries/http/httpError'
import { AsyncStorageSession } from '@/libraries/session/AsyncStorageSession'
import type { Usuario } from '@/types/usuario'

import { AuthContext } from './AuthContext'

/**
 * Provedor global de autenticação e ciclo de vida da sessão do aplicativo.
 *
 * Responsabilidades principais:
 * 1. Restaurar a sessão salva no aparelho ao abrir o app (mesmo sem internet).
 * 2. Sincronizar o access token em memória (`accessTokenSource`) usado pelo `HttpClient`.
 * 3. Renovar tokens vencidos automaticamente via `refresh_token`.
 * 4. Proteger registros offline pendentes quando a sessão expira no servidor, evitando perda de dados.
 *
 * Precisa ficar dentro de `<ContainerProvider>` (para obter `httpClient` e `accessTokenSource`)
 * e `<FeedbackProvider>` (para exibir avisos de sessão expirada via `toast`).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { accessTokenSource, httpClient } = useContainer()
  const { toast } = useFeedback()
  // Instância persistida em `useRef` para gerenciar leitura/gravação da sessão no AsyncStorage
  const session = useRef(new AsyncStorageSession()).current

  const [token, setToken] = useState<string | undefined>()
  const [user, setUser] = useState<Usuario | undefined>()
  // Começa como `false` até a leitura inicial do AsyncStorage terminar
  const [ready, setReady] = useState(false)
  const [sessaoExpirada, setSessaoExpirada] = useState(false)
  // Lido pelos handlers do HttpClient, que não re-renderizam (e também evita closures desatualizadas)
  const refreshToken = useRef<string | undefined>(undefined)
  const userRef = useRef<Usuario | undefined>(undefined)

  // Só considera autenticado quando há token e um usuário com identificador válido
  const loggedIn = Boolean(token) && Boolean(user?.id)

  // Abre com a sessão salva, sem validar online: o app tem que abrir sem internet
  useEffect(() => {
    // Evita atualizar estado se o componente for desmontado antes da leitura assíncrona terminar
    let cancelled = false

    session.load().then(({ token: storedToken, refreshToken: storedRefresh, user: storedUser }) => {
      if (cancelled) {
        return
      }

      if (storedToken && storedUser) {
        // Alimenta primeiro as referências usadas pelo `HttpClient` e depois atualiza a UI
        accessTokenSource.setAccessToken(storedToken)
        refreshToken.current = storedRefresh ?? undefined
        userRef.current = storedUser
        setToken(storedToken)
        setUser(storedUser)
      }

      // Mesmo sem sessão salva, sinaliza que a inicialização terminou para liberar a navegação
      setReady(true)
    })

    return () => {
      cancelled = true
    }
  }, [accessTokenSource, session])

  /** Salva os dados da nova sessão na memória, no estado React e no AsyncStorage. */
  const logIn = useCallback((params: { token: string; refreshToken?: string; user: Usuario }) => {
    accessTokenSource.setAccessToken(params.token)
    refreshToken.current = params.refreshToken
    userRef.current = params.user
    setToken(params.token)
    setUser(params.user)
    // Limpa eventual aviso de sessão expirada após login ou reautenticação bem-sucedida
    setSessaoExpirada(false)
    session.save(params)
  }, [accessTokenSource, session])

  /** Remove credenciais da memória/estado e apaga sessão e fila offline do aparelho. */
  const limparSessao = useCallback(async (usuario: Usuario | undefined) => {
    accessTokenSource.setAccessToken(undefined)
    refreshToken.current = undefined
    userRef.current = undefined
    setToken(undefined)
    setUser(undefined)
    setSessaoExpirada(false)
    await session.clear()
    // Também limpa os rascunhos/pendências offline desse usuário para evitar mistura entre contas
    if (usuario) await new OfflineStore(usuario.id).limparTudo().catch(() => undefined)
  }, [accessTokenSource, session])

  /** Encerra a sessão no servidor (melhor esforço) e limpa os dados locais do usuário. */
  const logOut = useCallback(async () => {
    // Guarda a referência antes de limpar o estado, pois `userRef.current` será zerado
    const usuario = userRef.current
    // Melhor esforço: se o servidor não responder, a sessão vence sozinha
    await httpClient.post('/auth/logout', { refresh_token: refreshToken.current }).catch(() => undefined)
    await limparSessao(usuario)
  }, [httpClient, limparSessao])

  /**
   * Revalida a sessão expirada pedindo apenas a senha do usuário já logado no aparelho,
   * permitindo sincronizar pendências offline sem perder os registros locais.
   */
  const reautenticar = useCallback(async (senha: string) => {
    const atual = userRef.current
    if (!atual) return { ok: false, message: 'Nenhum usuário logado.' }

    try {
      const { data } = await httpClient.post<LoginResponse>('/auth/login', { email: atual.email, senha })
      // Trava de segurança: garante que o backend retornou exatamente o dono dos dados offline
      if (data.user.id !== atual.id) {
        return { ok: false, message: 'Entre com o mesmo usuário que fez os registros deste aparelho.' }
      }
      logIn({ token: data.access_token, refreshToken: data.refresh_token, user: data.user })
      return { ok: true }
    } catch (error) {
      if (getHttpStatus(error) === 401) return { ok: false, message: 'Senha incorreta.' }
      return { ok: false, message: getUserFacingHttpError(error, 'Não foi possível entrar. Tente novamente.') }
    }
  }, [httpClient, logIn])

  // Access token vencido: o HttpClient pede um novo com o refresh token
  useEffect(() => {
    httpClient.setRefreshHandler(async (): Promise<RefreshOutcome> => {
      // Sem refresh token salvo, não há como renovar silenciosamente: sessão expirou
      if (!refreshToken.current) return 'expired'
      try {
        const { data } = await httpClient.post<LoginResponse>('/auth/refresh', { refresh_token: refreshToken.current })
        logIn({ token: data.access_token, refreshToken: data.refresh_token, user: data.user })
        return 'renewed'
      } catch (error) {
        // Falha de rede ou erro temporário do servidor não invalida a sessão local (`'failed'`)
        if (isNetworkError(error)) return 'failed'
        return getHttpStatus(error) === 401 ? 'expired' : 'failed'
      }
    })
    // Remove o callback ao desmontar para evitar referências antigas no `HttpClient`
    return () => httpClient.setRefreshHandler(undefined)
  }, [httpClient, logIn])

  // Sessão vencida de verdade. Com coisa para enviar, NÃO desloga (perderia os
  // dados): segue offline e pede a senha ao sincronizar. Sem pendências, volta ao login.
  useEffect(() => {
    httpClient.setUnauthorizedHandler(() => {
      const usuario = userRef.current
      if (!accessTokenSource.getAccessToken() || !usuario) return

      new OfflineStore(usuario.id).pendencias()
        .then(pendencias => {
          if (contarPendentes(pendencias) > 0) {
            // Mantém o usuário logado localmente e sinaliza que será preciso reautenticar para sincronizar
            setSessaoExpirada(true)
            return
          }
          // Sem dados pendentes no aparelho, pode encerrar a sessão com segurança
          limparSessao(usuario)
          toast({ tipo: 'info', titulo: 'Sessão expirada', mensagem: 'Faça login novamente para continuar.' })
        })
        // Na dúvida (erro ao ler o armazenamento local), preserva a sessão para não correr risco de apagar dados
        .catch(() => setSessaoExpirada(true))
    })
    return () => httpClient.setUnauthorizedHandler(undefined)
  }, [httpClient, accessTokenSource, limparSessao, toast])

  // Memoriza o valor do contexto para evitar re-renderizações desnecessárias em quem usa `useAuth()`
  const contextValue = useMemo(() => ({
    token,
    user,
    loggedIn,
    ready,
    sessaoExpirada,
    logIn,
    logOut,
    reautenticar,
  }), [token, user, loggedIn, ready, sessaoExpirada, logIn, logOut, reautenticar])

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  )
}
