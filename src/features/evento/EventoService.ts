import type { Paginacao } from '@/features/expedition/types'
import type { HttpClient } from '@/libraries/http/HttpClient'

import { montarFormEvidencia } from './formEvidencia'
import type {
  CriarEventoPayload,
  CriarEvidenciaPayload,
  Evento,
  Evidencia,
  RegistroExpedicao,
} from './types'

import type { Paginacao } from '@/features/expedition/types'
import type { HttpClient } from '@/libraries/http/HttpClient'

import { montarFormEvidencia } from './formEvidencia'
import type {
  CriarEventoPayload,
  CriarEvidenciaPayload,
  Evento,
  Evidencia,
  RegistroExpedicao,
} from './types'

/**
 * Serviço HTTP responsável por conversar com os endpoints de eventos e evidências da API.
 *
 * Papel no app:
 * - Usado tanto pelos hooks de leitura (`useRegistrosExpedicao`) quanto pelo motor de
 *   sincronização offline ao enviar eventos e anexos pendentes para o servidor.
 * - Encapsula a criação, listagem, exclusão e upload multipart de evidências, além de
 *   operações compostas com rollback/controle parcial (`registrar` e `adicionarEvidencias`).
 */

// A tela de detalhes mostra todos os registros de uma vez; acima disso será preciso paginar
const LIMITE_REGISTROS = 100

/** Resultado de um registro completo salvo na API (evento criado + evidências enviadas). */
export interface RegistroSalvo {
  /** Evento criado no servidor. */
  evento: Evento
  /** Lista de evidências efetivamente enviadas e associadas ao evento. */
  evidencias: Evidencia[]
}

/**
 * Cliente de serviço para operações de `Evento` e `Evidencia` sobre um `HttpClient` injetado.
 */
export class EventoService {
  constructor(private readonly httpClient: HttpClient) {}

  /** Cria um novo evento (`DIARIO` ou `COLETA`) vinculado à expedição informada. */
  async criar(expedicaoId: number, payload: CriarEventoPayload): Promise<Evento> {
    const response = await this.httpClient.post<Evento>(
      `/v1/expedicoes/${expedicaoId}/eventos`,
      payload,
    )
    return response.data
  }

  /** Lista os eventos de uma expedição (paginado até `LIMITE_REGISTROS`). */
  async listar(expedicaoId: number): Promise<Paginacao<Evento>> {
    const response = await this.httpClient.get<Paginacao<Evento>>(
      `/v1/expedicoes/${expedicaoId}/eventos`,
      { limite: LIMITE_REGISTROS },
    )
    return response.data
  }

  /** Busca todas as evidências já enviadas para um evento específico. */
  async listarEvidencias(eventoId: number): Promise<Evidencia[]> {
    const response = await this.httpClient.get<Evidencia[]>(`/v1/eventos/${eventoId}/evidencias`)
    return response.data
  }

  // Eventos da expedição (mais recentes primeiro) com as evidências de cada um
  /**
   * Busca todos os eventos da expedição e carrega em paralelo as evidências de cada um,
   * retornando objetos `RegistroExpedicao` prontos para exibição.
   */
  async listarRegistros(expedicaoId: number): Promise<RegistroExpedicao[]> {
    const { itens } = await this.listar(expedicaoId)
    return Promise.all(
      itens.map(async evento => ({
        ...evento,
        evidencias: await this.listarEvidencias(evento.id),
      })),
    )
  }

  /** Remove um evento no servidor pelo seu ID (usado também no rollback em caso de falha no upload). */
  async excluir(eventoId: number): Promise<void> {
    await this.httpClient.delete<void>(`/v1/eventos/${eventoId}`)
  }

  /** Envia uma única evidência como `multipart/form-data` para o evento especificado. */
  async enviarEvidencia(eventoId: number, payload: CriarEvidenciaPayload): Promise<Evidencia> {
    const response = await this.httpClient.postForm<Evidencia>(
      `/v1/eventos/${eventoId}/evidencias`,
      montarFormEvidencia(payload),
    )
    return response.data
  }

  // Cria o evento e envia as evidências dele. Se algum envio falhar, o evento
  // é removido (junto com as evidências já enviadas) para que tentar de novo
  // não gere um registro duplicado.
  /**
   * Fluxo atômico de criação: primeiro cria o evento e depois envia cada evidência em sequência.
   * Caso qualquer upload falhe, tenta excluir o evento recém-criado antes de relançar o erro,
   * evitando registros incompletos ou duplicados quando o usuário/sync tentar novamente.
   */
  async registrar(
    expedicaoId: number,
    payload: CriarEventoPayload,
    evidencias: CriarEvidenciaPayload[],
  ): Promise<RegistroSalvo> {
    const evento = await this.criar(expedicaoId, payload)

    try {
      const enviadas: Evidencia[] = []
      // Envia uma evidência por vez para evitar sobrecarga de uploads simultâneos no aparelho
      for (const evidencia of evidencias) {
        enviadas.push(await this.enviarEvidencia(evento.id, evidencia))
      }
      return { evento, evidencias: enviadas }
    } catch (error) {
      // Rollback silencioso: se o DELETE falhar também, preserva o erro original do upload
      await this.excluir(evento.id).catch(() => {})
      throw error
    }
  }

  // Anexa evidências a um evento que já existe. Diferente do registrar(), nunca
  // exclui o evento se um envio falhar: ele já tem dados salvos. O callback avisa
  // cada envio concluído, para a tela não reenviar essas evidências numa nova tentativa.
  /**
   * Envia uma lista de novas evidências para um evento já existente na API.
   * Ao contrário de `registrar`, nunca apaga o evento em caso de erro e notifica
   * o índice de cada envio bem-sucedido via `onEnviada` para permitir retomada parcial.
   */
  async adicionarEvidencias(
    eventoId: number,
    evidencias: CriarEvidenciaPayload[],
    onEnviada?: (indice: number) => void,
  ): Promise<Evidencia[]> {
    const enviadas: Evidencia[] = []
    for (let i = 0; i < evidencias.length; i++) {
      enviadas.push(await this.enviarEvidencia(eventoId, evidencias[i]))
      onEnviada?.(i)
    }
    return enviadas
  }
}
