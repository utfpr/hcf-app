import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { FileClock } from 'lucide-react-native'

import { colors } from '@/theme/colors'

/**
 * Faixa discreta exibida no topo de formulários quando um rascunho local foi restaurado.
 *
 * Como funciona na prática:
 * 1. Quando o usuário reabre um formulário interrompido, `useRascunho` devolve os dados
 *    salvos no aparelho e a tela exibe `<RascunhoBanner onDescartar={...} />`.
 * 2. Se o usuário tocar em "Descartar", `onDescartar` limpa o rascunho na `OfflineStore`
 *    e reinicia os campos para começar do zero.
 */

/** Avisa que o formulário veio de um rascunho salvo, com a opção de começar do zero */
export function RascunhoBanner({ onDescartar }: { onDescartar: () => void }) {
  return (
    <View style={styles.banner}>
      <FileClock size={14} color={colors.accent} />
      <Text style={styles.text}>Rascunho recuperado</Text>
      {/* `hitSlop` amplia a área de toque de "Descartar" sem aumentar visualmente o texto */}
      <TouchableOpacity onPress={onDescartar} hitSlop={8}>
        <Text style={styles.action}>Descartar</Text>
      </TouchableOpacity>
    </View>
  )
}

// Estilos visuais da faixa de rascunho seguindo as cores de destaque do tema
const styles = StyleSheet.create({
  /** Container horizontal com fundo suave de destaque e cantos arredondados. */
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.backgroundAccent,
  },
  /** Texto informativo que ocupa todo o espaço livre à esquerda do botão. */
  text: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 13,
  },
  /** Link de ação "Descartar" destacado com a cor principal do app. */
  action: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
})
