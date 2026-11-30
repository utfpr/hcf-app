import { EventoService } from '@/features/evento/EventoService'
import { ExpedicaoService } from '@/features/expedition/ExpedicaoService'
import type { ExpedicaoListItem, Paginacao } from '@/features/expedition/types'
import { LembreteListService } from '@/features/lembrete/LembreteListService'
import { LembreteService } from '@/features/lembrete/LembreteService'
import type { OfflineStore } from '@/features/offline/OfflineStore'
import type { MidiaPendente, Pendencias, StatusPendencia } from '@/features/offline/types'
import type { HttpClient } from '@/libraries/http/HttpClient'
import { getHttpStatus, getUserFacingHttpError, isNetworkError } from '@/libraries/http/httpError'

/**
 * Motor principal de sincronização bidirecional entre o armazenamento offline (`OfflineStore`)
 * e os serviços HTTP da API (`EventoService`, `ExpedicaoService`, `LembreteService`, `LembreteListService`).
 *
 * Como funciona na prática:
 * 1. `enviar()` (App → API): sobe na ordem certa — primeiro eventos, depois lembretes e por último
 *    mídias/evidências, pois as mídias dependem do ID remoto retornado pelo pai na API.
 * 2. `baixar()` (API → App): busca todas as páginas de expedições, detalhes, registros e lembretes,
 *    preservando expedições órfãs que ainda tenham pendências locais.
 * 3. `limparEnviados()`: após uma baixa bem-sucedida, remove da fila o que já foi confirmado no cache
 *    (mantendo pais `sent` caso alguma mídia filha ainda esteja pendente) e apaga arquivos locais já enviados.
 */

// Página grande: a baixa percorre tudo de uma vez
const LIMITE_PAGINA = 100
// Opção passada ao OfflineStore para evitar notificar as telas a cada gravação intermediária
const SILENCIOSO = { silencioso: true }

/** Resumo retornado ao final de `enviar()` com o total de itens aceitos e recusados. */
export interface ResultadoEnvio {
  /** Quantidade de itens enviados com sucesso na execução. */
  enviados: number
  /** Quantidade de itens recusados pela API (marcados com status `'error'`). */
  erros: number
}

/** Progresso incremental informado para a interface durante `enviar()`. */
export interface ProgressoEnvio {
  /** Quantidade de itens já processados até o momento. */
  feitos: number
  /** Total de itens elegíveis calculado no início do envio. */
  total: number
}

/** Caiu a conexão ou a sessão venceu no meio: o que faltou continua pendente */
export class EnvioInterrompidoError extends Error {
  constructor(message: string, readonly sessaoExpirada = false) {
    super(message)
    this.name = 'EnvioInterrompidoError'
  }
}

/** Nomes das listas dentro de `Pendencias` que podem ter seu status atualizado por `marcar()`. */
type Lista = 'eventos' | 'midias' | 'lembretes'

/**
 * Descobre o ID remoto (da API) do evento ou lembrete ao qual uma mídia pertence.
 * Se a mídia ainda não tiver o ID remoto preenchido diretamente no `alvo`, procura
 * pelo `local_id` do pai na fila de pendências para ver se ele já recebeu `remote_id`.
 */
function idDoAlvo(midia: MidiaPendente, pendencias: Pendencias): number | undefined {
  // Em const: o TS não mantém o narrowing de `midia.alvo` dentro do callback do find
  const alvo = midia.alvo
  if (alvo.tipo === 'evento') {
    return alvo.evento_id
      ?? pendencias.eventos.find(evento => evento.local_id === alvo.evento_local_id)?.remote_id
  }
  return alvo.lembrete_id
    ?? pendencias.lembretes.find(lembrete => lembrete.local_id === alvo.lembrete_local_id)?.remote_id
}

/**
 * Verifica se um evento ou lembrete ainda possui alguma mídia na fila que não foi enviada.
 * Usado por `limparEnviados()` para não apagar o registro pai antes que todas as fotos dele subam.
 */
function temFilhoPendente(
  pendencias: Pendencias,
  tipo: 'evento' | 'lembrete',
  localId: string,
  remoteId?: number,
): boolean {
  return pendencias.midias.some(midia => {
    if (midia.status === 'sent' || midia.alvo.tipo !== tipo) return false
    if (tipo === 'evento' && midia.alvo.tipo === 'evento') {
      return midia.alvo.evento_local_id === localId
        || (remoteId !== undefined && midia.alvo.evento_id === remoteId)
    }
    return midia.alvo.tipo === 'lembrete'
      && (midia.alvo.lembrete_local_id === localId
        || (remoteId !== undefined && midia.alvo.lembrete_id === remoteId))
  })
}

