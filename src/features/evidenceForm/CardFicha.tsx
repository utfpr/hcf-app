import React from 'react'
import { Text, View } from 'react-native'

import { styles } from './styles'

/**
 * Bloco visual padrão para agrupar campos em seções nos formulários de campo
 * (coleta, diário e lembrete de coleta).
 *
 * Como funciona na prática:
 * - Recebe o título da seção, uma dica opcional de preenchimento e os campos filhos (`children`).
 * - Aplica a borda, o espaçamento interno e o cabeçalho padronizados definidos em `./styles`.
 */

/** Propriedades aceitas pelo componente `<CardFicha>`. */
interface CardFichaProps {
  /** Título exibido no cabeçalho da seção (ex.: "Identificação", "Local"). */
  titulo: string
  /** Texto auxiliar exibido à direita do título (ex.: "Escolha uma" / "Uma ou mais"). */
  dica?: string
  /** Campos e controles renderizados dentro do card. */
  children: React.ReactNode
}

/**
 * Um card por seção da ficha, com o título e, se houver opções, o tipo de escolha.
 */
export function CardFicha({ titulo, dica, children }: CardFichaProps) {
  return (
    <View style={styles.formCard}>
      {/* Cabeçalho do card: título à esquerda e dica opcional de escolha à direita */}
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitulo}>{titulo}</Text>
        {dica ? <Text style={styles.cardDica}>{dica}</Text> : null}
      </View>
      {/* Conteúdo interno da seção (inputs, chips de opções, observações, etc.) */}
      {children}
    </View>
  )
}
