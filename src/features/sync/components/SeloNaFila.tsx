import { StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { Clock } from 'lucide-react-native'

import { colors } from '@/theme/colors'

/**
 * Selo visual discreto que indica que um arquivo (como foto/evidência) foi salvo
 * offline no aparelho e aguarda o próximo envio para o servidor.
 *
 * Conecta-se ao tema do aplicativo (`colors.bell`) para manter a mesma identidade
 * visual de itens pendentes exibidos em cards de eventos e expedições.
 */

/** Propriedades aceitas pelo componente `<SeloNaFila>`. */
interface SeloNaFilaProps {
  // Só "Na fila", para miniaturas e linhas apertadas
  /** Quando `true`, exibe apenas o rótulo curto "Na fila" para caber em miniaturas e espaços reduzidos. */
  compacto?: boolean
  /** Estilos adicionais aplicados ao contêiner do selo (ex.: margens ou posicionamento). */
  style?: ViewStyle
}

/** Arquivo guardado no aparelho que sobe no próximo "Sincronizar". Mesma cor do "Pendente". */
export function SeloNaFila({ compacto = false, style }: SeloNaFilaProps) {
  return (
    <View style={[styles.selo, style]}>
      {/* Ícone de relógio reforçando que o envio está aguardando na fila */}
      <Clock size={12} color={colors.bell} />
      <Text style={styles.texto}>{compacto ? 'Na fila' : 'Na fila · enviado ao sincronizar'}</Text>
    </View>
  )
}

// Estilos do selo: pílula translúcida em tom amarelo de alerta ("Pendente")
const styles = StyleSheet.create({
  /** Contêiner em linha com fundo translúcido ajustado ao tamanho do texto. */
  selo: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(242, 201, 76, 0.15)',
  },
  /** Texto compacto em destaque com a mesma cor do ícone de relógio. */
  texto: { color: colors.bell, fontSize: 11, fontWeight: '600' },
})
