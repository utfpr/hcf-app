import type { SyncStatus } from '@/features/sync/types';

/**
 * Tipos de dados usados na tela inicial (`HomeScreen`) e nos componentes de listagem.
 *
 * Como funciona na prática:
 * - Os dados brutos da API/cache local (`ExpedicaoListItem`) são transformados por `mapExpeditions.ts`
 *   no formato `Expedition` definido aqui, já pronto para exibição nos cards da interface.
 * - Conecta-se com `features/sync/types` (para o indicador de sincronização offline) e com os
 *   componentes `ExpeditionCard`, `ActiveExpeditionsList` e `CollapsibleExpeditionSection`.
 */

/** Situação temporal de uma expedição calculada a partir das datas de início e fim. */
export type ExpeditionStatus = 'Em andamento' | 'Planejada' | 'Finalizada';

/** Reexportado aqui para que os componentes da Home importem tudo de um único lugar. */
export type { SyncStatus };

/** Modelo simplificado usado para exibir uma expedição nos cards da Home e da listagem. */
export interface Expedition {
  /** Identificador único da expedição convertido para string (usado como `key` e parâmetro de rota). */
  id: string;
  /** Nome ou descrição resumida da expedição. */
  name: string;
  /** Data de início já formatada para exibição (`DD/MM/AAAA`). */
  date: string;
  /** Cidade e estado formatados (ou mensagem padrão quando não informado). */
  location: string;
  /** Estado atual da expedição em relação à data de hoje. */
  status: ExpeditionStatus;
  /** Estado de sincronização offline dos dados desta expedição (opcional; padrão `'synced'`). */
  syncStatus?: SyncStatus;
}