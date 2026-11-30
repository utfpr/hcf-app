import { MaterialDesignIcons } from '@react-native-vector-icons/material-design-icons'
import { ReactNode } from 'react'
import {
  StyleSheet,
  Text,
  // Renomeado com `as` para não colidir com o nome do nosso componente `TextInput`
  TextInput as ReactNativeTextInput,
  View,
} from 'react-native'

/** Propriedades aceitas pelo campo de texto padrão de formulários (`TextInput`). */
export interface TextInputProps {
  /** Rótulo exibido acima da caixa de texto (opcional). */
  label?: string
  /** Texto de exemplo exibido quando o campo está vazio. */
  placeholder?: string
  /** Valor atual do campo. */
  value?: string
  /** Função chamada a cada alteração no texto digitado. */
  onChangeText?: (text: string) => void
  /** Função chamada quando o usuário sai do campo (útil para disparar validação). */
  onBlur?: () => void
  /** Mensagem de erro exibida em vermelho abaixo do campo (também destaca a borda). */
  error?: string
  /** Quando `true`, mascara os caracteres digitados (usado por `PasswordInput`). */
  secureTextEntry?: boolean
  /** Tipo de teclado exibido no celular (ex.: `'email-address'` mostra o `@`). */
  keyboardType?: 'default' | 'email-address'
  /** Dica de preenchimento automático usada principalmente no Android. */
  autoComplete?: 'email' | 'password' | 'off'
  /** Dica equivalente usada pelo preenchimento automático do iOS. */
  textContentType?: 'emailAddress' | 'password'
  /** Elemento opcional renderizado à direita dentro da caixa (ex.: ícone de olho na senha). */
  accessory?: ReactNode
}

/**
 * Campo de entrada de texto com suporte a rótulo (`label`), acessório à direita
 * e exibição padronizada de erros de validação.
 */
export function TextInput({
  label,
  placeholder,
  value,
  onChangeText,
  onBlur,
  error,
  secureTextEntry,
  keyboardType = 'default',
  autoComplete,
  textContentType,
  accessory,
}: TextInputProps) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      {/* Aplica borda vermelha mais espessa quando há mensagem de erro */}
      <View style={[styles.inputContainer, error ? styles.inputError : null]}>
        <ReactNativeTextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoComplete={autoComplete}
          textContentType={textContentType}
          // Evita que o teclado coloque a primeira letra em maiúscula (ex.: e-mails e logins)
          autoCapitalize="none"
        />
        {accessory}
      </View>

      {/* Linha com ícone de alerta e texto explicativo exibida apenas quando há erro */}
      {error ? (
        <View style={styles.errorRow}>
          <MaterialDesignIcons name="alert-circle-outline" size={14} color={ERROR_TEXT_COLOR} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  )
}

const ERROR_TEXT_COLOR = '#FCA5A5'

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 16,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    height: 52,
    paddingHorizontal: 14,
  },
  inputError: {
    borderColor: '#EF4444',
    borderWidth: 2,
  },
  input: {
    flex: 1,
    color: '#111827',
    fontSize: 15,
    paddingVertical: 0,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  errorText: {
    color: ERROR_TEXT_COLOR,
    fontSize: 12,
    marginLeft: 4,
  },
})
