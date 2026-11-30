import type { RotaExpedicao } from '@/features/expedition/types'
import type { FichaColeta, FichaComum } from './types'

/**
 * Definições, regras de negócio e helpers da ficha de coleta botânica e do lembrete/diário.
 *
 * Papel no app:
 * - Centraliza a lista de campos, rótulos, placeholders, ordem dos cards da tela de coleta,
 *   opções de múltipla/única escolha baseadas na ficha impressa e observações complementares.
 * - Implementa toda a lógica de busca e autopreenchimento de locais de coleta, município
 *   e estado a partir das rotas da expedição (`RotaExpedicao`).
 * - Converte os valores preenchidos no formulário para o formato esperado pela `hcf-api`
 *   (strings vazias viram `null`, observações complementares são concatenadas ao campo).
 */

// Campos de texto da ficha, com rótulo e exemplo. Família fica de fora: tem campo
// próprio com busca (FamiliaInput). Usado no lembrete; a coleta usa FICHA_COLETA_FIELDS.
// A ordem é a dos cards da coleta (SECOES_COLETA), para as duas telas baterem.
/**
 * Lista ordenada de tuplas `[chave, rotulo, placeholder]` dos campos compartilhados
 * entre lembrete/diário e coleta.
 */
export const FICHA_FIELDS = [
  ['nome_popular', 'Nome popular', 'Ex.: Palmito-juçara'],
  ['nome_cientifico', 'Nome científico', 'Ex.: Euterpe edulis'],
  ['municipio', 'Município', 'Ex.: Campo Mourão'],
  ['estado', 'Estado', 'Ex.: Paraná'],
  ['tipo_vegetacao', 'Tipo de vegetação', 'Ex.: Floresta estacional'],
  ['solo', 'Solo', 'Ex.: Argiloso'],
  ['relevo', 'Relevo', 'Ex.: Plano'],
  ['habito', 'Hábito', 'Ex.: Arbóreo'],
  ['luminosidade', 'Luminosidade', 'Ex.: Meia-sombra'],
  ['substrato', 'Substrato', 'Ex.: Solo úmido'],
  ['associacoes', 'Associações', 'Espécies associadas'],
  ['flores', 'Flores', 'Observações sobre as flores'],
  ['frutos', 'Frutos', 'Descreva os frutos'],
  ['folhas', 'Folhas', 'Descreva as folhas'],
  ['tronco_com_casca', 'Tronco com casca', 'Descreva o tronco'],
] as const satisfies ReadonlyArray<readonly [keyof FichaComum, string, string]>

/** União dos nomes de campos comuns da ficha (`FICHA_FIELDS`). */
export type FichaFieldName = (typeof FICHA_FIELDS)[number][0]

/** Chaves exclusivas de `FichaColeta` que não existem em `FichaComum`. */
type CampoSoDaColeta = Exclude<keyof FichaColeta, keyof FichaComum>
/** Estrutura `[chave, rotulo, placeholder]` de qualquer campo da ficha de coleta. */
type DefinicaoCampo = readonly [FichaFieldName | CampoSoDaColeta, string, string]

// Campos que só a ficha de coleta tem, encaixados na ordem da ficha impressa:
// altura e exsudado no bloco Hábito; as cores do cálice e da corola antes da
// observação das flores.
const CAMPOS_DEPOIS_DE: Partial<Record<FichaFieldName, readonly DefinicaoCampo[]>> = {
  habito: [
    ['altura', 'Altura', 'Ex.: 8 m'],
    ['exsudado', 'Exsudado (presença/cor)', 'Ex.: Látex branco'],
  ],
}
const CAMPOS_ANTES_DE: Partial<Record<FichaFieldName, readonly DefinicaoCampo[]>> = {
  flores: [
    ['flores_cor_calice', 'Cor do cálice', 'Ex.: Verde'],
    ['flores_cor_corola', 'Cor da corola', 'Ex.: Lilás'],
  ],
}

/**
 * Lista completa de campos da ficha de coleta, intercalando os campos exclusivos da coleta
 * (`altura`, `exsudado`, `flores_cor_calice`, `flores_cor_corola`) nas posições da ficha impressa.
 */
export const FICHA_COLETA_FIELDS: readonly DefinicaoCampo[] = FICHA_FIELDS.flatMap(campo => [
  ...(CAMPOS_ANTES_DE[campo[0]] ?? []),
  campo,
  ...(CAMPOS_DEPOIS_DE[campo[0]] ?? []),
])

/** União de todos os nomes de campos exibidos na ficha de coleta (exceto `referencia_local` e `familia`). */
export type FichaColetaFieldName = DefinicaoCampo[0]