/** Campos atualizados em um item da fila após tentativa de envio. */
interface Parcial {
  status: StatusPendencia
  erro?: string
  remote_id?: number
}

/**
 * Percorre todas as páginas de um endpoint paginado até esgotar os resultados.
 * Evita truncar dados quando há mais registros do que `LIMITE_PAGINA`.
 */
async function todasPaginas<T>(buscar: (pagina: number) => Promise<Paginacao<T>>): Promise<T[]> {
  const itens: T[] = []
  for (let pagina = 1; ; pagina++) {
    const resultado = await buscar(pagina)
    itens.push(...resultado.itens)
    // Para quando a página vier vazia ou quando já alcançou/ultrapassou o total informado
    if (resultado.itens.length === 0 || resultado.pagina * resultado.limite >= resultado.total) break
  }
  return itens
}

/**
 * Sincronização do aparelho com a API.
 * - enviar(): sobe o que foi criado offline, sempre com client_uuid (reenviar não duplica).
 * - baixar(): traz expedições (criadas no web), registros e lembretes para o cache.
 * - limparEnviados(): depois de uma baixa, descarta as pendências que já estão no cache.
 */
export class SyncService {
  private readonly eventos: EventoService

  private readonly expedicoes: ExpedicaoService

  private readonly lembretes: LembreteService

  private readonly listaLembretes: LembreteListService

  /** Instancia os serviços de domínio necessários usando o `httpClient` autenticado e o `store` local. */
  constructor(httpClient: HttpClient, private readonly store: OfflineStore) {
    this.eventos = new EventoService(httpClient)
    this.expedicoes = new ExpedicaoService(httpClient)
    this.lembretes = new LembreteService(httpClient)
    this.listaLembretes = new LembreteListService(httpClient)
  }

  // ---------- App → API ----------

  /**
   * Envia os itens pendentes (ou com erro anterior) do aparelho para a API.
   * Pode filtrar por uma expedição específica via `filtro.expedicaoId` e reportar
   * o andamento item a item através de `onProgresso`.
   */
  async enviar(
    filtro: { expedicaoId?: number } = {},
    onProgresso?: (progresso: ProgressoEnvio) => void,
  ): Promise<ResultadoEnvio> {
    const resultado: ResultadoEnvio = { enviados: 0, erros: 0 }
    // Predicado reutilizado para filtrar eventos e mídias de evento quando há filtro de expedição
    const daExpedicao = (expedicaoId: number) => filtro.expedicaoId === undefined || filtro.expedicaoId === expedicaoId
    let pendencias = await this.store.pendencias()

    // Mídia de lembrete herda a expedição do lembrete a que pertence
    const lembreteDaExpedicao = (lembrete: Pendencias['lembretes'][number]) => (
      filtro.expedicaoId === undefined || lembrete.payload.expedicao_id === filtro.expedicaoId
    )
    const midiaElegivel = (midia: Pendencias['midias'][number]) => {
      if (midia.status === 'sent') return false
      if (midia.alvo.tipo === 'evento') return daExpedicao(midia.alvo.expedicao_id)
      const { lembrete_id: lembreteId, lembrete_local_id: lembreteLocalId } = midia.alvo
      const pai = pendencias.lembretes.find(lembrete => (
        (lembreteLocalId !== undefined && lembrete.local_id === lembreteLocalId)
        || (lembreteId !== undefined && lembrete.remote_id === lembreteId)
      ))
      // Sem o lembrete pendente (já enviado antes): só no envio geral
      return pai ? lembreteDaExpedicao(pai) : filtro.expedicaoId === undefined
    }

    // Total contado no início, para a tela mostrar "Enviando 3 de 12…"
    const total = pendencias.eventos.filter(evento => evento.status !== 'sent' && daExpedicao(evento.expedicao_id)).length
      + pendencias.lembretes.filter(lembrete => lembrete.status !== 'sent' && lembreteDaExpedicao(lembrete)).length
      + pendencias.midias.filter(midiaElegivel).length
    let feitos = 0
    const avancar = () => onProgresso?.({ feitos: ++feitos, total })
    // Dispara progresso inicial (0 de N) antes de iniciar a primeira requisição
    onProgresso?.({ feitos, total })

    // 1. Eventos: os filhos (mídia) precisam do id que a API devolve
    for (const evento of pendencias.eventos) {
      if (evento.status === 'sent' || !daExpedicao(evento.expedicao_id)) continue
      await this.tentar(resultado, 'eventos', evento.local_id, async () => {
        // `client_uuid` garante idempotência no servidor caso o envio seja repetido
        const criado = await this.eventos.criar(evento.expedicao_id, { ...evento.payload, client_uuid: evento.local_id })
        // Vincula imediatamente o ID remoto obtido às mídias filhas desse evento
        await this.ligarFilhos('evento', evento.local_id, criado.id)
        return criado.id
      })
      avancar()
    }

    // 2. Lembretes: no envio de uma expedição, só os criados nela
    pendencias = await this.store.pendencias()
    for (const lembrete of pendencias.lembretes) {
      if (lembrete.status === 'sent' || !lembreteDaExpedicao(lembrete)) continue
      await this.tentar(resultado, 'lembretes', lembrete.local_id, async () => {
        const criado = await this.lembretes.criar({ ...lembrete.payload, client_uuid: lembrete.local_id })
        await this.ligarFilhos('lembrete', lembrete.local_id, criado.id)
        return criado.id
      })
      avancar()
    }

    // 3. Mídia: só sobe quando o pai já tem id na API; senão espera a próxima vez
    // Passo de reparo: se um pai já havia subido antes mas alguma mídia ficou sem o ID remoto ligado, reconecta agora
    pendencias = await this.store.pendencias()
    for (const evento of pendencias.eventos) {
      if (evento.remote_id) await this.ligarFilhos('evento', evento.local_id, evento.remote_id)
    }
    for (const lembrete of pendencias.lembretes) {
      if (lembrete.remote_id) await this.ligarFilhos('lembrete', lembrete.local_id, lembrete.remote_id)
    }

    pendencias = await this.store.pendencias()
    for (const midia of pendencias.midias) {
      if (!midiaElegivel(midia)) continue

      const alvoId = idDoAlvo(midia, pendencias)
      // Se o pai ainda não tem ID remoto (ex.: falhou na etapa anterior), pula sem marcar erro na mídia
      if (!alvoId) {
        avancar()
        continue
      }

      await this.tentar(resultado, 'midias', midia.local_id, async () => {
        // Confirma que o arquivo físico ainda existe no sistema de arquivos antes de tentar o upload
        if (!(await this.store.midiaExiste(midia.payload.arquivo))) {
          throw new Error('Arquivo não encontrado no aparelho.')
        }
        const payload = { ...midia.payload, client_uuid: midia.local_id }
        const enviada = midia.alvo.tipo === 'evento'
          ? await this.eventos.enviarEvidencia(alvoId, payload)
          : await this.lembretes.enviarEvidencia(alvoId, payload)
        return enviada.id
      })
      avancar()
    }

    return resultado
  }

