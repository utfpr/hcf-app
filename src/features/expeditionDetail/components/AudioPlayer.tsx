import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Pause, Play } from 'lucide-react-native'
import Video, { type VideoRef } from 'react-native-video'

import type { Evidencia } from '@/features/evento/types'
import { arquivoUrl } from '@/features/evento/utils'
import { colors } from '@/theme/colors'

/**
 * Reprodutor de áudio embutido nos cards de registro (`RegistroCard`).
 *
 * Como funciona na prática:
 * - Usa o componente `<Video>` da biblioteca `react-native-video` com dimensões zeradas
 *   (player invisível) para tocar arquivos de áudio locais ou remotos via `arquivoUrl`.
 * - A tela pai (`ExpeditionDetailScreen`) coordena qual evidência está ativa (`audioAtivoId`),
 *   garantindo que apenas um áudio toque por vez e que o áudio pare ao abrir foto/vídeo ou formulário.
 * - Permite pausar/retomar, avançar tocando na barra de progresso (seek) e tentar novamente em caso de erro.
 */

/**
 * Formata uma duração em segundos para o padrão `m:ss` (ex.: `65` -> `"1:05"`).
 */
function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const min = Math.floor(total / 60)
  const sec = total % 60
  return `${min}:${String(sec).padStart(2, '0')}`
}

/** Propriedades recebidas pelo `AudioPlayer`. */
interface AudioPlayerProps {
  /** Evidência do tipo áudio que será reproduzida. */
  evidencia: Evidencia
  // Só um áudio toca por vez: o pai controla qual está ativo
  /** Indica se este player é o único atualmente ativo na tela. */
  ativo: boolean
  /** Notifica o componente pai para marcar este áudio como o ativo do momento. */
  onActivate: () => void
}

/**
 * Player compacto de áudio com botão play/pause, barra de progresso clicável e contador de tempo.
 */
export function AudioPlayer({ evidencia, ativo, onActivate }: AudioPlayerProps) {
  // Referência imperativa para reposicionar a agulha de reprodução (`seek`)
  const playerRef = useRef<VideoRef>(null)
  // Estados de reprodução, carregamento, erro e progresso atual
  const [playing, setPlaying] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  // Largura medida da barra de progresso para converter toque em segundos
  const [barWidth, setBarWidth] = useState(0)
  // Muda a key do player para recarregar o arquivo ao tentar de novo após um erro
  const [tentativa, setTentativa] = useState(0)

  // Outro áudio foi iniciado (ou a tela abriu o visualizador): para este
  useEffect(() => {
    if (!ativo) {
      setPlaying(false)
      setLoaded(false)
      setPosition(0)
    }
  }, [ativo])

  /**
   * Alterna entre reproduzir e pausar. Se houve erro anterior, limpa o erro,
   * incrementa `tentativa` para remontar o `<Video>` e reinicia a reprodução.
   */
  function handleToggle() {
    if (error) {
      setError(false)
      setLoaded(false)
      setTentativa(t => t + 1)
      if (!ativo) onActivate()
      setPlaying(true)
      return
    }
    if (!ativo) onActivate()
    setPlaying(p => !p)
  }

  /**
   * Calcula o instante proporcional ao ponto tocado na barra de progresso
   * e move a reprodução para esse segundo.
   */
  function handleSeek(locationX: number) {
    if (!loaded || !duration || !barWidth) return
    const time = (locationX / barWidth) * duration
    playerRef.current?.seek(time)
    setPosition(time)
  }

  // Percentual normalizado entre 0 e 1 para preencher visualmente a barra
  const progress = duration ? Math.min(position / duration, 1) : 0
  // Mostra spinner enquanto o usuário pediu Play e o arquivo ainda está carregando
  const carregando = ativo && playing && !loaded && !error

  return (
    <View style={styles.container}>
      {/* Botão circular de Play / Pause / Carregando */}
      <TouchableOpacity style={styles.button} onPress={handleToggle} hitSlop={8}>
        {carregando ? (
          <ActivityIndicator size="small" color={colors.onAccent} />
        ) : playing ? (
          <Pause size={16} color={colors.onAccent} />
        ) : (
          <Play size={16} color={colors.onAccent} />
        )}
      </TouchableOpacity>

      {/* Nome do arquivo e barra de progresso (ou mensagem de erro) */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>{evidencia.nome}</Text>
        {error ? (
          <Text style={styles.error}>Não foi possível tocar o áudio.</Text>
        ) : (
          <View style={styles.progressRow}>
            {/* Área clicável que mede a largura total da trilha e permite dar seek */}
            <Pressable
              style={styles.track}
              onLayout={e => setBarWidth(e.nativeEvent.layout.width)}
              onPress={e => handleSeek(e.nativeEvent.locationX)}
              hitSlop={{ top: 10, bottom: 10 }}
            >
              <View style={[styles.fill, { width: `${progress * 100}%` }]} />
            </Pressable>
            <Text style={styles.time}>
              {formatTime(position)}{duration ? ` / ${formatTime(duration)}` : ''}
            </Text>
          </View>
        )}
      </View>

      {/* Player invisível: só existe enquanto este áudio está ativo */}
      {ativo ? (
        <Video
          key={tentativa}
          ref={playerRef}
          source={{ uri: arquivoUrl(evidencia) }}
          paused={!playing}
          style={styles.hidden}
          progressUpdateInterval={250}
          onLoad={e => {
            setLoaded(true)
            setDuration(e.duration)
          }}
          onProgress={e => setPosition(e.currentTime)}
          onEnd={() => {
            setPlaying(false)
            setPosition(0)
            playerRef.current?.seek(0)
          }}
          onError={() => {
            setError(true)
            setPlaying(false)
          }}
        />
      ) : null}
    </View>
  )
}

/** Estilos do reprodutor compacto de áudio. */
const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  button: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 6,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 12,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  track: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderAlt,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  /** `tabular-nums` mantém a largura dos dígitos fixa para o timer não tremer durante a reprodução. */
  time: {
    color: colors.textSecondary,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  error: {
    color: colors.danger,
    fontSize: 11,
  },
  /** Mantém o componente `<Video>` oculto visualmente, usando apenas seu motor de áudio. */
  hidden: {
    width: 0,
    height: 0,
  },
})
