import { montarFormEvidencia } from '@/features/evento/formEvidencia'
import type { CriarEvidenciaPayload } from '@/features/evento/types'
import type { HttpClient } from '@/libraries/http/HttpClient'

import type { CriarLembretePayload, Lembrete, LembreteEvidencia } from './types'

/**
 * Serviço HTTP responsável pelas operações de escrita de lembretes na API
 * (`/v1/lembretes`).
 *
 * Como funciona na prática:
 * - Utilizado principalmente pelo fluxo de sincronização offline ao enviar
 *   lembretes e suas fotos pendentes para o servidor.
 * - Expõe métodos individuais (`criar`, `excluir`, `enviarEvidencia`) e o
 *   fluxo atômico `registrar`, que faz rollback caso alguma foto falhe no envio.
 */

/** Resultado retornado por `LembreteService.registrar` após salvar o lembrete e suas fotos. */
export interface LembreteSalvo {
  /** Lembrete recém-criado devolvido pelo servidor (já com `id` definitivo). */
  lembrete: Lembrete
  /** Lista de evidências (fotos) enviadas e associadas ao lembrete. */
  evidencias: LembreteEvidencia[]
}

/**
 * Encapsula as chamadas HTTP de criação, exclusão e upload de evidências de lembretes.
 */
export class LembreteService {
  /** Recebe uma instância de `HttpClient` por injeção de dependência para facilitar testes. */
  constructor(private readonly httpClient: HttpClient) {}

  /** Cria um novo lembrete na API (`POST /v1/lembretes`) e retorna a entidade salva. */
  async criar(payload: CriarLembretePayload): Promise<Lembrete> {
    const response = await this.httpClient.post<Lembrete>('/v1/lembretes', payload)
    return response.data
  }

  /** Remove um lembrete pelo ID (`DELETE /v1/lembretes/:id`). Usado também como rollback. */
  async excluir(lembreteId: number): Promise<void> {
    await this.httpClient.delete<void>(`/v1/lembretes/${lembreteId}`)
  }

  /**
   * Envia uma foto de evidência via `multipart/form-data` para o lembrete informado,
   * usando `montarFormEvidencia` para montar o `FormData`.
   */
  async enviarEvidencia(lembreteId: number, payload: CriarEvidenciaPayload): Promise<LembreteEvidencia> {
    const response = await this.httpClient.postForm<LembreteEvidencia>(
      `/v1/lembretes/${lembreteId}/evidencias`,
      montarFormEvidencia(payload),
    )
    return response.data
  }

  /**
   * Cria o lembrete e envia a multimídia dele em sequência.
   *
   * Regra de consistência: se algum envio de foto falhar, o lembrete recém-criado
   * é excluído (junto com as evidências já enviadas) para que uma nova tentativa
   * de sincronização não gere um lembrete duplicado no servidor.
   */
  async registrar(
    payload: CriarLembretePayload,
    evidencias: CriarEvidenciaPayload[],
  ): Promise<LembreteSalvo> {
    const lembrete = await this.criar(payload)

    try {
      // Envia cada evidência sequencialmente para evitar sobrecarga de uploads simultâneos
      const enviadas: LembreteEvidencia[] = []
      for (const evidencia of evidencias) {
        enviadas.push(await this.enviarEvidencia(lembrete.id, evidencia))
      }
      return { lembrete, evidencias: enviadas }
    } catch (error) {
      // Tenta desfazer o lembrete criado; silencia falha no rollback para preservar o erro original
      await this.excluir(lembrete.id).catch(() => {})
      throw error
    }
  }
}
