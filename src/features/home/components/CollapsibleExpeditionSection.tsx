import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors } from '@/theme/colors';

import { Expedition } from '../types';
import { ExpeditionCard } from './ExpeditionCard';

/**
 * Seção expansível (estilo acordeão) para listas secundárias de expedições na Home.
 *
 * Como funciona na prática:
 * - Utilizada em `HomeScreen` para "Expedições Futuras" e "Histórico de Expedições".
 * - Inicia recolhida para priorizar as expedições ativas e expande ao tocar no cabeçalho,
 *   mostrando carregamento, mensagem de vazio (`emptyText`) ou a grade de `ExpeditionCard`.
 */

/** Propriedades da seção expansível (acordeão) de expedições. */
interface Props {
  /** Título exibido no cabeçalho clicável (ex.: "Expedições Futuras"). */
  title: string;
  /** Lista de expedições mostradas quando a seção está aberta. */
  expeditions: Expedition[];
  /** Indica se os dados ainda estão carregando. */
  loading?: boolean;
  /** Mensagem exibida quando a lista está vazia após o carregamento. */
  emptyText: string;
  /** Callback acionado ao tocar em um card dentro da seção. */
  onPressExpedition?: (expedition: Expedition) => void;
}

/** Seção da landing page que abre e fecha (expedições futuras, histórico) */
export function CollapsibleExpeditionSection({
  title,
  expeditions,
  loading,
  emptyText,
  onPressExpedition,
}: Props) {
  // Começa fechada (`false`) para dar destaque às expedições ativas na Home
  const [isOpen, setIsOpen] = useState(false);

  return (
    <View style={styles.container}>
      {/* Cabeçalho clicável que alterna entre aberto e fechado */}
      <Pressable
        style={styles.button}
        onPress={() => setIsOpen(prev => !prev)}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
      >
        <Text style={styles.title}>
          {title}
        </Text>

        {/* Seta que gira -90° quando fechada e 0° quando aberta */}
        <View style={styles.chevronWrapper}>
          <Image
            source={require('../../../assets/icons/chevron-down.png')}
            style={[
              styles.chevronIcon,
              !isOpen && styles.chevronClosed,
            ]}
            resizeMode="contain"
          />
        </View>
      </Pressable>

      {/* Só renderiza o conteúdo interno quando a seção está expandida */}
      {isOpen && (
        <View style={styles.list}>
          {/* Spinner exibido apenas durante o carregamento inicial sem dados em cache */}
          {loading && expeditions.length === 0 ? (
            <ActivityIndicator style={styles.loading} size="small" color={colors.accent} />
          ) : null}

          {/* Mensagem amigável quando o carregamento terminou e não há expedições na seção */}
          {!loading && expeditions.length === 0 ? (
            <Text style={styles.empty}>
              {emptyText}
            </Text>
          ) : null}

          {/* Grade de cards das expedições da seção */}
          {expeditions.map(item => (
            <ExpeditionCard key={item.id} expedition={item} onPress={onPressExpedition} />
          ))}
        </View>
      )}
    </View>
  );
}

/** Estilos do acordeão (cabeçalho com seta rotacionável e grade interna de cards). */
const styles = StyleSheet.create({
  container: {
    borderRadius: 10,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },

  button: {
    height: 48,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  title: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },

  chevronWrapper: {
    width: 16,
    height: 16,
  },

  chevronIcon: {
    tintColor: colors.textPrimary,
    width: 16,
    height: 16,
    transform: [{ rotate: '0deg' }],
  },

  chevronClosed: {
    transform: [{ rotate: '-90deg' }],
  },

  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  loading: {
    width: '100%',
  },

  empty: {
    width: '100%',
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
});
