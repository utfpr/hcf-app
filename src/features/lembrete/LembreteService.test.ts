import { LembreteService } from './LembreteService'

/**
 * Testes unitários de `LembreteService`.
 *
 * Como o ambiente é simulado:
 * - Um `httpClient` falso com funções `jest.fn()` substitui chamadas reais de rede.
 * - O serviço é instanciado com esse mock para verificar endpoints, payloads e retornos.
 */
describe('LembreteService', () => {
  // Mock completo dos métodos do HttpClient usados pelos serviços da aplicação
  const httpClient = {
    get: jest.fn(),
    post: jest.fn(),
    postForm: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  }

  const service = new LembreteService(httpClient as any)

  // Limpa contadores e valores mockados antes de cada cenário
  beforeEach(() => jest.clearAllMocks())

  it('creates the reminder and returns the saved entity', async () => {
    const payload = {
      data_coleta: '2026-11-20',
      local_coleta: 'Trilha da cachoeira',
      familia: 'Myrtaceae',
      nome_cientifico: 'Eugenia uniflora',
    }
    const lembrete = { id: 1, ...payload }
    httpClient.post.mockResolvedValue({ data: lembrete })

    const result = await service.criar(payload)

    // Garante que o POST atingiu a rota correta com o payload intacto e devolveu `response.data`
    expect(httpClient.post).toHaveBeenCalledWith('/v1/lembretes', payload)
    expect(result).toEqual(lembrete)
  })
})
