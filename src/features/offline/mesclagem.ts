import type { Evidencia, FichaColeta, FichaComum, RegistroExpedicao } from '@/features/evento/types'
import type { Lembrete } from '@/features/lembrete/types'
import type { SyncStatus } from '@/features/sync/types'

import type {
  EventoPendente,
  LembretePendente,
  MidiaPendente,
  Pendencias,
  StatusPendencia,
} from './types'

/**
 * Funções puras de mesclagem entre o cache baixado da API e as pendências locais.
 *
 * Como funciona na prática:
 * 1. As telas do app leem os dados remotos em cache e combinam com o que ainda está na
 *    fila offline (`pendencias.json`) sem duplicar itens já confirmados pelo `client_uuid`.
 * 2. Itens locais recebem IDs negativos (`-seq`) até ganharem um ID real da API.
 * 3. Coletas com o mesmo `numero_coleta` são unificadas em um único card, mantendo as
 *    evidências agrupadas e propagando sempre o pior `syncStatus` (`error > pending > synced`).
 */

// Lista completa de campos botânicos compartilhados entre lembretes e fichas de coleta
const CAMPOS_FICHA: Array<keyof FichaComum> = [
  'familia', 'nome_popular', 'nome_cientifico', 'municipio', 'estado', 'referencia_local',
  'tipo_vegetacao', 'solo', 'relevo', 'substrato', 'tronco_com_casca', 'associacoes',
  'folhas', 'habito', 'frutos', 'flores', 'luminosidade',
]

// Campos adicionais exclusivos de uma coleta botânica
const CAMPOS_FICHA_COLETA: Array<keyof FichaColeta> = [
  ...CAMPOS_FICHA, 'altura', 'exsudado', 'flores_cor_calice', 'flores_cor_corola',
]

// Ordem de gravidade usada por `piorStatus` para resumir o estado de cards e expedições
const PESO: Record<SyncStatus, number> = { synced: 0, syncing: 1, pending: 2, error: 3 }

/** Converte o status interno da fila offline (`'sent'`) para o status visual da UI (`'synced'`). */
export function syncStatusDe(status: StatusPendencia): SyncStatus {
  if (status === 'sent') return 'synced'
  return status
}

/** O pior status vence: erro > pendente > sincronizado */
export function piorStatus(statuses: SyncStatus[]): SyncStatus {
  return statuses.reduce<SyncStatus>((pior, atual) => (PESO[atual] > PESO[pior] ? atual : pior), 'synced')
}

// Preenche com `null` os campos opcionais não informados no payload para manter o mesmo formato vindo da API
function fichaCompleta<T>(
  parcial: Partial<Record<keyof T, string | null>> | undefined,
  campos: Array<keyof T>,
): T | null {
  if (!parcial) return null
  return Object.fromEntries(campos.map(campo => [campo, parcial[campo] ?? null])) as T
}

// Adapta uma mídia ainda na fila local para o formato `Evidencia` exibido nos cards e galerias
function midiaParaEvidencia(midia: MidiaPendente, eventoId: number): Evidencia {
  return {
    id: -midia.seq,
    evento_id: eventoId,
    nome: midia.payload.nome,
    arquivo: midia.payload.arquivo.name,
    mime_type: midia.payload.arquivo.type,
    tamanho: 0,
    data_captura: midia.payload.data_captura,
    created_at: midia.criado_em,
    updated_at: midia.criado_em,
    created_by: null,
    updated_by: null,
    client_uuid: midia.local_id,
    url: midia.payload.arquivo.uri,
    syncStatus: syncStatusDe(midia.status),
  }
}

// Busca na fila todas as mídias vinculadas a um evento, seja pelo ID da API ou pelo `local_id`
function midiasDoEvento(pendencias: Pendencias, evento: { id?: number; local_id?: string }): MidiaPendente[] {
  return pendencias.midias.filter(midia => midia.alvo.tipo === 'evento' && (
    (evento.id !== undefined && midia.alvo.evento_id === evento.id)
    || (evento.local_id !== undefined && midia.alvo.evento_local_id === evento.local_id)
  ))
}

