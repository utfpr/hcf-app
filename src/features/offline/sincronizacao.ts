import type { ProgressoEnvio, ResultadoEnvio, SyncService } from '@/features/sync/SyncService'

import type { OfflineStore } from './OfflineStore'

/**
 * Orquestração do ciclo de sincronização (envio de pendências + baixa de dados da API).
 *
 * Como funciona na prática:
 * 1. Primeiro envia as pendências locais (`sync.enviar`), podendo filtrar por uma expedição
 *    específica (`expedicaoId`) e reportando o progresso item a item via `onProgresso`.
 * 2. Se `semBaixar` não estiver ativo, baixa os dados atualizados do servidor (`sync.baixar`),
 *    limpa da fila o que já voltou no cache (`sync.limparEnviados`) e, no envio geral,
 *    atualiza também a taxonomia para o autocompletar.
 * 3. Toda a operação grava em silêncio e o `finally` garante que a UI receba um único
 *    `avisarMudanca()` e limpe o progresso, mesmo se ocorrer erro ou queda de conexão no meio.
 */

/** Opções para restringir o escopo da sincronização acionada pelo usuário. */
export interface FiltroSincronizacao {
  /** Quando informado, sincroniza apenas as pendências dessa expedição. */
  expedicaoId?: number
  /** Quando `true`, apenas envia os itens locais sem baixar novidades da API (botão "Enviar tudo"). */
  semBaixar?: boolean
}

/** Dependências injetadas para facilitar a execução pelo `OfflineContext` e os testes unitários. */
export interface DependenciasSincronizacao {
  /** Serviço responsável pelas chamadas HTTP de envio, download e limpeza da fila. */
  sync: Pick<SyncService, 'enviar' | 'baixar' | 'limparEnviados'>
  /** Acesso mínimo à store para gravar o horário da sincronização e notificar as telas. */
  store: Pick<OfflineStore, 'atualizarMeta' | 'avisarMudanca'>
  /** Atualiza o catálogo local de famílias botânicas usado no autocompletar. */
  importarTaxonomia: () => Promise<void>
}

/**
 * Envia o que está no aparelho e baixa o que mudou na API. Tudo é gravado em
 * silêncio e as telas releem uma vez só, no fim (também se falhar no meio, para
 * mostrar o que chegou a subir). Avisar a cada gravação fazia a tela de detalhes
 * piscar: cada item enviado disparava duas releituras de todas as queries.
 */
export async function executarSincronizacao(
  { sync, store, importarTaxonomia }: DependenciasSincronizacao,
  filtro: FiltroSincronizacao,
  onProgresso: (progresso: ProgressoEnvio | null) => void,
): Promise<{ envio: ResultadoEnvio; agora: string }> {
  try {
    // Etapa 1: envia pendências da fila (ou só da expedição filtrada) atualizando o contador de progresso
    const envio = await sync.enviar({ expedicaoId: filtro.expedicaoId }, onProgresso)
    // Sem baixar, o que subiu fica marcado como enviado (✓) até a próxima baixa
    if (!filtro.semBaixar) {
      // Etapa 2: traz as atualizações do servidor e remove da fila o que já consta no cache
      await sync.baixar()
      await sync.limparEnviados()
      // "Sincronizar tudo": manda tudo e puxa tudo, inclusive a taxonomia
      if (filtro.expedicaoId === undefined) await importarTaxonomia()
    }

    // Atualiza o horário da sincronização sem disparar revalidação antes do `finally`
    const agora = new Date().toISOString()
    await store.atualizarMeta({ ultima_sincronizacao: agora }, { silencioso: true })
    return { envio, agora }
  } finally {
    // Limpa a barra de progresso e notifica todas as telas uma única vez, com sucesso ou erro
    onProgresso(null)
    store.avisarMudanca()
  }
}
