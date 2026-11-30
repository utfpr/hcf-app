import React, { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { OfflineBanner } from '@/components/OfflineBanner';
import { useAuth } from '@/contexts/Auth/useAuth';
import { getHttpErrorMessage, isNetworkError } from '@/libraries/http/httpError';
import { RootStackParamList } from '@/navigation/types';
import { colors } from '@/theme/colors';
import { NavigationMenu } from '@/features/navigation/NavigationMenu';

import { ActiveExpeditionsList } from './components/ActiveExpeditionsList';
import { CollapsibleExpeditionSection } from './components/CollapsibleExpeditionSection';
import { useHomeExpeditions } from './hooks/useHomeExpeditions';
import { Expedition } from './types';

/**
 * Tela principal de entrada do pesquisador após a autenticação (`HomeScreen`).
 *
 * Como funciona na prática:
 * 1. Obtém as expedições do usuário logado via `useHomeExpeditions`, já separadas em ativas,
 *    futuras e histórico, com suporte a funcionamento offline e pull-to-refresh.
 * 2. Exibe cabeçalho com acesso ao `NavigationMenu`, banner de status offline (`OfflineBanner`)
 *    e atalho para a listagem completa (`ExpeditionList`).
 * 3. Ao tocar em qualquer `ExpeditionCard`, navega para `ExpeditionDetail` passando `expeditionId`.
 */

/** Tipagem da navegação específica desta tela dentro da pilha principal (`RootStackParamList`). */
type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

/** Traduz o erro técnico de carregamento para uma mensagem amigável ao pesquisador. */
function getLoadErrorMessage(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Sem conexão com o servidor. Verifique sua internet.';
  }
  return getHttpErrorMessage(error) ?? 'Não foi possível carregar as expedições.';
}

/**
 * Tela inicial ("Home") exibida logo após o login.
 *
 * Mostra o cabeçalho com menu lateral e nome do usuário, banner de status offline,
 * a grade de expedições ativas no momento e duas seções expansíveis para expedições
 * futuras e histórico.
 */
export function HomeScreen() {
  const navigation = useNavigation<HomeScreenNavigationProp>();
  // Respeita as áreas seguras do aparelho (barra de status no topo e barra de gestos embaixo)
  const insets = useSafeAreaInsets();
  // Controla a abertura/fechamento do menu lateral de navegação
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // Recupera os dados do usuário autenticado para exibir seu nome no cabeçalho
  const { user } = useAuth();
  // Busca expedições locais agrupadas e controles de carregamento/atualização
  const {
    active,
    future,
    history,
    loading,
    refreshing,
    error,
    refresh,
  } = useHomeExpeditions();

  /** Abre a tela de detalhes da expedição tocada pelo usuário. */
  function handleExpeditionPress(expedition: Expedition) {
    navigation.navigate('ExpeditionDetail', { expeditionId: expedition.id });
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* =========================
          CABEÇALHO
      ========================== */}

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {/* Botão "hambúrguer" desenhado com 3 barras horizontais para abrir o NavigationMenu */}
          <Pressable
            style={styles.menuButton}
            onPress={() => setIsMenuOpen(true)}
            hitSlop={14}
            accessibilityRole="button"
            accessibilityLabel="Abrir menu de navegação"
          >
            <View style={styles.menuLine} />
            <View style={styles.menuLine} />
            <View style={styles.menuLine} />
          </Pressable>

          {/* `numberOfLines={1}` evita que nomes longos quebrem o layout do cabeçalho */}
          <Text style={styles.userName} numberOfLines={1}>
            {user?.nome}
          </Text>
        </View>
      </View>

      {/* Faixa de aviso exibida automaticamente quando o app está offline ou com pendências */}
      <OfflineBanner />

      {/* =========================
          CONTEÚDO
      ========================== */}

      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 96 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        // Permite puxar a tela para baixo para baixar atualizações da API
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        )}
      >
        {/* Caixa de erro com botão de retry exibida quando não foi possível carregar dados */}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{getLoadErrorMessage(error)}</Text>
            <Pressable onPress={refresh} hitSlop={8}>
              <Text style={styles.retryText}>Tentar novamente</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Expedições Ativas
          </Text>

          {/* Atalho para a tela completa com busca e filtros de todas as expedições */}
          <Pressable onPress={() => navigation.navigate('ExpeditionList')} hitSlop={8}>
            <Text style={styles.seeAllText}>Ver todas</Text>
          </Pressable>
        </View>

        <ActiveExpeditionsList
          expeditions={active}
          loading={loading}
          onPressExpedition={handleExpeditionPress}
        />

        {/* Expedições futuras e histórico (começam recolhidas para manter a Home limpa) */}

        <View style={styles.collapsibleSections}>
          <CollapsibleExpeditionSection
            title="Expedições Futuras"
            expeditions={future}
            loading={loading}
            emptyText="Nenhuma expedição planejada."
            onPressExpedition={handleExpeditionPress}
          />

          <CollapsibleExpeditionSection
            title="Histórico de Expedições"
            expeditions={history}
            loading={loading}
            emptyText="Nenhuma expedição finalizada."
            onPressExpedition={handleExpeditionPress}
          />
        </View>
      </ScrollView>

      {/* Menu lateral sobreposto; recebe `headerHeight` para alinhar seu topo abaixo do cabeçalho */}
      <NavigationMenu
        visible={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        current="Home"
        headerHeight={styles.header.height}
      />
    </View>
  );
}

/** Estilos da tela inicial, organizados por bloco visual (cabeçalho, conteúdo, seções e botão). */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  /* =========================
     CABEÇALHO
  ========================== */

  header: {
    height: 72,
    paddingHorizontal: 24,

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },


  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: colors.bell,
    alignItems: 'center',
    justifyContent: 'center',
  },

  badgeText: {
    color: colors.background,
    fontSize: 10,
    fontWeight: '700',
  },

  menuButton: {
    width: 44,
    height: 44,

    justifyContent: 'center',

    gap: 7,
  },

  menuLine: {
    width: 28,
    height: 3,

    borderRadius: 2,

    backgroundColor: colors.textPrimary,
  },

  userName: {
    flexShrink: 1,
    marginLeft: 16,
    color: colors.textPrimary,

    fontSize: 16,
    fontWeight: '500',
  },

  /* =========================
     CONTEÚDO
  ========================== */

  content: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 96,
  },

  errorBox: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    backgroundColor: colors.surfaceAlt,
    gap: 6,
  },

  errorText: {
    color: colors.danger,
    fontSize: 13,
  },

  retryText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionTitle: {
    color: colors.textPrimary,

    fontSize: 20,
    fontWeight: '700',
  },

  seeAllText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '500',
  },

  /* =========================
     FUTURAS E HISTÓRICO
  ========================== */

  collapsibleSections: {
    gap: 12,
  },

  /* =========================
     BOTÃO +
  ========================== */

  addButton: {
    position: 'absolute',

    right: 20,
    bottom: 87,

    width: 56,
    height: 56,

    borderRadius: 29,

    backgroundColor: colors.accent,

    alignItems: 'center',
    justifyContent: 'center',

    elevation: 6,
  },

  addButtonText: {
    color: colors.onAccent,

    fontSize: 34,
    fontWeight: '300',

    lineHeight: 38,
  },
});
