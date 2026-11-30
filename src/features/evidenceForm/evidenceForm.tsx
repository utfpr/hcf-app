import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StatusBar, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { ArrowLeft, Clock } from 'lucide-react-native'
import { useNavigation } from '@react-navigation/native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { OfflineBanner } from '@/components/OfflineBanner'
import { LocalizacaoChip } from '@/features/evento/components/LocalizacaoChip'
import { RodapeAcoes } from '@/features/evento/components/RodapeAcoes'
import { useFeedback } from '@/components/feedback/FeedbackContext'
import {
  CAMPOS_IDENTIFICACAO,
  CAMPOS_LOCAL,
  cidadeUnicaDaExpedicao,
  dicaDeEscolha,
  EMPTY_FICHA,
  FICHA_COLETA_FIELDS,
  fichaColetaParaPayload,
  fichaComObservacoesMultiplas,
  locaisColetaDaExpedicao,
  ROTULO_NO_CARD,
  ROTULO_OBSERVACAO_MULTIPLA,
  SECOES_COLETA,
  type FichaColetaFieldName,
  type FichaValues,
  type ObservacoesMultiplas,
} from '@/features/evento/fichaCampos'
import { type EvidenciaPendente, useMultimidia } from '@/features/evento/hooks/useMultimidia'
import { useRegistrosExpedicao } from '@/features/evento/hooks/useRegistrosExpedicao'
import type { CriarEventoPayload } from '@/features/evento/types'
import { useRegistrarEvento } from '@/features/evento/hooks/useRegistrarEvento'
import { useExpedition } from '@/features/expedition/hooks/useExpedition'
import { existeColetaComNumero, proximoNumeroColeta } from '@/features/offline/mesclagem'
import { RascunhoBanner } from '@/features/offline/RascunhoBanner'
import { useConfirmarSaida } from '@/features/offline/useConfirmarSaida'
import { useRascunho } from '@/features/offline/useRascunho'
import { FamiliaInput } from '@/features/taxonomia/components/FamiliaInput'
import { getUserFacingHttpError } from '@/libraries/http/httpError'
import { useLocalizacao } from '@/libraries/location/useLocalizacao'
import { EvidenceMode } from '@/navigation/types'
import { colors } from '@/theme/colors'
import { CardFicha } from './CardFicha'
import { CardMidiasAssociadas } from './CardMidiasAssociadas'
import { LocalColetaInput } from './LocalColetaInput'
import { OpcoesChips } from './OpcoesChips'
import { styles } from './styles'

/**
 * Tela principal de registro de campo de uma expedição (modos Coleta e Diário).
 *
 * Como funciona na prática:
 * 1. Recebe `expedicaoId` e `mode` (`'collection'` ou `'diary'`) da navegação.
 * 2. Carrega dados auxiliares da expedição (locais de coleta e registros existentes para sugerir
 *    o próximo número de coleta) além da localização GPS atual (`useLocalizacao`) e mídia (`useMultimidia`).
 * 3. Mantém um rascunho automático no armazenamento local (`useRascunho`) por expedição e modo,
 *    restaurando campos e anexos se o usuário sair sem salvar.
 * 4. Ao salvar (`handleSave`), enfileira o evento e os anexos no armazenamento offline via
 *    `useRegistrarEvento`, descarta o rascunho e retorna para a tela anterior.
 */

/** Propriedades recebidas pelo componente `<Formulario>`. */
export interface FormularioProps {
  /** ID da expedição ativa à qual a coleta ou diário pertence. */
  expedicaoId?: number
  /** Modo de operação do formulário: `'collection'` (ficha completa) ou `'diary'` (texto livre). */
  mode: EvidenceMode
}

/** Textos que variam entre o modo Coleta e o modo Diário. */
interface ModeConfig {
  /** Título exibido no cabeçalho da tela. */
  title: string
  /** Placeholder do campo de observações/descrição. */
  descriptionPlaceholder: string
  /** Rótulo do botão principal de salvamento no rodapé. */
  saveLabel: string
}