/** Estado em memória dos campos de formulário da ficha (todos tratados como strings controladas). */
export type FichaValues = Record<FichaColetaFieldName | 'referencia_local', string>

/** Objeto inicial com todos os campos da ficha preenchidos como string vazia (`''`). */
export const EMPTY_FICHA: FichaValues = {
  ...Object.fromEntries(FICHA_COLETA_FIELDS.map(([key]) => [key, ''])),
  referencia_local: '',
} as FichaValues

// Opções da ficha impressa. Elas existem apenas no aplicativo: a API recebe o
// texto escolhido, separado por vírgula quando houver mais de uma opção.
/**
 * Dicionário de chips pré-definidos para campos categóricos da ficha.
 * Esses valores existem apenas na UI; ao salvar, são serializados como texto.
 */
export const FICHA_MULTIPLA_ESCOLHA = {
  substrato: ['Rupícola', 'Ripária', 'Palustre', 'Psamófila', 'Reófila', 'Hidrófila', 'Terrícola'],
  tronco_com_casca: ['Lisa', 'Escamosa', 'Esfoliante', 'Estriada', 'Fissurada', 'Gretada', 'Suberosa', 'Verrucosa'],
  associacoes: ['Epífita', 'Parasita', 'Hemi-parasita', 'Micoheterotrófica'],
  folhas: ['Cartáceas', 'Coriáceas', 'Crassas', 'Membranáceas'],
  habito: [
    'Árvore', 'Arvoreta', 'Arbusto', 'Subarbusto', 'Erva', 'Ereta', 'Liana',
    'Decumbente', 'Escandente', 'Cespitosa', 'Prostrada/reptante',
    'Trepadeira com gavinhas', 'Trepadeira volúvel',
  ],
  frutos: ['Carnoso', 'Seco', 'Deiscentes', 'Indeiscentes'],
  luminosidade: ['Heliófita', 'Semi-ciófita', 'Ciófita'],
} as const satisfies Partial<Record<FichaFieldName, readonly string[]>>

/** Campos da ficha que oferecem chips de seleção (`FICHA_MULTIPLA_ESCOLHA`). */
export type CampoMultiplaEscolha = keyof typeof FICHA_MULTIPLA_ESCOLHA

// Só estes campos aceitam mais de uma opção; nos demais a escolha é única.
const CAMPOS_MULTIPLA_SELECAO: ReadonlySet<CampoMultiplaEscolha> = new Set(['folhas', 'frutos', 'habito'])

/** Informa se o campo permite selecionar vários chips simultaneamente (`true`) ou apenas um (`false`). */
export function aceitaVariasOpcoes(campo: CampoMultiplaEscolha): boolean {
  return CAMPOS_MULTIPLA_SELECAO.has(campo)
}

/** Retorna o texto de instrução exibido no cabeçalho do grupo de chips. */
export function dicaDeEscolha(campo: CampoMultiplaEscolha): 'Uma ou mais' | 'Escolha uma' {
  return aceitaVariasOpcoes(campo) ? 'Uma ou mais' : 'Escolha uma'
}

/** Converte a string salva no estado (`"Cartáceas, Crassas"`) em array de opções selecionadas. */
export function opcoesSelecionadas(valor: string): string[] {
  return valor ? valor.split(', ').filter(Boolean) : []
}

/**
 * Calcula o novo valor textual do campo ao tocar em um chip de opção.
 * - Em escolha única: seleciona a opção tocada ou desmarca (`''`) se ela já estava marcada.
 * - Em múltipla escolha: alterna a presença da opção na lista separada por `", "`.
 */
export function escolherOpcao(campo: CampoMultiplaEscolha, valorAtual: string, opcao: string): string {
  const selecionadas = opcoesSelecionadas(valorAtual)
  if (!aceitaVariasOpcoes(campo)) {
    return selecionadas.length === 1 && selecionadas[0] === opcao ? '' : opcao
  }
  const proximo = selecionadas.includes(opcao)
    ? selecionadas.filter(item => item !== opcao)
    : [...selecionadas, opcao]
  return proximo.join(', ')
}

/** Local de coleta cadastrado em uma rota da expedição, pronto para sugestão no campo de local. */
export interface OpcaoLocalColeta {
  /** Identificador do local na API. */
  id: number
  /** Nome/descrição do ponto de coleta (ex.: "Trilha da cachoeira"). */
  descricao: string
  /** Nome da cidade à qual o local pertence. */
  municipio: string
  /** Nome ou sigla do estado da rota. */
  estado: string
}

/**
 * Extrai todos os locais de coleta válidos das rotas da expedição,
 * ordenados pela ordem da rota (`rota.ordem`) e ignorando descrições vazias.
 */
