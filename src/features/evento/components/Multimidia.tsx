import { useEffect, useRef } from 'react'
import { ActivityIndicator, Animated, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Camera, FileText, Mic, Pause, Play, Square, Upload, Video, X } from 'lucide-react-native'
import VideoPlayer from 'react-native-video'

import { colors } from '@/theme/colors'

import { descricaoAnexo, type MultimidiaState } from '../hooks/useMultimidia'

import { useEffect, useRef } from 'react'
import { ActivityIndicator, Animated, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Camera, FileText, Mic, Pause, Play, Square, Upload, Video, X } from 'lucide-react-native'
import VideoPlayer from 'react-native-video'

import { colors } from '@/theme/colors'

import { descricaoAnexo, type MultimidiaState } from '../hooks/useMultimidia'

/**
 * Componentes visuais da seção "Multimídia" para captura, seleção, pré-visualização e validação de anexos.
 *
 * Papel no app:
 * - Fornece peças reutilizáveis conectadas ao estado de `useMultimidia`:
 *   - `<ValidadorVideos>`: players ocultos que leem a duração de vídeos escolhidos.
 *   - `<BotoesMidia>`: barra de botões (Foto, Vídeo, Áudio, Arquivo/Galeria) + banner de gravação.
 *   - `<ListaAnexos>`: lista dos arquivos pendentes no aparelho com preview/player de áudio e remoção.
 *   - `<Multimidia>`: composição completa (usada, por exemplo, no modal "Adicionar evidência").
 */

/** Propriedades base compartilhadas pelos subcomponentes de multimídia. */
interface PecaProps {
  /** Estado e funções retornados pelo hook `useMultimidia`. */
  state: MultimidiaState
  // Bloqueia os botões, por exemplo enquanto as evidências estão sendo enviadas
  /** Quando `true`, desabilita as interações do usuário (ex.: durante o envio). */
  disabled?: boolean
}

/** Propriedades específicas da barra de botões de captura/upload (`BotoesMidia` e `Multimidia`). */
interface BotoesMidiaProps extends PecaProps {
  // Lembrete: só foto (câmera e galeria), sem vídeo nem áudio
  /** Oculta vídeo e áudio, deixando apenas captura de foto e seleção da galeria. */
  apenasFotos?: boolean
  // Rodapé fixo: todos os botões numa linha, ícone sobre o rótulo
  /** Usa layout compacto em linha única com ícone acima do texto (para o `RodapeAcoes`). */
  compacto?: boolean
}

/** Área extra de toque (em px) ao redor de botões pequenos para facilitar o clique em telas móveis. */
const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 }

/** Indicador visual pulsando enquanto o microfone está gravando */
function BannerGravacao({ recordTime, onStop }: { recordTime: string; onStop: () => void }) {
  // Valor animado de opacidade para o ponto vermelho piscar continuamente durante a gravação
  const pulso = useRef(new Animated.Value(1)).current

  useEffect(() => {
    const animacao = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 0.25, duration: 550, useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 1, duration: 550, useNativeDriver: true }),
      ]),
    )
    animacao.start()
    // Interrompe a animação ao desmontar o banner para não vazar timers/processamento
    return () => animacao.stop()
  }, [pulso])

  return (
    <View style={styles.recordingBanner}>
      <Animated.View style={[styles.recordingDot, { opacity: pulso }]} />
      <View style={styles.recordingInfo}>
        <Text style={styles.recordingTitle}>Gravando áudio...</Text>
        <Text style={styles.recordingTimer}>{recordTime}</Text>
      </View>
      <TouchableOpacity
        style={styles.stopButton}
        onPress={onStop}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Parar gravação de áudio"
      >
        <Square size={12} color="#FFFFFF" fill="#FFFFFF" />
        <Text style={styles.stopButtonText}>Parar</Text>
      </TouchableOpacity>
    </View>
  )
}

/**
 * Players ocultos que leem a duração dos vídeos escolhidos. Precisam ficar montados
 * mesmo com a lista de anexos fora da tela, senão o salvar fica bloqueado esperando.
 */
