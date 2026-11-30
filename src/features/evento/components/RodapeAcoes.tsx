import { ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Check } from 'lucide-react-native'

import { useTeclado } from '@/hooks/useTeclado'
import { colors } from '@/theme/colors'

import type { MultimidiaState } from '../hooks/useMultimidia'

import { BotoesMidia, ValidadorVideos } from './Multimidia'

import { ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Check } from 'lucide-react-native'

import { useTeclado } from '@/hooks/useTeclado'
import { colors } from '@/theme/colors'

import type { MultimidiaState } from '../hooks/useMultimidia'

import { BotoesMidia, ValidadorVideos } from './Multimidia'

/**
 * Rodapé fixo de ações dos formulários de coleta e lembrete/diário.
 *
 * Papel no app:
 * - Mantém os botões de captura de mídia (`BotoesMidia`) e o botão principal de salvar
 *   sempre acessíveis na base da tela.
 * - Mantém `<ValidadorVideos>` montado mesmo quando o rodapé fica oculto (ex.: teclado aberto),
 *   garantindo que vídeos recém-selecionados continuem sendo validados em segundo plano.
 * - Oculta-se automaticamente quando o teclado virtual abre, exceto durante uma gravação
 *   de áudio para que o cronômetro e o botão "Parar" permaneçam visíveis.
 */

/** Propriedades aceitas pelo componente `<RodapeAcoes>`. */
interface RodapeAcoesProps {
  /** Estado e ações retornados por `useMultimidia`. */
  multimidia: MultimidiaState
  // Lembrete: só Foto e Galeria
  /** Quando `true`, restringe os botões de mídia a foto e galeria (usado no lembrete). */
  apenasFotos?: boolean
  /** Rótulo exibido no botão principal quando ocioso (ex.: "Salvar Coleta"). */
  saveLabel: string
  /** Indica que o salvamento do formulário está em andamento. */
  salvando: boolean
  /** Desabilita o botão de salvar (ex.: durante salvamento, gravação ou validação de vídeo). */
  saveDisabled: boolean
  /** Callback disparado ao pressionar o botão de salvar. */
  onSalvar: () => void
  /** Mensagem de erro vinda do formulário (tem prioridade sobre `multimidia.error`). */
  erro?: string | null
}

/**
 * Rodapé fixo dos formulários: os botões de mídia e o salvar ficam sempre à mão,
 * sem rolar até o começo do formulário. Os anexos ficam no card "Mídias associadas",
 * no fim do formulário, para o rodapé não cobrir os campos.
 * Some com o teclado aberto, a não ser durante uma gravação (o tempo continua à vista).
 */
export function RodapeAcoes({
  multimidia, apenasFotos = false, saveLabel, salvando, saveDisabled, onSalvar, erro,
}: RodapeAcoesProps) {
  const teclado = useTeclado()
  // A lista fica no fim do formulário; sem isto, o salvar travado não teria explicação à vista
  const verificandoVideo = multimidia.pendentes.some(item => item.validandoDuracao)
  const ocupado = salvando || verificandoVideo
  // Prioridade do rótulo: salvando > verificando vídeo > rótulo padrão do botão
  const textoSalvar = salvando ? 'Salvando...' : verificandoVideo ? 'Verificando vídeo...' : saveLabel

  const visivel = !teclado.visivel || multimidia.isRecording
  // Gravando com o teclado aberto: no Android a tela encolhe sozinha (adjustResize),
  // mas no iOS o teclado cobriria o rodapé e o tempo da gravação. Sobe por cima dele.
  const acimaDoTeclado = Platform.OS === 'ios' && teclado.visivel ? { marginBottom: teclado.altura } : null
  const mensagemErro = erro ?? multimidia.error

  return (
    <>
      {/* Fica fora da condição `visivel` para não interromper a validação de duração com o teclado aberto */}
      <ValidadorVideos state={multimidia} />

      {visivel ? (
        <View testID="rodape-acoes" style={[styles.rodape, acimaDoTeclado]}>
          {mensagemErro ? <Text style={styles.erro}>{mensagemErro}</Text> : null}

          <BotoesMidia state={multimidia} disabled={salvando} apenasFotos={apenasFotos} compacto />

          <TouchableOpacity
            style={[styles.salvar, saveDisabled && styles.salvarDesabilitado]}
            onPress={onSalvar}
            disabled={saveDisabled}
          >
            {ocupado ? <ActivityIndicator color={colors.onAccent} size="small" /> : <Check size={18} color={colors.onAccent} />}
            <Text style={styles.salvarTexto}>{textoSalvar}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </>
  )
}

/** Estilos visuais do rodapé fixo, mensagem de erro e botão de salvar. */
const styles = StyleSheet.create({
  /** Container do rodapé fixado na base com borda superior separadora. */
  rodape: {
    borderTopWidth: 1,
    borderTopColor: colors.borderAlt,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
  },
  /** Texto de erro exibido acima dos botões do rodapé. */
  erro: { color: colors.danger, fontSize: 12, marginBottom: 8, textAlign: 'center' },
  /** Botão principal de confirmação/salvamento em largura total. */
  salvar: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  /** Reduz a opacidade do botão de salvar quando desabilitado. */
  salvarDesabilitado: { opacity: 0.6 },
  /** Texto e alinhamento tipográfico do botão de salvar. */
  salvarTexto: { color: colors.onAccent, fontSize: 15, fontWeight: '500' },
})