export function locaisColetaDaExpedicao(rotas: readonly RotaExpedicao[] | undefined): OpcaoLocalColeta[] {
  if (!rotas) return []
  return [...rotas]
    .sort((a, b) => a.ordem - b.ordem)
    .flatMap(rota => (rota.locais_coleta ?? []).flatMap(local => {
      const descricao = local.descricao?.trim()
      if (!descricao) return []
      return [{
        id: local.id,
        descricao,
        municipio: rota.nome_cidade,
        // Usa o nome completo do estado quando disponível; senão cai para a sigla
        estado: rota.estado_nome ?? rota.estado_sigla ?? '',
      }]
    }))
}

/** Remove acentos (diacríticos Unicode) e converte para minúsculas para buscas tolerantes. */
function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Locais da expedição cujo nome ou cidade contém o termo; termo vazio devolve todos */
export function buscarLocaisColeta(locais: OpcaoLocalColeta[], termo: string): OpcaoLocalColeta[] {
  const procurado = semAcento(termo.trim())
  if (!procurado) return locais
  return locais.filter(local => semAcento(`${local.descricao} ${local.municipio}`).includes(procurado))
}

/** Local da expedição com exatamente este nome (sem diferenciar maiúsculas e acentos) */
export function localDaExpedicao(locais: OpcaoLocalColeta[], texto: string): OpcaoLocalColeta | undefined {
  const procurado = semAcento(texto.trim())
  if (!procurado) return undefined
  return locais.find(local => semAcento(local.descricao) === procurado)
}

/**
 * Município e Estado só aparecem para um local digitado à mão: um local da lista
 * já os preenche por trás, e mostrá-los de novo seria repetir a informação.
 */
export function precisaCidadeEstado(ficha: FichaValues, locais: OpcaoLocalColeta[]): boolean {
  return ficha.referencia_local.trim().length > 0 && !localDaExpedicao(locais, ficha.referencia_local)
}

/** Par município/estado usado no autopreenchimento quando a expedição possui cidade única. */
export interface CidadeEstado {
  /** Nome do município. */
  municipio: string
  /** Nome ou sigla do estado. */
  estado: string
}

/** A cidade da rota, quando a expedição passa por uma só; senão null */
export function cidadeUnicaDaExpedicao(rotas: readonly RotaExpedicao[] | undefined): CidadeEstado | null {
  if (!rotas?.length) return null
  // Deduplica pelo nome da cidade (uma mesma cidade pode aparecer mais de uma vez na rota)
  const cidades = new Map(rotas.map(rota => [rota.nome_cidade, rota]))
  if (cidades.size !== 1) return null
  const [rota] = cidades.values()
  return { municipio: rota.nome_cidade, estado: rota.estado_nome ?? rota.estado_sigla ?? '' }
}

/**
 * Texto digitado no local. Igual a um local da lista (sem tocar na sugestão): leva
 * a cidade dele, como se tivesse escolhido, já que os campos ficam ocultos. Fora da
 * lista: sugere a cidade única da rota, sem apagar o que já foi preenchido.
 */
export function digitarLocal(
  ficha: FichaValues,
  texto: string,
  locais: OpcaoLocalColeta[],
  cidadeUnica: CidadeEstado | null,
): FichaValues {
  const atualizada = { ...ficha, referencia_local: texto }
  const daLista = localDaExpedicao(locais, texto)
  // Mantém o texto como foi digitado: trocar pelo nome cadastrado atrapalharia a digitação
  if (daLista) return { ...atualizada, municipio: daLista.municipio, estado: daLista.estado }

  const foraDaLista = precisaCidadeEstado(atualizada, locais)
  // Só aplica a cidade única se usuário ainda não tiver preenchido município nem estado manualmente
  if (foraDaLista && cidadeUnica && !ficha.municipio && !ficha.estado) {
    return { ...atualizada, municipio: cidadeUnica.municipio, estado: cidadeUnica.estado }
  }
  return atualizada
}

/** Escolher um local sugerido preenche também a cidade e o estado */
export function escolherLocalColeta(ficha: FichaValues, local: OpcaoLocalColeta): FichaValues {
  return { ...ficha, referencia_local: local.descricao, municipio: local.municipio, estado: local.estado }
}

// Cards da coleta, na ordem pedida pelos coletores. `opcoes` vira os chips do
// card; `campos` são os textos que vêm depois, na ordem. Identificação e Local
// abrem a tela (CAMPOS_IDENTIFICACAO, CAMPOS_LOCAL); Município e Estado ficam no
// LocalColetaInput, só para local digitado.
/** Estrutura de um card/seção na tela de formulário de coleta. */
export interface SecaoFicha {
  /** Título exibido no cabeçalho do card. */
  titulo: string
  /** Campo com opções de múltipla/única escolha renderizado como chips no topo do card. */
  opcoes?: CampoMultiplaEscolha
  /** Campos de texto livre exibidos dentro do card após os chips (se houver). */
  campos: readonly FichaColetaFieldName[]
}

