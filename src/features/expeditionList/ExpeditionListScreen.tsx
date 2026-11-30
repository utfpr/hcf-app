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

type ExpeditionListNavigationProp = NativeStackNavigationProp<RootStackParamList, 'ExpeditionList'>

// Altura do cabeçalho, repassada ao NavigationMenu para o menu abrir logo abaixo dele
// paddingVertical (12 + 12) + ícone do menu (24)
const HEADER_HEIGHT = 48

// Filtro por situação da expedição: todas ou uma situação específica
type FiltroStatus = 'todas' | ExpeditionStatus

// Chips exibidos abaixo do campo de busca
const OPCOES_STATUS: ReadonlyArray<OpcaoFiltro<FiltroStatus>> = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'Em andamento', rotulo: 'Em andamento' },
  { valor: 'Planejada', rotulo: 'Planejadas' },
  { valor: 'Finalizada', rotulo: 'Finalizadas' },
]

/**
 * Tela com a lista de expedições (rota `ExpeditionList`).
 *
 * Tem o cabeçalho com o menu de navegação e o nome do usuário, o aviso de modo offline,
 * a busca e o filtro por situação, e as expedições em grade de duas colunas, com scroll
 * infinito (carrega mais páginas ao chegar perto do fim) e pull-to-refresh.
 * Tocar em um card abre a tela `ExpeditionDetail` daquela expedição.
 */
export function ExpeditionListScreen() {
  const navigation = useNavigation<ExpeditionListNavigationProp>()
  const { user } = useAuth()
  // Menu de navegação, aberto pelo ícone no cabeçalho
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  // Texto da busca e filtro por situação
  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<FiltroStatus>('todas')
  // Há algum filtro ativo? Só serve para escolher a mensagem de lista vazia
  const filtrando = busca.trim() !== '' || status !== 'todas'
  // A busca e a situação vão como parâmetros do hook ('todas' vira null = sem filtro de situação).
  // `loadMore` carrega a próxima página; `loadingMore` indica que ela está carregando;
  // `syncStatusDe(id)` informa a situação de sincronização de cada expedição (mostrada no card)
  const { itens, error, loading, loadingMore, loadMore, refresh, syncStatusDe } = useExpeditionsInfinite({
    busca,
    status: status === 'todas' ? null : status,
  })
  // Data de hoje no formato da API, passada a toExpedition ao montar cada card
  const today = toApiDate(new Date())

  // Escolhe o que mostrar abaixo dos filtros, na ordem:
  // carregando pela primeira vez, erro sem nada para mostrar, lista vazia ou a lista de expedições
  function renderContent() {
    // Primeira carga: ainda não há itens
    if (loading && itens.length === 0) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      )
    }

    // Erro e nada para mostrar: oferece tentar de novo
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

    // Carregou e não veio nada (a mensagem muda se há filtro ativo)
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
        // Grade de duas colunas
        numColumns={2}
        columnWrapperStyle={styles.row}
        ListHeaderComponent={<Text style={styles.title}>Expedições</Text>}
        // Pull-to-refresh
        refreshing={loading}
        onRefresh={refresh}
        // Scroll infinito: pede a próxima página quando o fim da lista está a menos de meia tela
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        // Converte o item da API para o formato do card e abre o detalhe da expedição ao tocar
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
      {/* Cabeçalho: ícone que abre/fecha o menu de navegação e o nome do usuário logado */}
      <View style={styles.header}>
        <TouchableOpacity hitSlop={12} onPress={() => setIsMenuOpen(open => !open)}>
          <Menu size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.userName} numberOfLines={1}>{user?.nome}</Text>
      </View>

      {/* Aviso de modo offline */}
      <OfflineBanner />

      {/* Busca por nome ou cidade e filtro por situação */}
      <View style={styles.filtros}>
        <CampoBusca value={busca} onChangeText={setBusca} placeholder="Buscar por nome ou cidade" />
        <FiltroChips opcoes={OPCOES_STATUS} selecionado={status} onSelecionar={setStatus} />
      </View>

      {renderContent()}

      {/* Menu de navegação entre as telas principais; `current` marca esta tela como a atual */}
      <NavigationMenu
        visible={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        current="ExpeditionList"
        headerHeight={HEADER_HEIGHT}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  // flexShrink permite ao nome longo encolher (e cortar com reticências) em vez de empurrar o ícone
  userName: {
    flexShrink: 1,
    marginLeft: 16,
    color: colors.textPrimary,
    fontSize: 14,
  },
  filtros: {
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  // paddingBottom grande para o último card não ficar colado no fim da tela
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
  // Linha da grade: um card em cada ponta, com espaço entre as linhas
  row: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  // Centraliza as mensagens de carregando, erro e lista vazia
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
