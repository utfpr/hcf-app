import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Expedition } from '../types';
import { ExpeditionCard } from './ExpeditionCard';

/**
 * Seção principal de expedições em andamento na tela inicial (`HomeScreen`).
 *
 * Como funciona na prática:
 * - Trata os três estados possíveis da lista: carregando sem itens (spinner), lista vazia
 *   (caixa informativa) e lista populada (grade em 2 colunas com `ExpeditionCard`).
 * - Conecta-se com `HomeScreen`, que repassa os dados vindos de `useHomeExpeditions`.
 */

/** Propriedades esperadas pela lista de expedições ativas. */
interface Props {
  /** Lista de expedições em andamento exibida em grade de duas colunas. */
  expeditions: Expedition[];
  /** Quando `true` e ainda não há itens em tela, mostra o indicador de carregamento. */
  loading?: boolean;
  /** Callback disparado ao tocar em qualquer card da grade. */
  onPressExpedition?: (expedition: Expedition) => void;
}

/**
 * Renderiza a grade de expedições ativas na Home, tratando os estados
 * de carregamento inicial, lista vazia e grade em 2 colunas.
 */
export function ActiveExpeditionsList({
  expeditions,
  loading,
  onPressExpedition,
}: Props) {
  // Só exibe o spinner central quando ainda não há nenhum card para mostrar
  if (loading && expeditions.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="small" color="#1FAD5A" />
      </View>
    );
  }

  // Estado vazio quando não existe nenhuma expedição ativa para o usuário hoje
  if (expeditions.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>
          Nenhuma expedição ativa no momento.
        </Text>
      </View>
    );
  }

  // Grade responsiva em 2 colunas: `flexWrap: 'wrap'` + cards com `width: '48%'`
  return (
    <View style={styles.grid}>
      {expeditions.map(item => (
        <ExpeditionCard
          key={item.id}
          expedition={item}
          onPress={onPressExpedition}
        />
      ))}
    </View>
  );
}

/** Estilos da grade em duas colunas e da caixa central para estados vazio/carregando. */
const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginVertical: 14,
  },
  centerContainer: {
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#0F2E1D40',
    borderWidth: 1,
    borderColor: '#27493640',
    marginVertical: 14,
    padding: 16,
  },
  emptyText: {
    color: '#819888',
    fontSize: 14,
    textAlign: 'center',
  },
});
