import { MaterialDesignIcons } from '@react-native-vector-icons/material-design-icons'
import { useState } from 'react'
import { StyleSheet, TouchableOpacity } from 'react-native'

import { TextInput, TextInputProps } from './TextInput'

/**
 * Herda todas as propriedades de `TextInput`, exceto `secureTextEntry` e `accessory`,
 * porque este componente já controla a ocultação da senha e o botão do olhinho.
 */
type PasswordInputProps = Omit<TextInputProps, 'secureTextEntry' | 'accessory'>

/**
 * Campo de senha construído sobre o `TextInput`, adicionando o botão de olho
 * à direita para alternar entre ocultar e revelar os caracteres digitados.
 */
export function PasswordInput(props: PasswordInputProps) {
  // Por padrão a senha começa oculta (`visible = false`)
  const [visible, setVisible] = useState(false)

  return (
    <TextInput
      // Repassa todas as props recebidas (label, value, error, onChangeText, etc.)
      {...props}
      secureTextEntry={!visible}
      // Dicas para o Android/iOS oferecerem preenchimento automático de senha
      autoComplete={props.autoComplete ?? 'password'}
      textContentType={props.textContentType ?? 'password'}
      // Renderiza o botão do olhinho no slot direito (`accessory`) do `TextInput`
      accessory={(
        <TouchableOpacity
          style={styles.eyeButton}
          onPress={() => setVisible((current) => !current)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}>
          <MaterialDesignIcons
            name={visible ? 'eye-off-outline' : 'eye-outline'}
            size={22}
            color="#6B7280"
          />
        </TouchableOpacity>
      )}
    />
  )
}

const styles = StyleSheet.create({
  eyeButton: {
    paddingLeft: 8,
  },
})
