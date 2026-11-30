import type { HttpClient } from '@/libraries/http/HttpClient'
import { LembreteListService } from '../LembreteListService'

/**
 * Testes unitários de `LembreteListService`.
 *
 * Como o ambiente é simulado:
 * - Um `HttpClient` mockado fornece apenas o método `get` (`jest.fn()`),
 *   evitando qualquer requisição HTTP real.
 * - Verifica tanto o caminho feliz (repasso de filtros e retorno dos dados)
 *   quanto a propagação de erros lançados pela API.
 */
describe('LembreteListService', () => {
  // Cenário 1: repasse correto da rota e dos parâmetros de paginação/ordenação
  it('deve buscar os lembtes com os filtros corretos', async () => {
    // Fixture representando uma resposta paginada vazia no formato da API
    const resposta = {
      itens: [],
      total: 0,
      limite: 10,
      pagina: 1,
    }

    const get = jest.fn().mockResolvedValue({
      data: resposta,
    })

    const httpClient = { get } as unknown as HttpClient
    const service = new LembreteListService(httpClient)

    const filtros = {
      limite: 10,
      pagina: 1,
      order: 'data_coleta:asc' as const,
    }

    const resultado = await service.listar(filtros)

    expect(get).toHaveBeenCalledWith(
      '/v1/lembretes',
      filtros,
    )

    expect(resultado).toEqual(resposta)
  })

  // Cenário 2: falhas de rede ou HTTP não devem ser engolidas pelo serviço
  it('deve propagar erros da API', async () => {
    const get = jest.fn().mockRejectedValue(
      new Error('API indisponível'),
    )

    const httpClient = { get } as unknown as HttpClient
    const service = new LembreteListService(httpClient)

    await expect(service.listar()).rejects.toThrow(
      'API indisponível',
    )
  })
})