/** Campos exibidos no bloco inicial de identificação da espécie. */
export const CAMPOS_IDENTIFICACAO = ['nome_cientifico', 'nome_popular'] as const satisfies readonly FichaColetaFieldName[]
/** Campos exibidos no bloco de caracterização ambiental do local. */
export const CAMPOS_LOCAL = ['tipo_vegetacao', 'solo', 'relevo'] as const satisfies readonly FichaColetaFieldName[]

/** Ordem e composição dos cards morfológicos/ambientais na tela de coleta. */
export const SECOES_COLETA: readonly SecaoFicha[] = [
  { titulo: 'Hábito', opcoes: 'habito', campos: ['altura', 'exsudado'] },
  { titulo: 'Luminosidade', opcoes: 'luminosidade', campos: [] },
  { titulo: 'Substrato', opcoes: 'substrato', campos: [] },
  { titulo: 'Associações', opcoes: 'associacoes', campos: [] },
  { titulo: 'Flores', campos: ['flores_cor_calice', 'flores_cor_corola', 'flores'] },
  { titulo: 'Frutos', opcoes: 'frutos', campos: [] },
  { titulo: 'Folhas', opcoes: 'folhas', campos: [] },
  { titulo: 'Tronco com casca', opcoes: 'tronco_com_casca', campos: [] },
]

// Dentro do card "Flores", o texto livre não precisa repetir o nome do card
/** Sobrescritas de rótulo para campos cujo nome original ficaria redundante dentro do seu card. */
export const ROTULO_NO_CARD: Partial<Record<FichaColetaFieldName, string>> = {
  flores: 'Observações',
}

// A ficha física prevê uma anotação complementar nestes campos. O texto é
// enviado junto do valor do próprio campo, mesmo sem uma opção selecionada.
/** Rótulos dos campos de anotação complementar associados a determinados grupos de chips. */
export const ROTULO_OBSERVACAO_MULTIPLA: Partial<Record<CampoMultiplaEscolha, string>> = {
  associacoes: 'Observações',
  folhas: 'Cor',
  habito: 'Observações',
  frutos: 'Cor',
}

/** Mapa de textos complementares digitados pelo usuário por campo de múltipla escolha. */
export type ObservacoesMultiplas = Partial<Record<CampoMultiplaEscolha, string>>

/**
 * Mescla as anotações complementares (`observacoes`) nos respectivos campos da ficha antes do envio.
 * Exemplo: `folhas = "Cartáceas"` + `observacoes.folhas = "Verde"` -> `"Cartáceas, Cor: Verde"`.
 * Se nenhum chip foi selecionado, envia apenas `"Cor: Verde"`.
 */
export function fichaComObservacoesMultiplas(
  ficha: FichaValues,
  observacoes: ObservacoesMultiplas,
): FichaValues {
  const atualizada = { ...ficha }

  for (const [campo, rotulo] of Object.entries(ROTULO_OBSERVACAO_MULTIPLA) as Array<[CampoMultiplaEscolha, string]>) {
    const anotacao = observacoes[campo]?.trim()
    if (anotacao) {
      const selecionadas = ficha[campo].trim()
      atualizada[campo] = selecionadas
        ? `${selecionadas}, ${rotulo}: ${anotacao}`
        : `${rotulo}: ${anotacao}`
    }
  }

  return atualizada
}

/**
 * Helper genérico que transforma `FichaValues` no objeto de payload da API,
 * removendo espaços das pontas e convertendo strings vazias em `null`.
 */
function paraPayload<K extends FichaColetaFieldName>(
  ficha: FichaValues,
  campos: ReadonlyArray<readonly [K, string, string]>,
): Record<K | 'referencia_local', string | null> {
  return Object.fromEntries(
    [...campos.map(([key]) => [key, ficha[key].trim() || null]), ['referencia_local', ficha.referencia_local.trim() || null]],
  ) as Record<K | 'referencia_local', string | null>
}

/** Ficha do lembrete; texto vazio vira null, como a API espera */
export function fichaParaPayload(ficha: FichaValues): Record<FichaFieldName | 'referencia_local', string | null> {
  return paraPayload(ficha, FICHA_FIELDS)
}

/** Ficha da coleta, com altura, exsudado e as cores das flores */
export function fichaColetaParaPayload(ficha: FichaValues): Record<FichaColetaFieldName | 'referencia_local', string | null> {
  return paraPayload(ficha, FICHA_COLETA_FIELDS)
}
