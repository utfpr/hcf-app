import type { HttpClient } from '@/libraries/http/HttpClient'

import type {
  AtualizarExpedicaoPayload,
  CriarExpedicaoPayload,
  Expedicao,
  ExpedicaoDetalhe,
  ExpedicaoListItem,
  FiltrosExpedicao,
  Paginacao,
} from './types'

/**
 * Serviço de comunicação HTTP com os endpoints de expedições da API (`/v1/expedicoes`).
 *
 * Como funciona na prática:
 * - Recebe uma instância de `HttpClient` por injeção de dependência no construtor,
 *   facilitando o uso tanto no app (via `useContainer`) quanto em testes unitários com mocks.
 * - É utilizado pelos hooks de consulta (`useExpedition`, `useExpeditions`) e pelo
 *   mecanismo de sincronização offline.
 */
export class ExpedicaoService {
  /**
   * @param httpClient Cliente HTTP autenticado usado para fazer as chamadas à API
   */
  constructor(private readonly httpClient: HttpClient) {}

  /**
   * Lista expedições do servidor aplicando filtros e paginação.
   *
   * @param filtros Filtros opcionais de busca, ordenação e página (`GET /v1/expedicoes`)
   * @returns Resposta paginada contendo os itens resumidos e o total encontrado
   */
  async listar(filtros: FiltrosExpedicao = {}): Promise<Paginacao<ExpedicaoListItem>> {
    const response = await this.httpClient.get<Paginacao<ExpedicaoListItem>>(
      '/v1/expedicoes',
      filtros,
    )
    return response.data
  }

  /**
   * Busca os detalhes completos de uma expedição específica (equipe e rotas).
   *
   * @param expedicaoId Identificador numérico da expedição (`GET /v1/expedicoes/:id`)
   * @returns Detalhe completo da expedição com participantes e rotas
   */
  async buscarPorId(expedicaoId: number): Promise<ExpedicaoDetalhe> {
    const response = await this.httpClient.get<ExpedicaoDetalhe>(`/v1/expedicoes/${expedicaoId}`)
    return response.data
  }

  /**
   * Cria uma nova expedição no servidor.
   *
   * @param payload Dados iniciais, participantes e rotas da nova expedição (`POST /v1/expedicoes`)
   * @returns Expedição criada conforme retornada pela API
   */
  async criar(payload: CriarExpedicaoPayload): Promise<Expedicao> {
    const response = await this.httpClient.post<Expedicao>('/v1/expedicoes', payload)
    return response.data
  }

  /**
   * Atualiza os dados básicos de uma expedição existente.
   *
   * @param expedicaoId Identificador da expedição a ser atualizada (`PUT /v1/expedicoes/:id`)
   * @param payload Novos valores da expedição e ID do usuário responsável
   * @returns Expedição atualizada conforme retornada pela API
   */
  async atualizar(expedicaoId: number, payload: AtualizarExpedicaoPayload): Promise<Expedicao> {
    const response = await this.httpClient.put<Expedicao>(
      `/v1/expedicoes/${expedicaoId}`,
      payload,
    )
    return response.data
  }

  /**
   * Remove uma expedição no servidor.
   *
   * @param expedicaoId Identificador da expedição a ser excluída (`DELETE /v1/expedicoes/:id`)
   */
  async excluir(expedicaoId: number): Promise<void> {
    await this.httpClient.delete<void>(`/v1/expedicoes/${expedicaoId}`)
  }
}
