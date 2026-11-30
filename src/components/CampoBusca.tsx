import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native'
import { Search, X } from 'lucide-react-native'

import { colors } from '@/theme/colors'

/** Propriedades aceitas pelo componente `CampoBusca`. */
interface CampoBuscaProps {
  /** Texto atual digitado na busca (controlado pelo componente pai). */
  value: string
  /** Função chamada sempre que o usuário digita ou limpa o campo. */
  onChangeText: (texto: string) => void
  /** Texto de dica exibido quando o campo está vazio. */
  placeholder: string
}

/**
 * Campo de busca com ícone de lupa à esquerda e botão "X" para limpar à direita.
 *
 * É um "componente controlado": ele não guarda o texto em um estado próprio;
 * quem guarda e atualiza o texto é o componente pai via `value` e `onChangeText`.
 */
export function CampoBusca({ value, onChangeText, placeholder }: CampoBuscaProps) {
  return (
    <View style={styles.container}>
      {/* Ícone decorativo de lupa à esquerda do campo */}
      <Search size={16} color={colors.placeholder} />

      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        // Desativa autocorreção para não alterar nomes, códigos ou termos buscados
        autoCorrect={false}
        // Mostra o botão "Buscar" (lupa) no teclado do celular
        returnKeyType="search"
      />

      {/* Só exibe o botão de limpar ("X") quando há algum texto digitado */}
      {value ? (
        <TouchableOpacity
          onPress={() => onChangeText('')}
          // hitSlop aumenta a área clicável ao redor do ícone pequeno sem mudar o visual
          hitSlop={10}
          accessibilityLabel="Limpar busca"
        >
          <X size={16} color={colors.placeholder} />
        </TouchableOpacity>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', // Alinha lupa, campo de texto e botão "X" lado a lado
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.inputBackground,
  },
  input: {
    flex: 1, // Faz o campo ocupar todo o espaço horizontal disponível entre os ícones
    paddingVertical: 10,
    color: colors.inputText,
    fontSize: 14,
  },
})
