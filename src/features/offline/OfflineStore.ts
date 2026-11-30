import { copyFile, exists, mkdir, unlink } from '@dr.pogodin/react-native-fs'

import type {
  ArquivoLocal,
  CriarEventoPayload,
  CriarEvidenciaPayload,
  RegistroExpedicao,
} from '@/features/evento/types'
import type { ExpedicaoDetalhe } from '@/features/expedition/types'
import type { CriarLembretePayload, Lembrete } from '@/features/lembrete/types'
import { JsonFileStore } from '@/libraries/storage/JsonFileStore'
import { uuid } from '@/libraries/storage/uuid'

import type {
  AlvoMidia,
  CacheExpedicoes,
  EventoPendente,
  LembretePendente,
  MetaOffline,
  MidiaPendente,
  Pendencias,
} from './types'

/**
 * Repositório de persistência local no disco do aparelho para o modo offline-first.
 *
 * Como funciona na prática:
 * 1. Cada usuário autenticado recebe uma pasta isolada (`usuarios/{usuarioId}`) gerenciada
 *    por `JsonFileStore`, permitindo apagar tudo no logout sem afetar outros usuários.
 * 2. Os dados são divididos em: fila de pendências (`pendencias.json`), cache baixado da API
 *    (`cache/*.json`), arquivos de mídia copiados para a pasta privada do app e rascunhos de
 *    formulário (`rascunhos/*.json`).
 * 3. Gravações podem ocorrer em modo `silencioso` durante lotes (como a baixa da API) e
 *    notificar as telas de uma só vez ao final via `avisarMudanca()`, evitando piscadas na UI.
 */

// Caminhos relativos dentro da pasta do usuário no sistema de arquivos
const PENDENCIAS = 'pendencias.json'
const EXPEDICOES = 'cache/expedicoes.json'
const LEMBRETES = 'cache/lembretes.json'
const META = 'meta.json'

// Estruturas padrão usadas quando o arquivo ainda não existe no aparelho
const PENDENCIAS_VAZIAS: Pendencias = { proximo_seq: 1, eventos: [], midias: [], lembretes: [] }
const EXPEDICOES_VAZIAS: CacheExpedicoes = { itens: [], minhas: [], detalhadas: [] }
const META_VAZIA: MetaOffline = { ultima_sincronizacao: null, ultima_baixa: null }

/** Opções para controlar se uma gravação deve notificar imediatamente as telas ouvintes. */
export interface OpcoesGravacao {
  /** Quando `true`, grava sem disparar ouvintes; quem chamou deve avisar depois com `avisarMudanca()`. */
  silencioso?: boolean
}

// Geradores de caminho para arquivos particionados por expedição ou chave de rascunho
const detalheArquivo = (expedicaoId: number) => `cache/expedicao-${expedicaoId}.json`
const rascunhoArquivo = (chave: string) => `rascunhos/${chave}.json`
const registrosArquivo = (expedicaoId: number) => `cache/registros-${expedicaoId}.json`

