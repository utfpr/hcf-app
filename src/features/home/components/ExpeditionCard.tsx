import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { Expedition, ExpeditionStatus } from '../types';
import { SyncStatusIndicator } from '@/features/sync/components/SyncStatusIndicator';

/**
 * Componente visual de card de expedição usado na grade da Home e na listagem geral.
 *
 * Como funciona na prática:
 * - Exibe título (até 2 linhas), data de início, localização (`Cidade – UF`), badge colorido
 *   de status temporal e o ícone de status de sincronização offline (`SyncStatusIndicator`).
 * - Ao ser tocado, aciona `onPress(expedition)` para abrir os detalhes da expedição.
 */

/** Propriedades do card individual de expedição. */
interface Props {
  /** Dados já formatados da expedição exibida no card. */
  expedition: Expedition;
  /** Callback chamado ao tocar no card (opcional, ex.: para navegar aos detalhes). */
  onPress?: (expedition: Expedition) => void;
}

// Único ponto em que o card muda conforme o status: as cores do badge
// ('Em andamento' usa as cores padrão de `styles.badge` e `styles.badgeText`)
const STATUS_STYLES: Record<ExpeditionStatus, { badge: ViewStyle; text: TextStyle }> = {
  'Em andamento': { badge: {}, text: {} },
  Planejada: { badge: { backgroundColor: '#27493680' }, text: { color: '#81C784' } },
  Finalizada: { badge: { backgroundColor: '#1FAD5A1A' }, text: { color: '#819888' } },
};

/** Card de expedição usado na Home (ativas, futuras e histórico) e na listagem completa. */
export function ExpeditionCard({ expedition, onPress }: Props) {
  const statusStyle = STATUS_STYLES[expedition.status];

  return (
    <Pressable
      // Aplica feedback visual de toque reduzindo opacidade e destacando a borda
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
      ]}
      onPress={() => onPress?.(expedition)}
    >
      {/* Título da expedição (limitado a 2 linhas para manter altura uniforme na grade) */}
      <Text style={styles.title} numberOfLines={2}>
        {expedition.name}
      </Text>

      {/* Detalhes: Data e Localização */}
      <View style={styles.infoContainer}>
        <View style={styles.infoRow}>
          <Image
            source={require('../../../assets/icons/calendar.png')}
            style={styles.icon}
            resizeMode="contain"
          />
          <Text style={styles.infoText} numberOfLines={1}>
            {expedition.date}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Image
            source={require('../../../assets/icons/pin.png')}
            style={styles.icon}
            resizeMode="contain"
          />
          <Text style={styles.infoText} numberOfLines={1}>
            {expedition.location}
          </Text>
        </View>
      </View>

      {/* Rodapé: Badge de Status e Indicador de Sincronização */}
      <View style={styles.footerRow}>
        <View style={[styles.badge, statusStyle.badge]}>
          <Text style={[styles.badgeText, statusStyle.text]}>
            {expedition.status}
          </Text>
        </View>
        {/* Quando `syncStatus` não é informado, assume que o item já está sincronizado */}
        <SyncStatusIndicator
          status={expedition.syncStatus ?? 'synced'}
          size={12}
          testID={`expedition-sync-${expedition.id}`}
        />
      </View>
    </Pressable>
  );
}

/** Estilos do card dimensionado para caber em grade de duas colunas (`width: '48%'`). */
const styles = StyleSheet.create({
  card: {
    // 48% + `gap: 12` no container pai permite exibir exatamente 2 cards por linha
    width: '48%',
    backgroundColor: '#0F2E1D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#274936',
    padding: 14,
    justifyContent: 'space-between',
    minHeight: 135,
  },
  cardPressed: {
    opacity: 0.8,
    borderColor: '#1FAD5A',
  },
  title: {
    color: '#E9EDE9',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
    marginBottom: 8,
  },
  infoContainer: {
    gap: 6,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  icon: {
    width: 13,
    height: 13,
    tintColor: '#819888',
  },
  infoText: {
    color: '#819888',
    fontSize: 12,
    // Permite encolher dentro da linha flex para que `numberOfLines={1}` trunque com "..."
    flexShrink: 1,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#1FAD5A1A',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  badgeText: {
    color: '#1FAD5A',
    fontSize: 11,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
});