// Constrói um `RegistroExpedicao` a partir de um evento ainda não baixado do cache
function eventoParaRegistro(evento: EventoPendente, midias: MidiaPendente[]): RegistroExpedicao {
  const id = evento.remote_id ?? -evento.seq
  const evidencias = midias.map(midia => midiaParaEvidencia(midia, id))
  return {
    id,
    expedicao_id: evento.expedicao_id,
    tipo: evento.payload.tipo,
    data_captura: evento.payload.data_captura,
    latitude: evento.payload.latitude ?? null,
    longitude: evento.payload.longitude ?? null,
    altitude: evento.payload.altitude ?? null,
    observacoes: evento.payload.observacoes ?? null,
    coleta: evento.payload.tipo === 'COLETA' ? fichaCompleta<FichaColeta>(evento.payload.coleta, CAMPOS_FICHA_COLETA) : null,
    numero_coleta: evento.payload.numero_coleta ?? null,
    created_at: evento.criado_em,
    updated_at: evento.criado_em,
    created_by: null,
    updated_by: null,
    client_uuid: evento.local_id,
    local_id: evento.local_id,
    syncStatus: piorStatus([syncStatusDe(evento.status), ...evidencias.map(e => e.syncStatus ?? 'synced')]),
    evidencias,
  }
}

/**
 * Registros da expedição para a tela: o que veio da API mais o que ainda está
 * no aparelho. O que já subiu e já voltou na baixa (mesmo client_uuid) aparece uma vez só.
 */
export function mesclarRegistros(
  cache: RegistroExpedicao[],
  pendencias: Pendencias,
  expedicaoId: number,
): RegistroExpedicao[] {
  // Índice de UUIDs já presentes no cache para deduplicar eventos e evidências enviados
  const uuidsNoCache = new Set<string>()
  cache.forEach(registro => {
    if (registro.client_uuid) uuidsNoCache.add(registro.client_uuid)
    registro.evidencias.forEach(evidencia => {
      if (evidencia.client_uuid) uuidsNoCache.add(evidencia.client_uuid)
    })
  })

  // Para registros já vindos da API, anexa apenas as mídias locais que ainda não voltaram na baixa
  const remotos = cache.map(registro => {
    const midias = midiasDoEvento(pendencias, { id: registro.id })
      .filter(midia => !uuidsNoCache.has(midia.local_id))
    if (midias.length === 0) return { ...registro, syncStatus: 'synced' as const }

    const novas = midias.map(midia => midiaParaEvidencia(midia, registro.id))
    return {
      ...registro,
      evidencias: [...registro.evidencias, ...novas],
      syncStatus: piorStatus(novas.map(e => e.syncStatus ?? 'synced')),
    }
  })

  // Eventos criados no aparelho que ainda não apareceram no cache da API
  const locais = pendencias.eventos
    .filter(evento => evento.expedicao_id === expedicaoId && !uuidsNoCache.has(evento.local_id))
    .map(evento => eventoParaRegistro(
      evento,
      midiasDoEvento(pendencias, { id: evento.remote_id, local_id: evento.local_id })
        .filter(midia => !uuidsNoCache.has(midia.local_id)),
    ))

  // Agrupa coletas de mesmo número e ordena da captura mais recente para a mais antiga
  return juntarPorNumero([...locais, ...remotos])
    .sort((a, b) => b.data_captura.localeCompare(a.data_captura))
}

/** Extrai o número da coleta normalizado (sem espaços extras), ou `null` para diários e vazios. */
export function numeroDaColeta(registro: Pick<RegistroExpedicao, 'tipo' | 'numero_coleta'>): string | null {
  if (registro.tipo !== 'COLETA') return null
  return registro.numero_coleta?.trim() || null
}

/**
 * Coletas com o mesmo número são a mesma coleta física (registrada por várias
 * pessoas): viram um card só, como a API faz ao sincronizar. A base é a que já
 * está na API (se houver); as evidências de todas ficam juntas, em ordem de captura.
 */
function juntarPorNumero(registros: RegistroExpedicao[]): RegistroExpedicao[] {
  const grupos = new Map<string, RegistroExpedicao[]>()
  const avulsos: RegistroExpedicao[] = []

  registros.forEach(registro => {
    const numero = numeroDaColeta(registro)
    if (!numero) {
      avulsos.push(registro)
      return
    }
    grupos.set(numero, [...(grupos.get(numero) ?? []), registro])
  })

  const juntados = [...grupos.values()].map(grupo => {
    if (grupo.length === 1) return grupo[0]

    // Prioriza o registro já existente na API (id positivo) como dados principais do card
    const base = grupo.find(registro => registro.id > 0) ?? grupo[0]
    const evidencias = grupo
      .flatMap(registro => registro.evidencias)
      .sort((a, b) => a.data_captura.localeCompare(b.data_captura))
    // Mantém a data de captura mais antiga entre os registros agrupados
    const dataCaptura = grupo
      .map(registro => registro.data_captura)
      .reduce((menor, atual) => (atual < menor ? atual : menor))

    return {
      ...base,
      data_captura: dataCaptura,
      evidencias,
      syncStatus: piorStatus(grupo.map(registro => registro.syncStatus ?? 'synced')),
    }
  })

  return [...avulsos, ...juntados]
}

