import type { CriarEventoPayload, CriarEvidenciaPayload } from '@/features/evento/types'
import type { ExpedicaoListItem } from '@/features/expedition/types'
import type { CriarLembretePayload } from '@/features/lembrete/types'

/**
 * Contratos de dados da camada offline-first do aplicativo.
 *
 * Como funciona na prática:
 * 1. Tudo o que o usuário cria sem internet (ou antes de sincronizar) vira uma pendência
 *    com `local_id` (UUID gerado no aparelho) e `seq` (ordem local crescente).
 * 2. Essas pendências são gravadas em disco pela `OfflineStore` (`pendencias.json`) e
 *    combinadas com o cache da API por `mesclagem.ts` para aparecer nas telas imediatamente.
 * 3. `CacheExpedicoes` e `MetaOffline` organizam o que já foi baixado do servidor e
 *    registram as datas da última baixa e da última sincronização completa.
 */

/**
 * Situação de um item na fila de envio local:
 * - `pending`: ainda não subiu para a API.
 * - `error`: a API recusou o envio (permanece na fila com a mensagem em `erro` até o usuário corrigir/reenviar).
 * - `sent`: já está na API e aguarda a próxima baixa de dados para entrar no cache e sair da fila.
 */
export type StatusPendencia = 'pending' | 'error' | 'sent'

/** Campos comuns a qualquer item armazenado na fila offline do aparelho. */
interface PendenciaBase {
  /** Identificador único gerado no celular; também é enviado como `client_uuid` para evitar duplicatas na API. */
  local_id: string
  /** Número crescente do aparelho; vira o `id` negativo na tela até receber o `id` definitivo da API. */
  seq: number
  /** Estado atual do item na fila de sincronização. */
  status: StatusPendencia
  /** Mensagem de erro retornada pela API ou pela camada de rede quando `status === 'error'`. */
  erro?: string
  /** Data/hora ISO em que a pendência foi criada no aparelho. */
  criado_em: string
  /** ID definitivo atribuído pelo servidor após o envio bem-sucedido (antes de limpar a fila). */
  remote_id?: number
}

/** Evento de expedição (coleta ou diário de campo) criado offline aguardando envio. */
export interface EventoPendente extends PendenciaBase {
  /** ID da expedição à qual o evento pertence. */
  expedicao_id: number
  /** Dados do formulário prontos para serem enviados ao endpoint de criação de eventos. */
  payload: CriarEventoPayload
}

/**
 * Referência ao registro pai de uma mídia pendente.
 * O alvo pode ainda não existir na API: nesse caso só possui `evento_local_id` ou
 * `lembrete_local_id`, e o envio espera o pai subir primeiro para descobrir o ID remoto.
 */
export type AlvoMidia =
  | { tipo: 'evento'; expedicao_id: number; evento_id?: number; evento_local_id?: string }
  | { tipo: 'lembrete'; lembrete_id?: number; lembrete_local_id?: string }

/** Arquivo de evidência (foto ou áudio) guardado na fila offline aguardando upload. */
export interface MidiaPendente extends PendenciaBase {
  /** Identifica se a mídia pertence a um evento ou a um lembrete (local ou já remoto). */
  alvo: AlvoMidia
  /** Metadados e arquivo local; `arquivo.uri` aponta para a cópia segura na pasta do app (`file://`). */
  payload: CriarEvidenciaPayload
}

/** Lembrete de campo criado offline aguardando envio para a API. */
export interface LembretePendente extends PendenciaBase {
  /** Dados preenchidos no formulário de lembrete. */
  payload: CriarLembretePayload
}

/** Estrutura completa do arquivo `pendencias.json` mantido para o usuário logado. */
export interface Pendencias {
  /** Próximo número sequencial disponível para gerar IDs negativos temporários no aparelho. */
  proximo_seq: number
  /** Fila de eventos (coletas e diários) criados localmente. */
  eventos: EventoPendente[]
  /** Fila de fotos e áudios vinculados a eventos ou lembretes. */
  midias: MidiaPendente[]
  /** Fila de lembretes criados localmente. */
  lembretes: LembretePendente[]
}

/** Índice local das expedições baixadas da API para consulta sem internet. */
export interface CacheExpedicoes {
  /** Todas as expedições visíveis na listagem geral. */
  itens: ExpedicaoListItem[]
  /** IDs das expedições das quais o usuário participa (exibidas na Home). */
  minhas: number[]
  /** IDs das expedições cujos detalhes e registros já foram baixados para uso offline. */
  detalhadas: number[]
}

/** Metadados de controle temporal das sincronizações realizadas no aparelho. */
export interface MetaOffline {
  /** Data/hora ISO da última sincronização completa (envio + baixa), ou `null` se nunca ocorreu. */
  ultima_sincronizacao: string | null
  /** Data/hora ISO da última baixa de dados da API, ou `null` antes do primeiro download. */
  ultima_baixa: string | null
}
