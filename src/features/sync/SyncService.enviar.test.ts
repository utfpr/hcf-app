import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

import type { Pendencias } from '@/features/offline/types'

import { SyncService } from './SyncService'

/**
 * Testes unitários da etapa de envio (`SyncService.enviar`) e da regra de retenção
 * de registros pais em `SyncService.limparEnviados`.
 *
 * Como o ambiente é simulado:
 * - `criarStore()` mantém uma cópia em memória de `Pendencias` e expõe `snapshot()` para inspecionar o estado final.
 * - `criarHttpClient()` simula `post` e `postForm` para criação de eventos, lembretes e upload de mídias.
 * - `erroHttp()` fabrica um `AxiosError` real com status e mensagem da API para testar recusas parciais (ex.: 403).
 */

// Fixtures reutilizadas nos cenários de coleta e mídia
const arquivo = { uri: 'file:///foto.jpg', name: 'foto.jpg', type: 'image/jpeg' }
const payloadEvento = { tipo: 'COLETA' as const, data_captura: '2026-11-03T12:00:00.000Z' }
const payloadMidia = { arquivo, nome: 'foto.jpg', data_captura: '2026-11-03T12:00:00.000Z' }

// Monta uma fila padrão contendo uma coleta e uma foto vinculada a ela pelo `local_id`
function pendenciasComColeta(parcial: Partial<Pendencias> = {}): Pendencias {
  return {
    proximo_seq: 3,
    eventos: [{
      local_id: 'evt-local',
      seq: 1,
      status: 'pending',
      criado_em: '2026-11-03T12:00:00.000Z',
      expedicao_id: 4,
      payload: payloadEvento,
    }],
    midias: [{
      local_id: 'mid-local',
      seq: 2,
      status: 'pending',
      criado_em: '2026-11-03T12:00:00.000Z',
      alvo: { tipo: 'evento', expedicao_id: 4, evento_local_id: 'evt-local' },
      payload: payloadMidia,
    }],
    lembretes: [],
    ...parcial,
  }
}

// Pendencias é só JSON (vem do AsyncStorage); os tipos do RN não declaram structuredClone
function clonar(pendencias: Pendencias): Pendencias {
  return JSON.parse(JSON.stringify(pendencias))
}

// Cria um AxiosError com payload no mesmo formato devolvido pelo backend do projeto
function erroHttp(status: number, message: string) {
  const config = { headers: {} } as InternalAxiosRequestConfig
  const response = { status, data: { error: { code: status, message } }, config, headers: {}, statusText: '' } as AxiosResponse
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, null, response)
}

// Fábrica rápida de eventos de diário para testes com múltiplos itens
const evento = (localId: string, expedicaoId: number, seq: number) => ({
  local_id: localId,
  seq,
  status: 'pending' as const,
  criado_em: '2026-11-09T10:00:00.000Z',
  expedicao_id: expedicaoId,
  payload: { tipo: 'DIARIO' as const, data_captura: '2026-11-09T10:00:00.000Z' },
})

// Simula o OfflineStore em memória, aplicando transformações em `atual` e guardando histórico de chamadas
function criarStore(inicial: Pendencias) {
  let atual = clonar(inicial)
  return {
    usuarioId: 14,
    pendencias: jest.fn(async () => clonar(atual)),
    atualizarPendencias: jest.fn(async (alterar: (value: Pendencias) => Pendencias, _opcoes?: { silencioso?: boolean }) => {
      atual = alterar(atual)
      return atual
    }),
    midiaExiste: jest.fn(async () => true),
    apagarMidia: jest.fn(async () => undefined),
    snapshot: () => atual,
  }
}

// Mock padrão do HttpClient respondendo criação de evento da expedição 4 e upload de evidência
function criarHttpClient() {
  return {
    get: jest.fn(),
    post: jest.fn(async (url: string) => {
      if (url === '/v1/expedicoes/4/eventos') {
        return { data: { id: 10, expedicao_id: 4, ...payloadEvento } }
      }
      throw new Error(`POST inesperado: ${url}`)
    }),
    postForm: jest.fn(async () => ({ data: { id: 99, evento_id: 10 } })),
    put: jest.fn(),
    delete: jest.fn(),
  }
}