// As funções do `react-native-fs` esperam caminho puro no disco, sem o prefixo `file://`
function semEsquema(uri: string): string {
  return uri.replace(/^file:\/\//, '')
}

// Extrai a extensão original (ex.: `.jpg`, `.m4a`) para preservar o formato ao copiar a mídia
function extensao(arquivo: ArquivoLocal): string {
  const match = /\.[a-z0-9]+$/i.exec(arquivo.name)
  return match ? match[0].toLowerCase() : ''
}

// Migração transparente em leitura: a API trocou `capturado_em` por `data_captura`,
// então dados salvos antes dessa mudança ainda têm a chave antiga no JSON local
function renomearCapturadoEm<T>(valor: T): T {
  if (Array.isArray(valor)) return valor.map(renomearCapturadoEm) as T
  if (valor === null || typeof valor !== 'object') return valor
  return Object.fromEntries(
    Object.entries(valor).map(([chave, item]) => [
      chave === 'capturado_em' ? 'data_captura' : chave,
      renomearCapturadoEm(item),
    ]),
  ) as T
}

/**
 * Conta quantos itens (eventos, mídias e lembretes) ainda não foram enviados à API.
 * Itens já com status `'sent'` não entram na contagem porque só aguardam a próxima baixa.
 */
export function contarPendentes(pendencias: Pendencias): number {
  return [...pendencias.eventos, ...pendencias.midias, ...pendencias.lembretes]
    .filter(item => item.status !== 'sent')
    .length
}

/**
 * Tudo o que o app guarda do usuário: o que ele criou e ainda não subiu
 * (pendências) e o que veio da API (cache). Uma pasta por usuário, apagada no logout.
 */
export class OfflineStore {
  private readonly arquivos: JsonFileStore

  /** Cria o repositório apontando para a pasta exclusiva do `usuarioId`. */
  constructor(readonly usuarioId: number) {
    this.arquivos = new JsonFileStore(`usuarios/${usuarioId}`)
  }

  /** Registra um ouvinte chamado sempre que houver gravação não silenciosa (ou `avisarMudanca()`). */
  aoMudar(ouvinte: () => void): () => void {
    return this.arquivos.aoMudar(ouvinte)
  }

  /** Um aviso só depois de várias gravações com `silencioso` (ex.: a baixa da API) */
  avisarMudanca(): void {
    this.arquivos.avisar()
  }

  // ---------- Pendências ----------

  /** Lê a fila atual de pendências do usuário, convertendo eventual chave legada `capturado_em`. */
  pendencias(): Promise<Pendencias> {
    return this.arquivos.ler(PENDENCIAS, PENDENCIAS_VAZIAS).then(renomearCapturadoEm)
  }

  /** Atualiza `pendencias.json` de forma atômica aplicando a função `alterar` sobre o estado atual. */
  atualizarPendencias(alterar: (atual: Pendencias) => Pendencias, opcoes?: OpcoesGravacao): Promise<Pendencias> {
    return this.arquivos.atualizar(
      PENDENCIAS,
      PENDENCIAS_VAZIAS,
      atual => alterar(renomearCapturadoEm(atual)),
      opcoes,
    )
  }

  /**
   * Salva um novo evento (coleta ou diário) e suas mídias na fila offline.
   * Primeiro copia os arquivos para a pasta permanente do app e depois grava o evento e
   * as evidências vinculados pelo mesmo `local_id` com números `seq` crescentes.
   */
  async adicionarEvento(
    expedicaoId: number,
    payload: CriarEventoPayload,
    midias: CriarEvidenciaPayload[],
  ): Promise<EventoPendente> {
    // Copia arquivos antes de alterar o JSON para garantir que nenhum item aponte para URI temporária
    const copias = await this.guardarMidias(midias)
    const localId = uuid()
    let evento!: EventoPendente

    await this.atualizarPendencias(atual => {
      let seq = atual.proximo_seq
      evento = {
        local_id: localId,
        seq: seq++,
        status: 'pending',
        criado_em: new Date().toISOString(),
        expedicao_id: expedicaoId,
        payload,
      }
      // Cada mídia aponta para o `evento_local_id`, pois o evento ainda não tem ID na API
      const novasMidias = copias.map(copia => this.novaMidia(
        { tipo: 'evento', expedicao_id: expedicaoId, evento_local_id: localId },
        copia,
        seq++,
      ))
      return {
        ...atual,
        proximo_seq: seq,
        eventos: [...atual.eventos, evento],
        midias: [...atual.midias, ...novasMidias],
      }
    })

    return evento
  }

  /**
   * Adiciona novas evidências (fotos/áudios) à fila offline para um evento ou lembrete
   * já existente (seja ele local ou já sincronizado na API).
   */
  async adicionarMidias(alvo: AlvoMidia, midias: CriarEvidenciaPayload[]): Promise<void> {
    const copias = await this.guardarMidias(midias)

    await this.atualizarPendencias(atual => {
      let seq = atual.proximo_seq
      const novasMidias = copias.map(copia => this.novaMidia(alvo, copia, seq++))
      return { ...atual, proximo_seq: seq, midias: [...atual.midias, ...novasMidias] }
    })
  }

  /**
   * Salva um novo lembrete de campo e suas mídias na fila offline para envio posterior.
   */
  async adicionarLembrete(payload: CriarLembretePayload, midias: CriarEvidenciaPayload[]): Promise<LembretePendente> {
    const copias = await this.guardarMidias(midias)
    const localId = uuid()
    let lembrete!: LembretePendente

    await this.atualizarPendencias(atual => {
      let seq = atual.proximo_seq
      lembrete = {
        local_id: localId,
        seq: seq++,
        status: 'pending',
        criado_em: new Date().toISOString(),
        payload,
      }
      // Mídias ficam atreladas ao `lembrete_local_id` até o lembrete receber `remote_id`
      const novasMidias = copias.map(copia => this.novaMidia(
        { tipo: 'lembrete', lembrete_local_id: localId },
        copia,
        seq++,
      ))
      return {
        ...atual,
        proximo_seq: seq,
        lembretes: [...atual.lembretes, lembrete],
        midias: [...atual.midias, ...novasMidias],
      }
    })

    return lembrete
  }

  // Monta o objeto padrão de mídia pendente com UUID local e status inicial `'pending'`
  private novaMidia(alvo: AlvoMidia, payload: CriarEvidenciaPayload, seq: number): MidiaPendente {
    return {
      local_id: uuid(),
      seq,
      status: 'pending',
      criado_em: new Date().toISOString(),
      alvo,
      payload,
    }
  }

  // ---------- Mídia ----------

  /**
   * Copia cada arquivo para a pasta do app: a câmera, o gravador e o seletor
   * entregam arquivos temporários, que o sistema pode apagar antes da sincronização.
   */
  private async guardarMidias(midias: CriarEvidenciaPayload[]): Promise<CriarEvidenciaPayload[]> {
    const pasta = `${this.arquivos.diretorio}/midia`
    await mkdir(pasta)

    const copias: CriarEvidenciaPayload[] = []
    for (const midia of midias) {
      const destino = `${pasta}/${uuid()}${extensao(midia.arquivo)}`
      await copyFile(semEsquema(midia.arquivo.uri), destino)
      copias.push({ ...midia, arquivo: { ...midia.arquivo, uri: `file://${destino}` } })
    }
    return copias
  }

  /** Verifica se o arquivo local da evidência ainda existe no disco do aparelho. */
  async midiaExiste(arquivo: ArquivoLocal): Promise<boolean> {
    return exists(semEsquema(arquivo.uri))
  }

  /** Remove do disco a cópia local de uma mídia (usado após limpeza de itens já sincronizados). */
  async apagarMidia(arquivo: ArquivoLocal): Promise<void> {
    const caminho = semEsquema(arquivo.uri)
    if (await exists(caminho)) await unlink(caminho)
  }

  // ---------- Cache da API ----------

  /** Lê o índice local de expedições (`cache/expedicoes.json`). */
  lerExpedicoes(): Promise<CacheExpedicoes> {
    return this.arquivos.ler(EXPEDICOES, EXPEDICOES_VAZIAS)
  }

  /** Grava o índice local de expedições baixado da API. */
  gravarExpedicoes(cache: CacheExpedicoes, opcoes?: OpcoesGravacao): Promise<void> {
    return this.arquivos.gravar(EXPEDICOES, cache, opcoes)
  }

  /** Lê os detalhes em cache de uma expedição específica, ou `null` se ainda não foi baixada. */
  lerDetalhe(expedicaoId: number): Promise<ExpedicaoDetalhe | null> {
    return this.arquivos.ler<ExpedicaoDetalhe | null>(detalheArquivo(expedicaoId), null)
  }

  /** Grava no cache local os detalhes de uma expedição. */
  gravarDetalhe(detalhe: ExpedicaoDetalhe, opcoes?: OpcoesGravacao): Promise<void> {
    return this.arquivos.gravar(detalheArquivo(detalhe.id), detalhe, opcoes)
  }

  /** Lê os registros em cache de uma expedição, normalizando chaves antigas se necessário. */
  lerRegistros(expedicaoId: number): Promise<RegistroExpedicao[] | null> {
    return this.arquivos.ler<RegistroExpedicao[] | null>(registrosArquivo(expedicaoId), null).then(renomearCapturadoEm)
  }

  /** Grava no cache local a lista de registros baixada da API para uma expedição. */
  gravarRegistros(expedicaoId: number, registros: RegistroExpedicao[], opcoes?: OpcoesGravacao): Promise<void> {
    return this.arquivos.gravar(registrosArquivo(expedicaoId), registros, opcoes)
  }

  /** Remove do cache local os arquivos de detalhe e registros de uma expedição (ex.: quando deixa de estar detalhada). */
  async removerExpedicao(expedicaoId: number, opcoes?: OpcoesGravacao): Promise<void> {
    await this.arquivos.remover(detalheArquivo(expedicaoId), opcoes)
    await this.arquivos.remover(registrosArquivo(expedicaoId), opcoes)
  }

  /** Lê a lista de lembretes baixados da API em cache local. */
  lerLembretes(): Promise<Lembrete[]> {
    return this.arquivos.ler<Lembrete[]>(LEMBRETES, []).then(renomearCapturadoEm)
  }

  /** Grava a lista de lembretes no cache local. */
  gravarLembretes(lembretes: Lembrete[], opcoes?: OpcoesGravacao): Promise<void> {
    return this.arquivos.gravar(LEMBRETES, lembretes, opcoes)
  }

  /** Lê os timestamps da última baixa e da última sincronização completa. */
  lerMeta(): Promise<MetaOffline> {
    return this.arquivos.ler(META, META_VAZIA)
  }

  /** Atualiza parcialmente os metadados offline (`ultima_baixa` e/ou `ultima_sincronizacao`). */
  async atualizarMeta(parcial: Partial<MetaOffline>, opcoes?: OpcoesGravacao): Promise<void> {
    await this.arquivos.atualizar(META, META_VAZIA, atual => ({ ...atual, ...parcial }), opcoes)
  }

  // ---------- Rascunhos de formulário ----------

  /** Lê o rascunho salvo para uma chave de formulário, ou `null` se não houver rascunho. */
  lerRascunho<T>(chave: string): Promise<T | null> {
    return this.arquivos.ler<T | null>(rascunhoArquivo(chave), null).then(renomearCapturadoEm)
  }

  /** Salva o rascunho em modo silencioso para não revalidar todas as telas do app enquanto o usuário digita. */
  gravarRascunho<T>(chave: string, valor: T): Promise<void> {
    return this.arquivos.gravar(rascunhoArquivo(chave), valor, { silencioso: true })
  }

  /** Apaga o arquivo de rascunho em modo silencioso após salvar ou descartar o formulário. */
  removerRascunho(chave: string): Promise<void> {
    return this.arquivos.remover(rascunhoArquivo(chave), { silencioso: true })
  }

  /** Logout: apaga pendências, cache e mídia do usuário */
  limparTudo(): Promise<void> {
    return this.arquivos.removerTudo()
  }
}
