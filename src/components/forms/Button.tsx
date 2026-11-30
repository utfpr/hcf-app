import {
  MaterialDesignIcons,
  MaterialDesignIconsIconName,
} from '@react-native-vector-icons/material-design-icons'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

/** Propriedades aceitas pelo botão padrão de formulários (`Button`). */
export interface ButtonProps {
  /** Texto exibido no centro do botão. */
  title: string
  /** Quando `true`, troca o texto por um spinner e bloqueia novos toques. */
  loading?: boolean
  /** Desabilita o botão manualmente (fica sem interação e mais transparente). */
  disabled?: boolean
  /** Visual do botão: `'primary'` (verde preenchido) ou `'secondary'` (contornado). */
  variant?: 'primary' | 'secondary'
  /** Ícone exibido à esquerda do título (nomes em https://pictogrammers.com/library/mdi/). */
  icon?: MaterialDesignIconsIconName
  /** Função executada ao tocar no botão. */
  onPress?: () => void
}

/**
 * Botão reutilizável para ações principais e secundárias em formulários.
 * Já trata estado de carregamento (`loading`) para evitar envios duplicados.
 */
export function Button({
  title,
  loading = false,
  disabled,
  variant = 'primary',
  icon,
  onPress,
}: ButtonProps) {
  // O botão também fica desabilitado durante o carregamento para impedir cliques repetidos
  const isDisabled = disabled || loading
  const contentColor = variant === 'secondary' ? '#00B14F' : '#FFFFFF'

  return (
    <TouchableOpacity
      style={[
        styles.button,
        variant === 'secondary' && styles.buttonSecondary,
        isDisabled && styles.buttonDisabled,
      ]}
      disabled={isDisabled}
      activeOpacity={0.8}
      onPress={onPress}>
      {/* Durante o carregamento, mostra o indicador giratório no lugar de ícone + texto */}
      {loading ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <View style={styles.content}>
          {icon ? (
            <MaterialDesignIcons name={icon} size={20} color={contentColor} style={styles.icon} />
          ) : null}
          <Text style={[styles.text, { color: contentColor }]}>
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#00B14F',
    borderRadius: 8,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  buttonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#00B14F',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 8,
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
})
