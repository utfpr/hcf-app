import type { ExpedicaoListItem } from '@/features/expedition/types';

import { Expedition, ExpeditionStatus, SyncStatus } from './types';

/**
 * Funções puras de mapeamento e agrupamento das expedições exibidas na Home.
 *
 * Como funciona na prática:
 * 1. Recebe os itens crus vindos do cache local / API (`ExpedicaoListItem`).
 * 2. Converte datas locais (`toApiDate`) e compara com o dia atual (`getStatus`) sem sofrer
 *    deslocamentos de fuso horário.
 * 3. Formata título, data e cidade/UF (`toExpedition`) para o card visual (`Expedition`).
 * 4. Separa tudo em três listas ordenadas (`splitExpeditions`): ativas, futuras e histórico.
 *
 * Conecta-se com `useHomeExpeditions` (consumido por `HomeScreen` e `SyncScreen`) e com `ExpeditionCard`.
 */

/** Agrupamento das expedições exibidas nas três seções da tela inicial (`HomeScreen`). */
export interface HomeExpeditions {
  /** Expedições que estão acontecendo na data de hoje. */
  active: Expedition[];
  /** Expedições cuja data de início ainda vai chegar. */
  future: Expedition[];
  /** Expedições cuja data de término já passou. */
  history: Expedition[];
}

/**
 * Converte um `Date` para string local no formato da API (`YYYY-MM-DD`).
 *
 * Montamos a string manualmente com ano/mês/dia locais em vez de usar `toISOString()`,
 * porque `toISOString()` converte para UTC e poderia mudar o dia em fusos como o do Brasil.
 */
export function toApiDate(date: Date): string {
  // `getMonth()` começa em 0 (janeiro = 0), por isso somamos 1; `padStart` garante 2 dígitos
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Formata uma data da API (`YYYY-MM-DD`) para o padrão brasileiro (`DD/MM/AAAA`).
 *
 * A API devolve só a data (ou ISO com prefixo de 10 caracteres), então manipulamos
 * diretamente como texto sem criar um `Date`, evitando deslocamentos de fuso horário.
 */
function formatDate(apiDate: string): string {
  const [year, month, day] = apiDate.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Determina o status da expedição comparando suas datas com a data de hoje (`today`).
 *
 * Como as datas estão no formato `YYYY-MM-DD`, a comparação alfabética de strings
 * equivale exatamente à ordem cronológica.
 */
export function getStatus(item: ExpedicaoListItem, today: string): ExpeditionStatus {
  if (item.data_fim < today) {
    return 'Finalizada';
  }
  if (item.data_inicio > today) {
    return 'Planejada';
  }
  return 'Em andamento';
}

/** Monta o texto de localização do card (`Cidade – UF` ou fallback amigável). */
function formatLocation(item: ExpedicaoListItem): string {
  if (item.cidade_nome && item.estado_sigla) {
    return `${item.cidade_nome} – ${item.estado_sigla}`;
  }
  return item.cidade_nome ?? 'Local não informado';
}

/** Converte o item vindo da API/cache local para o formato esperado pelo `ExpeditionCard`. */
export function toExpedition(item: ExpedicaoListItem, today: string, syncStatus?: SyncStatus): Expedition {
  return {
    id: String(item.id),
    // Se a descrição vier vazia ou só com espaços, usa um título padrão com o ID
    name: item.descricao?.trim() || `Expedição #${item.id}`,
    date: formatDate(item.data_inicio),
    location: formatLocation(item),
    status: getStatus(item, today),
    syncStatus,
  };
}

/**
 * Separa a lista de expedições em três grupos ordenados para a Home:
 * - Ativas: em andamento hoje, da que começou primeiro para a mais nova.
 * - Futuras: ainda não começaram (planejadas), da mais próxima para a mais distante.
 * - Histórico: já terminaram, da que terminou mais recentemente para a mais antiga.
 *
 * Também permite informar `syncStatusDe` para anexar o indicador de sincronização offline em cada card.
 */
export function splitExpeditions(
  items: ExpedicaoListItem[],
  today: string,
  syncStatusDe?: (expedicaoId: number) => SyncStatus,
): HomeExpeditions {
  // Comparador crescente pela data de início (`YYYY-MM-DD`)
  const porInicio = (a: ExpedicaoListItem, b: ExpedicaoListItem) => a.data_inicio.localeCompare(b.data_inicio);

  // Ativas: começaram hoje ou antes e ainda não terminaram
  const active = items
    .filter(item => item.data_inicio <= today && item.data_fim >= today)
    .sort(porInicio);

  // Futuras: data de início estritamente depois de hoje
  const future = items
    .filter(item => item.data_inicio > today)
    .sort(porInicio);

  // Histórico: data de término estritamente anterior a hoje
  const history = items
    .filter(item => item.data_fim < today)
    // Ordem decrescente (`b` comparado com `a`) para mostrar no topo o que acabou há menos tempo
    .sort((a, b) => b.data_fim.localeCompare(a.data_fim));

  // Converte cada item cru para o modelo de card, anexando o status offline quando fornecido
  const paraCard = (item: ExpedicaoListItem) => toExpedition(item, today, syncStatusDe?.(item.id));

  return {
    active: active.map(paraCard),
    future: future.map(paraCard),
    history: history.map(paraCard),
  };
}
