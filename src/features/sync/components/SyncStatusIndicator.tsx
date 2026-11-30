import React from 'react'
import {
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native'
import { AlertCircle, CheckCheck, RefreshCw } from 'lucide-react-native'

import { colors } from '@/theme/colors'
import type { SyncStatus } from '../types'

/**
 * Badge visual reutilizável que representa o estado de sincronização de um item
 * ou do aplicativo (`synced`, `pending`, `syncing`, `error`).
 *
 * Como funciona na prática:
 * 1. Recebe o `status` vindo dos tipos de sincronização (`SyncStatus`).
 * 2. Consulta o dicionário `STATUS_CONFIGS` para escolher ícone, cor, fundo e rótulo.
 * 3. Renderiza apenas o ícone (modo compacto) ou ícone + texto quando `showLabel` é `true`.
 */

/** Propriedades aceitas pelo componente `<SyncStatusIndicator>`. */
export interface SyncStatusIndicatorProps {
  /** Estado de sincronização a ser exibido (padrão: `'synced'`). */
  status?: SyncStatus
  /** Tamanho em pixels do ícone interno (padrão: `12`). */
  size?: number
  /** Quando `true`, exibe o texto do status ao lado do ícone. */
  showLabel?: boolean
  /** Estilos opcionais aplicados ao contêiner externo da pílula. */
  style?: ViewStyle
  /** Identificador para testes automatizados. */
  testID?: string
}

/** Estrutura interna que define a aparência de cada estado em `STATUS_CONFIGS`. */
interface StatusConfig {
  /** Rótulo legível exibido no badge e na descrição de acessibilidade. */
  label: string
  /** Cor do ícone e do texto. */
  color: string
  /** Cor de fundo translúcida da pílula. */
  bgColor: string
  /** Componente de ícone vetorial correspondente ao estado. */
  Icon: React.ComponentType<{ size: number; color: string }>
}

// Mapa visual que traduz cada SyncStatus para ícone, cores e texto em português
const STATUS_CONFIGS: Record<SyncStatus, StatusConfig> = {
  // Check duplo, como mensagem lida: tudo já está na API
  synced: {
    label: 'Sincronizado',
    color: colors.accent,
    bgColor: 'rgba(31, 173, 90, 0.15)',
    Icon: CheckCheck,
  },
  // Coisa nova no aparelho esperando o "Sincronizar"
  pending: {
    label: 'Pendente',
    color: colors.bell,
    bgColor: 'rgba(242, 201, 76, 0.15)',
    Icon: RefreshCw,
  },
  // Sincronização em execução neste momento
  syncing: {
    label: 'Sincronizando',
    color: colors.diary,
    bgColor: 'rgba(48, 140, 232, 0.15)',
    Icon: RefreshCw,
  },
  // A API recusou algum item ao sincronizar
  error: {
    label: 'Erro',
    color: colors.danger,
    bgColor: 'rgba(252, 165, 165, 0.15)',
    Icon: AlertCircle,
  },
}

/**
 * Indicador visual do status de sincronização (ícone e rótulo opcional).
 * Usado nos cards de Expedição e Eventos.
 */
export function SyncStatusIndicator({
  status = 'synced',
  size = 12,
  showLabel = false,
  style,
  testID = 'sync-status-indicator',
}: SyncStatusIndicatorProps) {
  // Fallback para `'synced'` caso chegue algum valor inesperado em tempo de execução
  const config = STATUS_CONFIGS[status] ?? STATUS_CONFIGS.synced
  const { Icon, color, bgColor, label } = config

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: bgColor },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel={`Status de sincronização: ${label}`}
      testID={testID}
    >
      <Icon size={size} color={color} />
      {/* Só renderiza o rótulo textual quando o chamador pede explicitamente */}
      {showLabel ? (
        <Text style={[styles.label, { color }]}>{label}</Text>
      ) : null}
    </View>
  )
}

// Estilos da pílula indicadora e do rótulo opcional
const styles = StyleSheet.create({
  /** Pílula arredondada ajustada ao conteúdo, com espaçamento entre ícone e texto. */
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 9999,
    alignSelf: 'flex-start',
  },
  /** Texto pequeno em negrito exibido quando `showLabel` está ativo. */
  label: {
    fontSize: 10,
    fontWeight: '600',
  },
})