/** Já existe coleta com esse número na expedição (na API ou só no aparelho)? */
export function existeColetaComNumero(registros: RegistroExpedicao[], numero: string): boolean {
  const procurado = numero.trim()
  return procurado !== '' && registros.some(registro => numeroDaColeta(registro) === procurado)
}

/**
 * Número sugerido para a próxima coleta: a contagem é por expedição e segue o
 * maior número já usado (na API ou só no aparelho). Números que não são
 * inteiros (ex.: "12A") não entram na conta.
 */
export function proximoNumeroColeta(registros: RegistroExpedicao[]): string {
  const maior = registros
    .map(numeroDaColeta)
    .filter((numero): numero is string => numero !== null && /^\d+$/.test(numero))
    .reduce((atual, numero) => Math.max(atual, Number(numero)), 0)
  return String(maior + 1)
}

/** Status do card da expedição: só conta o que ainda não subiu */
export function statusDaExpedicao(pendencias: Pendencias, expedicaoId: number): SyncStatus {
  const eventos = pendencias.eventos.filter(evento => evento.expedicao_id === expedicaoId)
  const midias = pendencias.midias.filter(midia => midia.alvo.tipo === 'evento' && midia.alvo.expedicao_id === expedicaoId)
  return piorStatus([...eventos, ...midias].map(item => syncStatusDe(item.status)))
}

// Converte um lembrete da fila local para o modelo completo `Lembrete` usado pelas telas
function lembretePendenteParaLembrete(lembrete: LembretePendente, midias: MidiaPendente[]): Lembrete {
  const ficha = fichaCompleta<FichaComum>(lembrete.payload, CAMPOS_FICHA) as FichaComum
  return {
    ...ficha,
    id: lembrete.remote_id ?? -lembrete.seq,
    data_coleta: lembrete.payload.data_coleta,
    local_coleta: lembrete.payload.local_coleta,
    descricao: lembrete.payload.descricao ?? null,
    latitude: lembrete.payload.latitude ?? null,
    longitude: lembrete.payload.longitude ?? null,
    evidencias: midias.map((midia, indice) => ({
      id: -(indice + 1),
      nome: midia.payload.nome,
      url: midia.payload.arquivo.uri,
    })),
    expedicao_id: lembrete.payload.expedicao_id ?? null,
    created_at: lembrete.criado_em,
    updated_at: lembrete.criado_em,
    created_by: null,
    updated_by: null,
    client_uuid: lembrete.local_id,
    syncStatus: piorStatus([syncStatusDe(lembrete.status), ...midias.map(midia => syncStatusDe(midia.status))]),
  }
}

/** Lembretes da API mais os que ainda estão no aparelho */
export function mesclarLembretes(cache: Lembrete[], pendencias: Pendencias): Lembrete[] {
  // Evita duplicar lembretes que já retornaram da API na última baixa
  const uuidsNoCache = new Set(cache.map(lembrete => lembrete.client_uuid).filter(Boolean))

  const midiasDe = (lembrete: { id?: number; local_id?: string }) => pendencias.midias.filter(midia => (
    midia.alvo.tipo === 'lembrete' && (
      (lembrete.id !== undefined && midia.alvo.lembrete_id === lembrete.id)
      || (lembrete.local_id !== undefined && midia.alvo.lembrete_local_id === lembrete.local_id)
    )
  ))

  // Lembretes já no cache herdam eventual status de erro/pendência de mídias recém-anexadas localmente
  const remotos = cache.map(lembrete => ({
    ...lembrete,
    syncStatus: piorStatus(midiasDe({ id: lembrete.id }).map(midia => syncStatusDe(midia.status))),
  }))

  // Lembretes criados localmente que ainda não constam no cache remoto
  const locais = pendencias.lembretes
    .filter(lembrete => !uuidsNoCache.has(lembrete.local_id))
    .map(lembrete => lembretePendenteParaLembrete(
      lembrete,
      midiasDe({ id: lembrete.remote_id, local_id: lembrete.local_id }),
    ))

  return [...locais, ...remotos]
}