export function ValidadorVideos({ state }: Pick<PecaProps, 'state'>) {
  return (
    <>
      {state.pendentes.filter(item => item.tipo === 'video' && item.validandoDuracao).map(item => (
        <VideoPlayer
          key={`duracao-${item.id}`}
          source={{ uri: item.payload.arquivo.uri }}
          paused
          style={styles.hiddenVideo}
          onLoad={evento => state.validarDuracaoVideo(item.id, evento.duration)}
          onError={() => state.rejeitarVideoSemDuracao(item.id)}
        />
      ))}
    </>
  )
}

/**
 * Barra de botões de captura/seleção de mídia (Foto, Vídeo, Áudio e Arquivo/Galeria)
 * e banner de gravação ativa quando `isRecording` é verdadeiro.
 */
export function BotoesMidia({ state, disabled = false, apenasFotos = false, compacto = false }: BotoesMidiaProps) {
  const { isRecording, recordTime, isCapturing } = state
  const botao = [styles.mediaButton, compacto && styles.mediaButtonCompacto]
  const texto = [styles.mediaButtonText, compacto && styles.mediaButtonTextCompacto]

  return (
    <View>
      {!apenasFotos && isRecording ? (
        <BannerGravacao recordTime={recordTime} onStop={state.alternarGravacao} />
      ) : null}

      <View style={[styles.mediaRow, compacto && styles.mediaRowCompacta]}>
        <TouchableOpacity style={botao} onPress={state.capturarFoto} disabled={disabled || state.busy}>
          {isCapturing
            ? <ActivityIndicator size="small" color={colors.onAccent} />
            : <Camera size={16} color={colors.onAccent} />}
          <Text style={texto} numberOfLines={1} adjustsFontSizeToFit>Foto</Text>
        </TouchableOpacity>

        {apenasFotos ? null : (
          <TouchableOpacity style={botao} onPress={state.capturarVideo} disabled={disabled || state.busy}>
            <Video size={16} color={colors.onAccent} />
            <Text style={texto} numberOfLines={1} adjustsFontSizeToFit>Vídeo</Text>
          </TouchableOpacity>
        )}

        {apenasFotos ? null : (
          // O botão de áudio permanece clicável mesmo durante `isRecording` para permitir parar a gravação
          <TouchableOpacity
            style={[...botao, isRecording && styles.mediaButtonRecording]}
            onPress={state.alternarGravacao}
            disabled={disabled || isCapturing}
          >
            {isRecording
              ? <Square size={14} color={colors.danger} fill={colors.danger} />
              : <Mic size={16} color={colors.onAccent} />}
            <Text style={[...texto, isRecording && styles.mediaButtonTextRecording]} numberOfLines={1} adjustsFontSizeToFit>
              {isRecording ? 'Parar' : 'Áudio'}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={botao} onPress={state.upload} disabled={disabled || state.busy}>
          <Upload size={16} color={colors.onAccent} />
          <Text style={texto} numberOfLines={1} adjustsFontSizeToFit>
            {apenasFotos ? 'Galeria' : 'Arquivo'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

/** Anexos ainda no aparelho, que sobem no próximo "Sincronizar" */
export function ListaAnexos({ state, disabled = false }: PecaProps) {
  const { pendentes, isRecording, playingId } = state

  return (
    <>
      {pendentes.map(item => (
        <View key={item.id} style={styles.previewRow}>
          {/* Escolhe a miniatura conforme o tipo: imagem real, botão play/pause para áudio ou ícone genérico */}
          {item.tipo === 'imagem' ? (
            <Image source={{ uri: item.payload.arquivo.uri }} style={styles.thumb} />
          ) : item.tipo === 'audio' ? (
            <TouchableOpacity
              style={[styles.thumb, styles.thumbIcon]}
              onPress={() => state.alternarReproducao(item)}
              disabled={isRecording}
            >
              {playingId === item.id
                ? <Pause size={18} color={colors.accent} />
                : <Play size={18} color={colors.textSecondary} />}
            </TouchableOpacity>
          ) : (
            <View style={[styles.thumb, styles.thumbIcon]}>
              {item.tipo === 'video'
                ? <Video size={18} color={colors.textSecondary} />
                : <FileText size={18} color={colors.textSecondary} />}
            </View>
          )}
          <View style={styles.previewInfo}>
            <Text style={styles.previewName} numberOfLines={1}>{item.payload.nome}</Text>
            {item.validandoDuracao ? (
              <Text style={styles.previewMeta}>Verificando duração do vídeo...</Text>
            ) : (
              <Text style={styles.previewMeta}>{descricaoAnexo(item)}</Text>
            )}
          </View>
          <TouchableOpacity onPress={() => state.remover(item.id)} disabled={disabled} hitSlop={HIT_SLOP}>
            <X size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      ))}
    </>
  )
}

/** Botões e lista juntos, como no modal "Adicionar evidência" */
export function Multimidia({ state, disabled = false, apenasFotos = false }: Omit<BotoesMidiaProps, 'compacto'>) {
  return (
    <View>
      <ValidadorVideos state={state} />
      <BotoesMidia state={state} disabled={disabled} apenasFotos={apenasFotos} />
      {state.error ? <Text style={styles.error}>{state.error}</Text> : null}
      <ListaAnexos state={state} disabled={disabled} />
    </View>
  )
}

/** Folha de estilos dos botões de mídia, banner de gravação, lista de previews e player oculto. */
const styles = StyleSheet.create({
  /** Faixa destacada em vermelho exibida enquanto o microfone está gravando. */
  recordingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  /** Ponto circular pulsante indicador de gravação ativa. */
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.danger,
  },
  /** Área central do banner alinhando o texto "Gravando áudio..." e o cronômetro. */
  recordingInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 8,
  },
  /** Título do banner de gravação. */
  recordingTitle: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  /** Cronômetro com dígitos monoespaçados (`tabular-nums`) para evitar saltos visuais a cada segundo. */
  recordingTimer: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  /** Botão vermelho de "Parar" dentro do banner de gravação. */
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.danger,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  /** Texto do botão "Parar" no banner. */
  stopButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  /** Grade padrão dos botões de mídia (2 colunas com quebra de linha). */
  mediaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
  },
  /** Variante compacta em linha única sem quebra para o rodapé fixo. */
  mediaRowCompacta: {
    flexWrap: 'nowrap',
    gap: 8,
    marginBottom: 8,
  },
  /** Estilo base de cada botão de mídia (Foto, Vídeo, Áudio, Arquivo). */
  mediaButton: {
    width: '47%',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  /** Ajuste do botão no modo compacto (largura flexível, ícone em cima do texto). */
  mediaButtonCompacto: {
    width: undefined,
    flex: 1,
    flexDirection: 'column',
    paddingVertical: 8,
    gap: 2,
  },
  /** Destaque vermelho aplicado ao botão de áudio enquanto grava. */
  mediaButtonRecording: {
    borderColor: colors.danger,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
  },
  /** Texto padrão dos botões de mídia. */
  mediaButtonText: { color: colors.onAccent, fontSize: 13 },
  /** Texto menor para caber nos botões compactos do rodapé. */
  mediaButtonTextCompacto: { fontSize: 12 },
  /** Cor e peso do texto "Parar" durante gravação ativa. */
  mediaButtonTextRecording: { color: colors.danger, fontWeight: '700' },
  /** Mensagem de erro exibida abaixo dos botões no componente completo `<Multimidia>`. */
  error: {
    color: colors.danger,
    fontSize: 12,
    marginBottom: 12,
  },
  /** Linha de pré-visualização de um anexo pendente na fila local. */
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    padding: 8,
    marginBottom: 8,
  },
  /** Miniatura quadrada da imagem ou do ícone do anexo. */
  thumb: { width: 44, height: 44, borderRadius: 8 },
  /** Fundo e centralização quando a miniatura é um ícone (áudio, vídeo ou arquivo). */
  thumbIcon: {
    backgroundColor: colors.borderAlt,
    justifyContent: 'center',
    alignItems: 'center',
  },
  /** Dimensão zerada para o player invisível que valida a duração dos vídeos. */
  hiddenVideo: {
    width: 0,
    height: 0,
  },
  /** Coluna flexível com o nome e os metadados do anexo. */
  previewInfo: { flex: 1 },
  /** Nome do arquivo truncado em uma linha. */
  previewName: { color: colors.textPrimary, fontSize: 12 },
  /** Subtítulo com tipo + tamanho/duração ou aviso de verificação de vídeo. */
  previewMeta: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
})