// Cenários de envio (ordem pai → filho, silêncio na gravação, vínculo de mídias e tratamento de erro 403)
describe('SyncService.enviar', () => {
  it('envia 5 eventos sem avisar as telas a cada gravação', async () => {
    const store = criarStore(pendenciasComColeta({
      eventos: [1, 2, 3, 4, 5].map(seq => ({ ...evento(`evt-${seq}`, 4, seq), status: 'pending' as const })),
      midias: [],
    }))
    const httpClient = criarHttpClient()
    const sync = new SyncService(httpClient as any, store as any)

    await sync.enviar()

    expect(store.atualizarPendencias.mock.calls.length).toBeGreaterThanOrEqual(5)
    store.atualizarPendencias.mock.calls.forEach(([, opcoes]) => {
      expect(opcoes).toEqual({ silencioso: true })
    })
  })

  it('sobe o evento e depois a mídia com o id que a API devolveu', async () => {
    const store = criarStore(pendenciasComColeta())
    const httpClient = criarHttpClient()
    const sync = new SyncService(httpClient as any, store as any)

    const resultado = await sync.enviar()

    expect(httpClient.post).toHaveBeenCalledWith(
      '/v1/expedicoes/4/eventos',
      expect.objectContaining({ client_uuid: 'evt-local' }),
    )
    expect(httpClient.postForm).toHaveBeenCalledWith(
      '/v1/eventos/10/evidencias',
      expect.any(FormData),
    )
    expect(resultado).toEqual({ enviados: 2, erros: 0 })
    expect(store.snapshot().midias[0].alvo).toEqual(expect.objectContaining({ evento_id: 10 }))
  })

  it('liga de novo a mídia se o evento já subiu e o arquivo ficou sem evento_id', async () => {
    const store = criarStore(pendenciasComColeta({
      eventos: [{
        local_id: 'evt-local',
        seq: 1,
        status: 'sent',
        remote_id: 10,
        criado_em: '2026-11-03T12:00:00.000Z',
        expedicao_id: 4,
        payload: payloadEvento,
      }],
    }))
    const httpClient = criarHttpClient()
    const sync = new SyncService(httpClient as any, store as any)

    const resultado = await sync.enviar()

    expect(httpClient.post).not.toHaveBeenCalled()
    expect(httpClient.postForm).toHaveBeenCalledWith(
      '/v1/eventos/10/evidencias',
      expect.any(FormData),
    )
    expect(resultado).toEqual({ enviados: 1, erros: 0 })
  })

  it('não marca a mídia como enviada quando o pai ainda não tem id na API', async () => {
    const store = criarStore(pendenciasComColeta({ eventos: [] }))
    const httpClient = criarHttpClient()
    const sync = new SyncService(httpClient as any, store as any)

    const resultado = await sync.enviar()

    expect(httpClient.postForm).not.toHaveBeenCalled()
    expect(resultado).toEqual({ enviados: 0, erros: 0 })
    expect(store.snapshot().midias[0].status).toBe('pending')
  })
  it('marca como erro o item recusado com 403 e segue com o resto', async () => {
    const store = criarStore({
      proximo_seq: 4,
      eventos: [evento('fora', 3, 1), evento('dentro', 5, 2)],
      midias: [],
      lembretes: [{
        local_id: 'lembrete',
        seq: 3,
        status: 'pending',
        criado_em: '2026-11-09T10:00:00.000Z',
        payload: { data_coleta: '2026-11-09', local_coleta: 'Trilha' },
      }],
    })
    const httpClient = {
      post: jest.fn(async (url: string) => {
        if (url === '/v1/expedicoes/3/eventos') throw erroHttp(403, 'Você não participa desta expedição')
        if (url === '/v1/expedicoes/5/eventos') return { data: { id: 70 } }
        if (url === '/v1/lembretes') return { data: { id: 80 } }
        throw new Error(`rota inesperada: ${url}`)
      }),
    }
    const sync = new SyncService(httpClient as any, store as any)

    const resultado = await sync.enviar()

    expect(resultado).toEqual({ enviados: 2, erros: 1 })
    expect(store.snapshot().eventos).toEqual([
      expect.objectContaining({ local_id: 'fora', status: 'error', erro: 'Você não participa desta expedição' }),
      expect.objectContaining({ local_id: 'dentro', status: 'sent', remote_id: 70 }),
    ])
    expect(store.snapshot().lembretes).toEqual([
      expect.objectContaining({ local_id: 'lembrete', status: 'sent', remote_id: 80 }),
    ])
  })
})

// Garante que registros pais enviados não sejam removidos antes de suas mídias pendentes subirem
describe('SyncService.limparEnviados', () => {
  it('mantém o evento sent enquanto a mídia dele ainda não subiu', async () => {
    const store = criarStore(pendenciasComColeta({
      eventos: [{
        local_id: 'evt-local',
        seq: 1,
        status: 'sent',
        remote_id: 10,
        criado_em: '2026-11-03T12:00:00.000Z',
        expedicao_id: 4,
        payload: payloadEvento,
      }],
    }))
    const sync = new SyncService(criarHttpClient() as any, store as any)

    await sync.limparEnviados()

    expect(store.snapshot().eventos).toHaveLength(1)
    expect(store.snapshot().midias).toHaveLength(1)
  })
})
