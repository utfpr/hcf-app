import { getUserFacingHttpError } from '@/libraries/http/httpError'

import { ExpedicaoService } from './ExpedicaoService'

/**
 * Testes unitários do `ExpedicaoService` e da tradução de erros HTTP (`getUserFacingHttpError`).
 *
 * O que está sendo testado:
 * - Se cada método de `ExpedicaoService` chama a rota correta com os parâmetros/payloads
 *   esperados e devolve apenas `response.data`.
 * - Se `getUserFacingHttpError` exibe a mensagem vinda da API quando há resposta do servidor
 *   ou uma mensagem amigável de conexão quando o aparelho está sem rede.
 *
 * Como o ambiente é simulado:
 * - O `httpClient` é substituído por um objeto com funções `jest.fn()`, evitando requisições reais.
 */

// Fixture base de uma expedição simulada usada como retorno padrão dos mocks
const expedition = {
  id: 4,
  descricao: 'Coleta de campo',
  data_inicio: '2026-09-24',
  data_fim: '2026-09-25',
  cidade_id: 7,
  created_at: '2026-09-01T00:00:00.000Z',
  updated_at: '2026-09-01T00:00:00.000Z',
  created_by: 1,
  updated_by: 1,
}

// Suite dos métodos CRUD e listagem do ExpedicaoService
describe('ExpedicaoService', () => {
  // Mock do cliente HTTP com espiões para cada verbo usado pelo serviço
  const httpClient = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  }

  const service = new ExpedicaoService(httpClient as any)

  // Limpa contagem e argumentos das chamadas antes de cada caso de teste
  beforeEach(() => jest.clearAllMocks())

  // Cenário: listagem deve repassar filtros/paginação via query params e extrair response.data
  it('lists expeditions with the backend filters and pagination response', async () => {
    const response = { itens: [{ ...expedition, participantes: [], rotas: [] }], total: 1, limite: 20, pagina: 1 }
    httpClient.get.mockResolvedValue({ data: response })

    await expect(service.listar({ cidade_id: 7, pagina: 1, limite: 20 })).resolves.toEqual(response)
    expect(httpClient.get).toHaveBeenCalledWith('/v1/expedicoes', { cidade_id: 7, pagina: 1, limite: 20 })
  })

  // Cenário: busca por ID, criação, atualização e exclusão devem atingir os endpoints corretos
  it('uses the correct routes for detail and CRUD operations', async () => {
    httpClient.get.mockResolvedValue({ data: expedition })
    httpClient.post.mockResolvedValue({ data: expedition })
    httpClient.put.mockResolvedValue({ data: expedition })
    httpClient.delete.mockResolvedValue({ data: undefined })
    const create = { descricao: null, data_inicio: '2026-09-24', data_fim: '2026-09-25', cidade_id: 7, created_by: 1, participantes: [1], rotas: [3] }
    const update = { descricao: null, data_inicio: '2026-09-24', data_fim: '2026-09-25', cidade_id: 7, updated_by: 1 }

    await service.buscarPorId(4)
    await service.criar(create)
    await service.atualizar(4, update)
    await service.excluir(4)

    expect(httpClient.get).toHaveBeenCalledWith('/v1/expedicoes/4')
    expect(httpClient.post).toHaveBeenCalledWith('/v1/expedicoes', create)
    expect(httpClient.put).toHaveBeenCalledWith('/v1/expedicoes/4', update)
    expect(httpClient.delete).toHaveBeenCalledWith('/v1/expedicoes/4')
  })
})

// Suite que verifica a formatação de erros HTTP voltada ao usuário final
describe('getUserFacingHttpError', () => {
  // Garante prioridade à mensagem do backend e fallback amigável quando sem resposta (offline)
  it('uses the API message and gives a useful offline message', () => {
    expect(getUserFacingHttpError({ isAxiosError: true, response: { data: { error: { message: 'Expedição não encontrada' } } } })).toBe('Expedição não encontrada')
    expect(getUserFacingHttpError({ isAxiosError: true })).toBe('Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.')
  })
})