  // marcar() e ligarFilhos() gravam em silêncio: quem chama o envio avisa as
  // telas uma vez no fim (executarSincronizacao), senão a tela pisca a cada item

  /**
   * Erro de rede ou sessão vencida interrompem tudo (o item fica pendente);
   * recusa da API marca só aquele item como erro e o envio segue.
   */
  private async tentar(
    resultado: ResultadoEnvio,
    lista: Lista,
    localId: string,
    enviar: () => Promise<number>,
  ): Promise<void> {
    try {
      const remoteId = await enviar()
      await this.marcar(lista, localId, { status: 'sent', remote_id: remoteId, erro: undefined })
      resultado.enviados += 1
    } catch (error) {
      // Queda de rede: aborta o lote para não marcar todos os itens restantes como erro
      if (isNetworkError(error)) {
        throw new EnvioInterrompidoError('A conexão caiu durante a sincronização. O que faltou continua salvo no aparelho.')
      }
      // Sessão expirada (401): aborta o lote sinalizando que o usuário precisa autenticar de novo
      if (getHttpStatus(error) === 401) {
        throw new EnvioInterrompidoError('Sua sessão expirou. Entre novamente para terminar a sincronização.', true)
      }
      // Erro local (sem status HTTP, como arquivo ausente) preserva `error.message`; erro HTTP usa mensagem amigável da API
      const mensagem = error instanceof Error && !getHttpStatus(error)
        ? error.message
        : getUserFacingHttpError(error, 'A API recusou este item.')
      await this.marcar(lista, localId, { status: 'error', erro: mensagem })
      resultado.erros += 1
    }
  }

  /** Atualiza em silêncio o status, `remote_id` ou mensagem de erro de um item específico da fila. */
  private async marcar(lista: Lista, localId: string, parcial: Parcial): Promise<void> {
    await this.store.atualizarPendencias(atual => ({
      ...atual,
      [lista]: (atual[lista] as Array<{ local_id: string }>).map(item => (
        item.local_id === localId ? { ...item, ...parcial } : item
      )),
    }) as Pendencias, SILENCIOSO)
  }

