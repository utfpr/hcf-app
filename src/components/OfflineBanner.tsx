import { StyleSheet, Text, View } from 'react-native'
import { WifiOff } from 'lucide-react-native'

import { useConexao } from '@/libraries/network/conexao'
import { colors } from '@/theme/colors'

/**
 * Faixa exibida no topo quando o aparelho está sem internet,
 * lembrando ao usuário que os dados continuam salvos localmente no dispositivo.
 */
export function OfflineBanner() {
  // Hook que monitora em tempo real se há conexão com a internet
  const { online } = useConexao()

  // Em React, retornar `null` faz o componente não desenhar nada na tela
  if (online) return null

  return (
    // `accessibilityRole="alert"` avisa automaticamente leitores de tela quando a faixa aparece
    <View style={styles.banner} accessibilityRole="alert">
      <WifiOff size={14} color={colors.bell} />
      <Text style={styles.text}>Sem internet — tudo fica salvo no aparelho</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(242, 201, 76, 0.12)',
  },
  text: {
    color: colors.bell,
    fontSize: 12,
  },
})
