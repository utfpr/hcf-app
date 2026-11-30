import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { Check } from 'lucide-react-native'

import {
  type CampoMultiplaEscolha,
  escolherOpcao,
  FICHA_MULTIPLA_ESCOLHA,
  opcoesSelecionadas,
} from '@/features/evento/fichaCampos'
import { colors } from '@/theme/colors'

import { styles } from './styles'

/**
 * Grupo de botões em formato de chip para campos categóricos da ficha de coleta
 * (escolha única ou múltipla, conforme definido em `fichaCampos.ts`).
 *
 * Como funciona na prática:
 * 1. Lê a lista de opções disponíveis para `campo` em `FICHA_MULTIPLA_ESCOLHA`.
 * 2. Converte a string `valor` (itens separados por ", ") em um array com `opcoesSelecionadas`.
 * 3. Ao tocar em um chip, delega para `escolherOpcao`, que alterna ou substitui a seleção
 *    conforme a regra do campo e devolve a nova string pronta para o formulário.
 */

/** Propriedades aceitas pelo componente `<OpcoesChips>`. */
interface OpcoesChipsProps {
  /** Identificador do campo da ficha cujas opções devem ser exibidas. */
  campo: CampoMultiplaEscolha
  /** Opções escolhidas atualmente, separadas por ", " (como vão para a API). */
  valor: string
  /** Callback acionado ao tocar em qualquer opção, recebendo o novo valor serializado. */
  onChange: (valor: string) => void
  /** Desabilita os chips enquanto o formulário está sendo salvo. */
  disabled?: boolean
}

/**
 * Todas as opções do campo à vista, um toque para marcar: quem anota precisa
 * acompanhar o que os coletores falam, sem abrir e fechar listas.
 */
export function OpcoesChips({ campo, valor, onChange, disabled = false }: OpcoesChipsProps) {
  // Converte o texto salvo ("Opção A, Opção B") em lista para checar rapidamente quais chips estão ativos
  const selecionadas = opcoesSelecionadas(valor)

  return (
    <View style={styles.chips}>
      {FICHA_MULTIPLA_ESCOLHA[campo].map(opcao => {
        const selecionada = selecionadas.includes(opcao)
        return (
          <TouchableOpacity
            key={opcao}
            style={[styles.chip, selecionada && styles.chipSelecionado]}
            // `escolherOpcao` decide se marca/desmarca (múltipla) ou troca/limpa (escolha única)
            onPress={() => onChange(escolherOpcao(campo, valor, opcao))}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected: selecionada, disabled }}
          >
            {/* Ícone de check reforça visualmente os chips selecionados além da cor */}
            {selecionada ? <Check size={14} color={colors.onAccent} /> : null}
            <Text style={[styles.chipTexto, selecionada && styles.chipTextoSelecionado]}>{opcao}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}