  /** O pai ganhou id na API: a mídia dele passa a apontar para esse id */
  private async ligarFilhos(tipo: 'evento' | 'lembrete', localId: string, remoteId: number): Promise<void> {
    await this.store.atualizarPendencias(atual => ({
      ...atual,
      midias: atual.midias.map(midia => {
        if (tipo === 'evento' && midia.alvo.tipo === 'evento' && midia.alvo.evento_local_id === localId) {
          return { ...midia, alvo: { ...midia.alvo, evento_id: remoteId } }
        }
        if (tipo === 'lembrete' && midia.alvo.tipo === 'lembrete' && midia.alvo.lembrete_local_id === localId) {
          return { ...midia, alvo: { ...midia.alvo, lembrete_id: remoteId } }
        }
        return midia
      }),
    }), SILENCIOSO)
  }

  // ---------- API → App ----------

  // baixar() e limparEnviados() gravam vários arquivos em silêncio; quem chama
  // avisa as telas uma vez no fim (store.avisarMudanca()), senão cada gravação
  // faria a Home reler e re-renderizar no meio da baixa

  /**
   * Baixa da API todas as expedições, identifica quais pertencem ao usuário logado,
   * atualiza os detalhes e registros das expedições relevantes e sincroniza a lista de lembretes.
   */
  async baixar(): Promise<void> {
    const usuarioId = this.store.usuarioId
    const itens = await todasPaginas(pagina => this.expedicoes.listar({ pagina, limite: LIMITE_PAGINA, order: 'id:desc' }))
    // Consulta separada para saber quais expedições o usuário atual participa/criou
    const minhas = (await todasPaginas(pagina => this.expedicoes.listar({
      pagina,
      limite: LIMITE_PAGINA,
      usuario_id: usuarioId,
    }))).map(item => item.id)

    const anterior = await this.store.lerExpedicoes()
    const pendencias = await this.store.pendencias()
    // Expedições que possuem eventos ou mídias locais ainda não limpos da fila
    const comPendencia = new Set<number>([
      ...pendencias.eventos.map(evento => evento.expedicao_id),
      ...pendencias.midias.flatMap(midia => (midia.alvo.tipo === 'evento' ? [midia.alvo.expedicao_id] : [])),
    ])
    const existentes = new Set(itens.map(item => item.id))

    // Apagada no web mas com coisa do aparelho: continua visível, e o envio vai mostrar o erro
    const orfas: ExpedicaoListItem[] = anterior.itens.filter(item => !existentes.has(item.id) && comPendencia.has(item.id))

    // Baixa detalhe e registros apenas para expedições do usuário, com pendência ou já detalhadas antes
    const detalhadas: number[] = []
    for (const id of new Set([...minhas, ...comPendencia, ...anterior.detalhadas])) {
      if (!existentes.has(id)) {
        // Se foi removida na API e não tem pendência local, limpa o cache dessa expedição
        if (comPendencia.has(id)) detalhadas.push(id)
        else await this.store.removerExpedicao(id, SILENCIOSO)
        continue
      }
      const detalhe = await this.expedicoes.buscarPorId(id)
      const registros = await this.eventos.listarRegistros(id)
      await this.store.gravarDetalhe(detalhe, SILENCIOSO)
      await this.store.gravarRegistros(id, registros, SILENCIOSO)
      detalhadas.push(id)
    }

    await this.store.gravarExpedicoes({ itens: [...itens, ...orfas], minhas, detalhadas }, SILENCIOSO)

    const lembretes = await todasPaginas(pagina => this.listaLembretes.listar({ pagina, limite: LIMITE_PAGINA }))
    await this.store.gravarLembretes(lembretes, SILENCIOSO)

    await this.store.atualizarMeta({ ultima_baixa: new Date().toISOString() }, SILENCIOSO)
  }

  /** Só depois de uma baixa bem-sucedida: o que foi enviado já está no cache.
   * Pai sent com mídia pendente fica: o próximo envio ainda precisa do remote_id. */
  async limparEnviados(): Promise<void> {
    const pendencias = await this.store.pendencias()
    const enviadas = pendencias.midias.filter(midia => midia.status === 'sent')

    await this.store.atualizarPendencias(atual => ({
      ...atual,
      eventos: atual.eventos.filter(evento => (
        evento.status !== 'sent' || temFilhoPendente(atual, 'evento', evento.local_id, evento.remote_id)
      )),
      midias: atual.midias.filter(midia => midia.status !== 'sent'),
      lembretes: atual.lembretes.filter(lembrete => (
        lembrete.status !== 'sent'
        || temFilhoPendente(atual, 'lembrete', lembrete.local_id, lembrete.remote_id)
      )),
    }), SILENCIOSO)

    // Remove os arquivos temporários das mídias já enviadas; ignora falha se o arquivo já não existir
    await Promise.all(enviadas.map(midia => this.store.apagarMidia(midia.payload.arquivo).catch(() => undefined)))
  }
}
