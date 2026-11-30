import type { HttpClient } from '@/libraries/http/HttpClient'

import type {
  FiltrosLembrete,
  PaginacaoLembretes,
} from './types'

/**
 * Serviço HTTP responsável por consultar a listagem paginada de lembretes
 * na API (`GET /v1/lembretes`).
 *
 * Como funciona na prática:
 * - Recebe os filtros de busca (expedição, intervalo de datas, ordenação e
 *   paginação) e os repassa como query params ao `HttpClient`.
 * - Retorna o objeto paginado (`PaginacaoLembretes`) diretamente de `response.data`.
 */
export class LembreteListService {
  /** Recebe uma instância de `HttpClient` por injeção de dependência. */
  constructor(private readonly httpClient: HttpClient) {}

  /**
   * Busca uma página de lembretes na API aplicando os filtros informados.
   * Quando `filtros` é omitido, consulta sem parâmetros extras (`{}`).
   */
  async listar(
    filtros: FiltrosLembrete = {},
  ): Promise<PaginacaoLembretes> {
    const response =
      await this.httpClient.get<PaginacaoLembretes>(
        '/v1/lembretes',
        filtros,
      )

    return response.data
  }
}
