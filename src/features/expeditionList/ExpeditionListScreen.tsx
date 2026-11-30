import { useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Menu } from 'lucide-react-native'

import { CampoBusca } from '@/components/CampoBusca'
import { FiltroChips, type OpcaoFiltro } from '@/components/FiltroChips'
import { OfflineBanner } from '@/components/OfflineBanner'
import { useAuth } from '@/contexts/Auth/useAuth'
import type { ExpeditionStatus } from '@/features/home/types'
import { RootStackParamList } from '@/navigation/types'
import { colors } from '@/theme/colors'

import { useExpeditionsInfinite } from '../expedition/hooks/useExpeditionsInfinite'
import { ExpeditionCard } from '../home/components/ExpeditionCard'
import { toApiDate, toExpedition } from '../home/mapExpeditions'
import { NavigationMenu } from '../navigation/NavigationMenu'

/**
 * Tela principal de listagem de expedições (`ExpeditionList`).
 *
 * Como funciona na prática:
 * - Consome o hook `useExpeditionsInfinite`, que lê as expedições salvas no aparelho,
 *   aplica busca por nome/cidade e filtro de status, e libera os itens aos poucos no scroll.
 * - Exibe o banner offline, a barra de busca, os chips de status e uma grade de 2 colunas
 *   com `ExpeditionCard`, além do menu lateral `NavigationMenu`.
 */

/** Tipo auxiliar para navegação tipada a partir da rota `ExpeditionList`. */
type ExpeditionListNavigationProp = NativeStackNavigationProp<RootStackParamList, 'ExpeditionList'>

// paddingVertical (12 + 12) + ícone do menu (24)
/** Altura total do cabeçalho usada para posicionar o `NavigationMenu` logo abaixo dele. */
const HEADER_HEIGHT = 48

/** Valor do filtro de status: 'todas' desliga o filtro */
type FiltroStatus = 'todas' | ExpeditionStatus

/** Chips de filtro mostrados abaixo do campo de busca */
const OPCOES_STATUS: ReadonlyArray<OpcaoFiltro<FiltroStatus>> = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'Em andamento', rotulo: 'Em andamento' },
  { valor: 'Planejada', rotulo: 'Planejadas' },
  { valor: 'Finalizada', rotulo: 'Finalizadas' },
]

/**
 * Tela de listagem de expedições (rota 'ExpeditionList').
 *
 * Mostra as expedições salvas no aparelho em uma grade de 2 colunas, com busca
 * por nome/cidade, filtro por status, scroll infinito (10 em 10) e "puxar para
 * atualizar". Tocar em um card abre a tela de detalhe da expedição.
 * O botão de menu no cabeçalho abre o NavigationMenu.
 */
export function ExpeditionListScreen() {
  const navigation = useNavigation<ExpeditionListNavigationProp>()
  const { user } = useAuth()
  // Controla a abertura/fechamento do menu lateral de navegação
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  // Estados locais dos filtros da tela
  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<FiltroStatus>('todas')
  // Indica se há algum filtro ativo para ajustar a mensagem de lista vazia
  const filtrando = busca.trim() !== '' || status !== 'todas'
  // Hook responsável pela listagem offline filtrada, paginação incremental e sincronização
  const { itens, error, loading, loadingMore, loadMore, refresh, syncStatusDe } = useExpeditionsInfinite({
    busca,
    status: status === 'todas' ? null : status,
  })
  // Data atual no formato da API para calcular o status de cada card
  const today = toApiDate(new Date())

  /**
   * Decide o conteúdo do meio da tela conforme o estado dos dados:
   * - carregando sem itens: spinner;
   * - erro sem itens: mensagem + botão "Tentar Novamente" (chama refresh);
   * - lista vazia: mensagem (diferente quando há busca/filtro ativo);
   * - caso contrário: a FlatList com os cards e o rodapé do scroll infinito.
   */
  function renderContent() {
    if (loading && itens.length === 0) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      )
    }

    if (error && itens.length === 0) {
      return (
        <View style={styles.centerContainer}>
          <Text style={styles.emptyText}>Não foi possível carregar as expedições.</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => refresh()}>
            <Text style={styles.retryButtonText}>Tentar Novamente</Text>
          </TouchableOpacity>
        </View>
      )
    }

    if (!loading && itens.length === 0) {
      return (
        <View style={styles.centerContainer}>
          <Text style={styles.emptyText}>
            {filtrando ? 'Nenhuma expedição com esse filtro.' : 'Nenhuma expedição encontrada.'}
          </Text>
        </View>
      )
    }

    return (
      <FlatList
        data={itens}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.content}
        numColumns={2}
        columnWrapperStyle={styles.row}
        ListHeaderComponent={<Text style={styles.title}>Expedições</Text>}
        // Integração com "puxar para atualizar" (pull-to-refresh)
        refreshing={loading}
        onRefresh={refresh}
        // Dispara `loadMore` quando o scroll se aproxima da metade final da lista
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        renderItem={({ item }) => (
          <ExpeditionCard
            expedition={toExpedition(item, today, syncStatusDe(item.id))}
            onPress={expedition => navigation.navigate('ExpeditionDetail', { expeditionId: expedition.id })}
          />
        )}
        // Indicador de carregamento do scroll infinito
        ListFooterComponent={
          loadingMore ? <ActivityIndicator style={styles.footerLoader} color={colors.accent} /> : null
        }
      />
    )
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Cabeçalho com botão de menu e nome do usuário logado */}
      <View style={styles.header}>
        <TouchableOpacity hitSlop={12} onPress={() => setIsMenuOpen(open => !open)}>
          <Menu size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.userName} numberOfLines={1}>{user?.nome}</Text>
      </View>

      {/* Aviso discreto exibido automaticamente quando o aparelho está sem internet */}
      <OfflineBanner />

      {/* Área fixa de busca textual e chips de status acima da lista */}
      <View style={styles.filtros}>
        <CampoBusca value={busca} onChangeText={setBusca} placeholder="Buscar por nome ou cidade" />
        <FiltroChips opcoes={OPCOES_STATUS} selecionado={status} onSelecionar={setStatus} />
      </View>

      {renderContent()}

      {/* Menu suspenso de navegação global */}
      <NavigationMenu
        visible={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        current="ExpeditionList"
        headerHeight={HEADER_HEIGHT}
      />
    </SafeAreaView>
  )
}

/** Estilos visuais da tela de listagem em grade de 2 colunas. */
const styles = StyleSheet.create({
  /** Container raiz respeitando áreas seguras do dispositivo. */
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  /** Barra superior com ícone do menu à esquerda e nome do usuário à direita. */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  userName: {
    flexShrink: 1,
    marginLeft: 16,
    color: colors.textPrimary,
    fontSize: 14,
  },
  /** Bloco dos filtros (busca e chips) acima da FlatList. */
  filtros: {
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  /** Espaçamento interno da lista rolável com folga inferior. */
  content: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 8,
    marginBottom: 16,
  },
  /** Alinhamento entre os dois cards de cada linha da grade. */
  row: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  /** Centralização dos estados de carregamento, erro e lista vazia. */
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderAlt,
  },
  retryButtonText: {
    color: colors.textPrimary,
    fontSize: 14,
  },
  footerLoader: {
    marginVertical: 20,
  },
})

