import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native'

import { colors } from '@/theme/colors'

/**
 * Representa um único botão ("chip") de filtro.
 * O tipo genérico `<T extends string>` garante que o `valor` use exatamente os
 * identificadores permitidos pela tela que está usando o filtro.
 */
export interface OpcaoFiltro<T extends string> {
  /** Valor interno enviado ao selecionar o chip (ex.: 'todos', 'pendentes'). */
  valor: T
  /** Texto legível exibido para o usuário dentro do chip. */
  rotulo: string
}

/** Propriedades aceitas pelo componente `FiltroChips`. */
interface FiltroChipsProps<T extends string> {
  /** Lista somente-leitura das opções de filtro disponíveis. */
  opcoes: ReadonlyArray<OpcaoFiltro<T>>
  /** Valor da opção atualmente selecionada. */
  selecionado: T
  /** Função chamada quando o usuário toca em um chip, recebendo o `valor` dele. */
  onSelecionar: (valor: T) => void
}

/**
 * Linha de filtros rápidos em formato de pílulas ("chips"), com um item selecionado
 * por vez e rolagem horizontal quando não couber tudo na largura da tela.
 */
export function FiltroChips<T extends string>({ opcoes, selecionado, onSelecionar }: FiltroChipsProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      // Permite tocar em um chip diretamente mesmo se o teclado estiver aberto (ex.: após buscar)
      keyboardShouldPersistTaps="handled"
    >
      {opcoes.map(opcao => {
        const ativo = opcao.valor === selecionado
        return (
          <TouchableOpacity
            // `key` única ajuda o React a identificar cada item da lista com eficiência
            key={opcao.valor}
            // Aplica o estilo base e, quando `ativo` for true, soma o estilo de destaque
            style={[styles.chip, ativo && styles.chipAtivo]}
            onPress={() => onSelecionar(opcao.valor)}
            // Informa a leitores de tela qual filtro está marcado no momento
            accessibilityState={{ selected: ativo }}
          >
            <Text style={[styles.chipText, ativo && styles.chipTextAtivo]}>{opcao.rotulo}</Text>
          </TouchableOpacity>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    backgroundColor: colors.surfaceAlt,
  },
  chipAtivo: {
    borderColor: colors.accent,
    backgroundColor: colors.backgroundAccent,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  chipTextAtivo: {
    color: colors.accent,
    fontWeight: '600',
  },
})