/** Mapeamento de textos da interface para cada `EvidenceMode`. */
const MODE_CONFIG: Record<EvidenceMode, ModeConfig> = {
  collection: {
    title: 'Registro de Coleta',
    descriptionPlaceholder: 'Detalhes adicionais da coleta...',
    saveLabel: 'Salvar Coleta',
  },
  diary: {
    title: 'Registro de Diário',
    descriptionPlaceholder: 'Descreva detalhadamente o que foi observado em campo...',
    saveLabel: 'Salvar Diário',
  },
}

/**
 * Dados persistidos enquanto o registro ainda não foi salvo.
 * `iniciado_em` preserva a data/hora original e `midias` guarda os anexos
 * que serão restaurados quando o usuário voltar ao formulário.
 */
interface Rascunho {
  iniciado_em: string
  numero: string
  familia: string
  ficha: FichaValues
  observacoes_multiplas: ObservacoesMultiplas
  observacoes: string
  midias: EvidenciaPendente[]
}

/** Rótulo e exemplo usados ao montar dinamicamente os campos de texto da ficha. */
const DEFINICAO_CAMPO = new Map(FICHA_COLETA_FIELDS.map(([campo, rotulo, exemplo]) => [campo, { rotulo, exemplo }]))

/** Verifica se não há informação local a preservar antes de sair da tela. */
function rascunhoVazio(rascunho: Rascunho): boolean {
  return !rascunho.numero && !rascunho.familia && !rascunho.observacoes
    && rascunho.midias.length === 0
    && Object.values(rascunho.ficha).every(valor => !valor)
    && Object.values(rascunho.observacoes_multiplas ?? {}).every(valor => !valor)
}

/**
 * Tela de criação de evidências de uma expedição.
 * Em `collection`, mostra a ficha de coleta; em `diary`, exibe somente a
 * descrição. Nos dois modos permite anexar mídias e salvar o registro offline.
 */
export function Formulario({ expedicaoId, mode }: FormularioProps) {
  const navigation = useNavigation()
  const { toast } = useFeedback()
  // Cada modo altera título, campos exibidos e o formato do payload salvo.
  const config = MODE_CONFIG[mode]
  const isCollection = mode === 'collection'

  // A hora é capturada ao abrir a tela e não muda durante o preenchimento.
  const [agora, setAgora] = useState(() => new Date())
  const dataHora = `${agora.toLocaleDateString('pt-BR')} ${agora.toLocaleTimeString('pt-BR')}`

  // null = número automático (o próximo da expedição); texto = o que o usuário digitou
  const [numeroDigitado, setNumeroDigitado] = useState<string | null>(null)
  // Família taxonômica selecionada ou digitada no campo de autocomplete
  const [family, setFamily] = useState('')
  // Valores de todos os campos estruturados da ficha de coleta
  const [ficha, setFicha] = useState<FichaValues>(EMPTY_FICHA)
  // Campos complementares de observação das seções com chips de múltipla escolha
  const [observacoesMultiplas, setObservacoesMultiplas] = useState<ObservacoesMultiplas>({})
  // Campo final de observações (coleta) ou descrição principal (diário)
  const [notes, setNotes] = useState('')
  // Mensagem de erro exibida no rodapé caso o salvamento local falhe
  const [saveError, setSaveError] = useState<string | null>(null)

  // Estes hooks completam os dados da evidência. No diário, não é preciso
  // consultar os registros e detalhes de uma coleta da expedição.
  const localizacao = useLocalizacao()
  const registros = useRegistrosExpedicao(isCollection ? expedicaoId : undefined)
  const expedicao = useExpedition(isCollection ? expedicaoId : undefined)
  // Extrai e memoriza os locais cadastrados nas rotas da expedição para o campo de local
  const locaisColeta = useMemo(() => locaisColetaDaExpedicao(expedicao.data?.rotas), [expedicao.data])
  // Se todas as rotas forem da mesma cidade, sugere-a automaticamente ao digitar local livre
  const cidadeUnica = useMemo(() => cidadeUnicaDaExpedicao(expedicao.data?.rotas), [expedicao.data])
  const multimidia = useMultimidia()
  const { pendentes, setPendentes } = multimidia

  // Hook responsável por gravar o evento e os anexos na fila offline de sincronização
  const { trigger: registrar, loading: isSaving } = useRegistrarEvento(expedicaoId)
  // Bloqueia o salvamento se não houver expedição, se já estiver salvando ou gravando/processando mídia
  const saveDisabled = !expedicaoId || isSaving || multimidia.busy

  // A contagem é por expedição: 1 na primeira coleta, 2 na seguinte.
  // O valor só passa a ser manual depois que o usuário digita no campo.
  const numeroSugerido = registros.data ? proximoNumeroColeta(registros.data) : ''
  const collectionIdentifier = numeroDigitado ?? numeroSugerido

  // Mesmo número de uma coleta que já existe = mesma coleta: a API junta as duas
  // para concentrar ficha e evidências do mesmo exemplar.
  const numero = collectionIdentifier.trim()
  const juntaComExistente = isCollection && !!registros.data && existeColetaComNumero(registros.data, numero)

  // Chave única do rascunho por modo e expedição (ex.: "coleta-12" ou "diario-12")
  const rascunho = useRascunho<Rascunho>(expedicaoId ? `${isCollection ? 'coleta' : 'diario'}-${expedicaoId}` : null)

  // Voltar com algo não salvo pergunta antes: os anexos ficam no rascunho, mas só
  // entram na fila de envio com o "Salvar"
  const naoSalvo = multimidia.isRecording || !rascunhoVazio({
    iniciado_em: '',
    numero: numeroDigitado ?? '',
    familia: family,
    ficha,
    observacoes_multiplas: observacoesMultiplas,
    observacoes: notes,
    midias: pendentes,
  })
  const { sair } = useConfirmarSaida({ pendente: naoSalvo, anexos: pendentes.length })
  // Controla a exibição do banner de rascunho recuperado
  const [recuperado, setRecuperado] = useState(false)
  // Garante que a restauração inicial aconteça apenas uma vez após o rascunho ser carregado
  const restaurou = useRef(false)

  // Abriu com um rascunho salvo: devolve o formulário como estava. A ref evita
  // restaurá-lo novamente a cada alteração de estado da tela.
  useEffect(() => {
    if (restaurou.current || !rascunho.pronto) return
    restaurou.current = true
    const salvo = rascunho.restaurado
    if (!salvo || rascunhoVazio(salvo)) return

    setAgora(new Date(salvo.iniciado_em))
    setNumeroDigitado(salvo.numero || null)
    setFamily(salvo.familia)
    // Mescla com `EMPTY_FICHA` para garantir compatibilidade se novos campos forem adicionados
    setFicha({ ...EMPTY_FICHA, ...salvo.ficha })
    setObservacoesMultiplas(salvo.observacoes_multiplas ?? {})
    setNotes(salvo.observacoes)
    // Vídeos restaurados passam novamente pela validação de duração antes de serem enviados
    setPendentes(salvo.midias.map(item => item.tipo === 'video'
      ? { ...item, validandoDuracao: true }
      : item))
    setRecuperado(true)
  }, [rascunho.pronto, rascunho.restaurado, setPendentes])

  const { salvar: salvarRascunho } = rascunho
  // Depois da primeira restauração, cada alteração relevante atualiza o rascunho.
  // O número automático não é gravado: ele é recalculado ao reabrir.
  useEffect(() => {
    if (!restaurou.current) return
    const atual: Rascunho = {
      iniciado_em: agora.toISOString(),
      // Só o número digitado: o automático é recalculado ao reabrir
      numero: numeroDigitado ?? '',
      familia: family,
      ficha,
      observacoes_multiplas: observacoesMultiplas,
      observacoes: notes,
      midias: pendentes,
    }
    if (!rascunhoVazio(atual)) salvarRascunho(atual)
  }, [agora, numeroDigitado, family, ficha, observacoesMultiplas, notes, pendentes, salvarRascunho])

  /** Descarta o rascunho persistido e volta todos os campos ao estado inicial. */
  async function handleDescartarRascunho() {
    await rascunho.descartar()
    setAgora(new Date())
    setNumeroDigitado(null)
    setFamily('')
    setFicha(EMPTY_FICHA)
    setObservacoesMultiplas({})
    setNotes('')
    setPendentes([])
    setRecuperado(false)
  }

  /** Atualiza somente o campo informado, preservando os demais valores da ficha. */
  function updateFicha(field: keyof FichaValues, value: string) {
    setFicha(current => ({ ...current, [field]: value }))
  }

  /** Renderiza um campo textual; o primeiro campo não recebe margem superior. */
  function renderCampoTexto(campo: FichaColetaFieldName, primeiro = false) {
    const definicao = DEFINICAO_CAMPO.get(campo)
    return (
      <View key={campo}>
        <Text style={primeiro ? styles.labelFirst : styles.label}>{ROTULO_NO_CARD[campo] ?? definicao?.rotulo}</Text>
        <TextInput
          style={styles.input}
          value={ficha[campo]}
          onChangeText={value => updateFicha(campo, value)}
          placeholder={definicao?.exemplo}
          placeholderTextColor={colors.placeholder}
        />
      </View>
    )
  }

  /**
   * Monta o payload conforme o modo, registra o evento e remove o rascunho
   * somente após o sucesso. O registro fica no aparelho até sincronizar.
   */
  async function handleSave() {
    if (saveDisabled) return
    setSaveError(null)

    // Dados comuns aos dois modos. Sem localização, o registro ainda pode ser
    // salvo offline, por isso as coordenadas são enviadas como null.
    const base = {
      data_captura: agora.toISOString(),
      latitude: localizacao.coords?.latitude ?? null,
      longitude: localizacao.coords?.longitude ?? null,
      altitude: localizacao.coords?.altitude ?? null,
      observacoes: notes.trim() || null,
    }

    // Coleta inclui a ficha estruturada; diário usa somente os dados comuns.
    const eventoPayload: CriarEventoPayload = isCollection
      ? {
          ...base,
          tipo: 'COLETA',
          numero_coleta: numero || null,
          coleta: {
            ...fichaColetaParaPayload(fichaComObservacoesMultiplas(ficha, observacoesMultiplas)),
            familia: family.trim() || null,
          },
        }
      : { ...base, tipo: 'DIARIO' }

    try {
      // Os anexos seguem junto ao evento para a fila de sincronização.
      await registrar(eventoPayload, pendentes.map(item => item.payload))
      await rascunho.descartar()
      toast({
        tipo: 'sucesso',
        titulo: isCollection ? 'Coleta salva' : 'Diário salvo',
        mensagem: 'Salvo no aparelho. Será enviado no próximo "Sincronizar".',
      })
      // `sair(...)` libera o bloqueio de navegação (confirmação de saída) antes de voltar
      sair(() => navigation.goBack())
    } catch (error) {
      setSaveError(getUserFacingHttpError(error, 'Erro ao salvar o registro no aparelho.'))
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={colors.background} />

        {/* Cabeçalho fixo com botão voltar e título do modo atual */}
        <View style={styles.header}>
          <TouchableOpacity hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} onPress={() => navigation.goBack()}>
            <ArrowLeft color={colors.textPrimary} size={22} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{config.title}</Text>
          <View style={{ width: 22 }} />
        </View>

        {/* Aviso persistente quando o dispositivo está sem conexão */}
        <OfflineBanner />

        {/* Linha com status do GPS e data/hora capturada na abertura do formulário */}
        <View style={styles.metaRow}>
          <LocalizacaoChip localizacao={localizacao} />
          <View style={styles.metaChip}>
            <Clock size={14} color={colors.textSecondary} />
            <Text style={styles.metaText}>{dataHora}</Text>
          </View>
        </View>

        {/* Banner exibido apenas quando um rascunho anterior foi restaurado */}
        {recuperado ? <RascunhoBanner onDescartar={handleDescartarRascunho} /> : null}

        <ScrollView contentContainerStyle={[styles.content, styles.cards]} keyboardShouldPersistTaps="handled">
          {isCollection ? (
            <>
              {/* Seção 1 (Coleta): numeração do exemplar, família e campos de identificação */}
              <CardFicha titulo="Identificação">
                <Text style={styles.labelFirst}>Nº da coleta</Text>
                <TextInput
                  style={styles.input}
                  value={collectionIdentifier}
                  onChangeText={value => setNumeroDigitado(value.replace(/\D/g, ''))}
                  keyboardType="number-pad"
                />
                {/* Alerta quando o número digitado já existe na expedição e será mesclado */}
                {juntaComExistente ? (
                  <Text style={styles.fieldHint}>
                    Já existe a coleta Nº {numero} nesta expedição: este registro e as evidências serão juntados a ela.
                  </Text>
                ) : null}

                <Text style={styles.label}>Família</Text>
                <FamiliaInput value={family} onChangeText={setFamily} disabled={isSaving} />

                {CAMPOS_IDENTIFICACAO.map(campo => renderCampoTexto(campo))}
              </CardFicha>

              {/* Seção 2 (Coleta): local da coleta com autocomplete da expedição e campos complementares */}
              <CardFicha titulo="Local">
                <Text style={styles.labelFirst}>Local da coleta</Text>
                <LocalColetaInput ficha={ficha} locais={locaisColeta} onChange={setFicha} cidadeUnica={cidadeUnica} />
                {CAMPOS_LOCAL.map(campo => renderCampoTexto(campo))}
              </CardFicha>

              {/* Seções dinâmicas da ficha botânica: chips de escolha + campos de texto + observação extra */}
              {SECOES_COLETA.map(secao => {
                const campoOpcoes = secao.opcoes
                const rotuloObservacao = campoOpcoes ? ROTULO_OBSERVACAO_MULTIPLA[campoOpcoes] : undefined
                return (
                  <CardFicha
                    key={secao.titulo}
                    titulo={secao.titulo}
                    dica={campoOpcoes ? dicaDeEscolha(campoOpcoes) : undefined}
                  >
                    {campoOpcoes ? (
                      <OpcoesChips
                        campo={campoOpcoes}
                        valor={ficha[campoOpcoes]}
                        onChange={valor => updateFicha(campoOpcoes, valor)}
                        disabled={isSaving}
                      />
                    ) : null}
                    {secao.campos.map((campo, indice) => renderCampoTexto(campo, !campoOpcoes && indice === 0))}
                    {campoOpcoes && rotuloObservacao ? (
                      <>
                        <Text style={styles.label}>{rotuloObservacao}</Text>
                        <TextInput
                          style={styles.input}
                          value={observacoesMultiplas[campoOpcoes] ?? ''}
                          onChangeText={value => setObservacoesMultiplas(atual => ({ ...atual, [campoOpcoes]: value }))}
                          placeholderTextColor={colors.placeholder}
                        />
                      </>
                    ) : null}
                  </CardFicha>
                )
              })}
            </>
          ) : null}

          {/* Campo livre compartilhado pelos dois modos (Observações na Coleta / Descrição no Diário) */}
          <CardFicha titulo={isCollection ? 'Observações' : 'Descrição'}>
            <TextInput
              style={[styles.textArea, !isCollection && styles.diaryTextArea]}
              value={notes}
              onChangeText={setNotes}
              placeholder={config.descriptionPlaceholder}
              placeholderTextColor={colors.placeholder}
              multiline
              numberOfLines={isCollection ? 5 : 10}
            />
          </CardFicha>

          {/* Card de revisão das mídias anexadas (fica oculto quando não há anexos) */}
          <CardMidiasAssociadas multimidia={multimidia} disabled={isSaving} />
        </ScrollView>

        {/* Rodapé fixo com atalhos de captura (foto/vídeo/áudio), erro e botão Salvar */}
        <RodapeAcoes
          multimidia={multimidia}
          saveLabel={config.saveLabel}
          salvando={isSaving}
          saveDisabled={saveDisabled}
          onSalvar={handleSave}
          erro={saveError}
        />
      </View>
    </SafeAreaView>
  )
}
