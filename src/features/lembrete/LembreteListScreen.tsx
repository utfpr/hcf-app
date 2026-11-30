import { useMemo, useState } from 'react'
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
import { ArrowLeft, CalendarDays } from 'lucide-react-native'

import { FiltroChips, type OpcaoFiltro } from '@/components/FiltroChips'
import { OfflineBanner } from '@/components/OfflineBanner'
import { toApiDate } from '@/features/home/mapExpeditions'
import { colors } from '@/theme/colors'
import { LembreteCard } from './components/LembreteCard'
import { useLembretesInfinite } from './hooks/useLembretesInfinite'
import type { FiltrosLembrete, Lembrete } from './types'

/**
 * Tela de listagem geral de lembretes ("Todos Lembretes").
 *
 * Como funciona na prática:
 * - Exibe chips de filtro rápido por período (`Próximos`, `Próximos 7 dias`,
 *   `Vencidos` e `Todos`), traduzidos para intervalos de `data_coleta` e ordenação.
 * - Consome `useLembretesInfinite` para listar os lembretes salvos no aparelho
 *   (sincronizados + pendentes) com paginação incremental no scroll e pull-to-refresh.
 * - Trata os estados de carregamento inicial, erro com botão de retry e lista vazia.
 */

// Duração de um dia em milissegundos, usada para calcular janelas relativas (+7 dias / -1 dia)
const UM_DIA_MS = 24 * 60 * 60 * 1000

/** Opções de recorte temporal disponíveis nos chips da tela. */
type Periodo = 'proximos' | 'semana' | 'vencidos' | 'todos'

/** Configuração visual dos chips de filtro exibidos abaixo do cabeçalho. */
const OPCOES_PERIODO: ReadonlyArray<OpcaoFiltro<Periodo>> = [
  { valor: 'proximos', rotulo: 'Próximos' },
  { valor: 'semana', rotulo: 'Próximos 7 dias' },
  { valor: 'vencidos', rotulo: 'Vencidos' },
  { valor: 'todos', rotulo: 'Todos' },
]

/**
 * Converte o período selecionado em filtros de data (`YYYY-MM-DD`) e ordenação
 * compatíveis com `useLembretesInfinite` / API.
 */
// Datas locais (YYYY-MM-DD), no mesmo formato de data_coleta
function filtrosDoPeriodo(periodo: Periodo): FiltrosLembrete {
  const hoje = toApiDate(new Date())
  switch (periodo) {
    case 'proximos':
      // A partir de hoje, do mais próximo ao mais distante
      return { order: 'data_coleta:asc', data_coleta_de: hoje }
    case 'semana':
      // Janela fechada de hoje até +7 dias corridos
      return {
        order: 'data_coleta:asc',
        data_coleta_de: hoje,
        data_coleta_ate: toApiDate(new Date(Date.now() + 7 * UM_DIA_MS)),
      }
    case 'vencidos':
      // O que passou da data (até ontem), do mais recente para o mais antigo
      return {
        order: 'data_coleta:desc',
        data_coleta_ate: toApiDate(new Date(Date.now() - UM_DIA_MS)),
      }
    default:
      return { order: 'data_coleta:asc' }
  }
}

/** Mensagem de estado vazio adaptada ao filtro de período ativo. */
const VAZIO_POR_PERIODO: Record<Periodo, string> = {
  proximos: 'Nenhum lembrete a partir de hoje.',
  semana: 'Nenhum lembrete nos próximos 7 dias.',
  vencidos: 'Nenhum lembrete vencido.',
  todos: 'Nenhum lembrete encontrado.',
}

/**
 * Tela que lista todos os lembretes do usuário com filtragem por período,
 * banner de status offline, pull-to-refresh e rolagem infinita local.
 */
export function LembreteListScreen() {
  const navigation = useNavigation()
  // Filtro de período ativo nos chips (inicia mostrando todos)
  const [periodo, setPeriodo] = useState<Periodo>('todos')
  // Recalcula o objeto de filtros apenas quando `periodo` muda para evitar reset desnecessário
  const filtros = useMemo(() => filtrosDoPeriodo(periodo), [periodo])

  const {
    itens,
    loading,
    error,
    refreshing,
    refresh,
    loadMore,
  } = useLembretesInfinite(filtros)

  // Função de renderização de cada item da FlatList
  function renderLembrete({ item }: { item: Lembrete }) {
    return <LembreteCard lembrete={item} />
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Cabeçalho com botão voltar, título centralizado e espaçador simétrico à direita */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={12}
        >
          <ArrowLeft
            color={colors.textPrimary}
            size={24}
          />
        </TouchableOpacity>

        <Text style={styles.title}>
          Todos Lembretes
        </Text>

        {/* View vazia de 24px para manter o título visualmente centralizado em relação ao ícone */}
        <View style={{ width: 24 }} />
      </View>

      {/* Banner exibido automaticamente quando o dispositivo está sem conexão */}
      <OfflineBanner />

      {/* Barra horizontal de chips para alternar entre Próximos, 7 dias, Vencidos e Todos */}
      <View style={styles.filtros}>
        <FiltroChips opcoes={OPCOES_PERIODO} selecionado={periodo} onSelecionar={setPeriodo} />
      </View>

      {/* Fluxo de estados: 1) carregamento inicial sem cache; 2) erro sem dados; 3) lista */}
      {loading && itens.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator
            size="large"
            color={colors.accent}
          />
          <Text style={styles.message}>
            Carregando lembretes...
          </Text>
        </View>
      ) : error && itens.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.message}>
            Não foi possível carregar os lembretes.
          </Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => refresh()}
          >
            <Text style={styles.actionText}>
              Tentar novamente
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={itens}
          keyExtractor={item => String(item.id)}
          renderItem={renderLembrete}
          contentContainerStyle={styles.list}
          onRefresh={refresh}
          refreshing={refreshing}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            <View style={styles.center}>
              <CalendarDays
                size={40}
                color={colors.textSecondary}
              />
              <Text style={styles.message}>
                {VAZIO_POR_PERIODO[periodo]}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}

// Estilos da tela de listagem de lembretes (cabeçalho, barra de filtros, lista e estados vazios/erro)
const styles = StyleSheet.create({
  // Espaçamento da barra de chips de filtro
  filtros: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  // Container raiz ocupando toda a área segura
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  // Barra superior fixa com botão voltar e título
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderAlt,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
  },
  // Padding da lista; `flexGrow: 1` garante que o `ListEmptyComponent` centralize verticalmente
  list: {
    padding: 16,
    flexGrow: 1,
  },
  // Centralização usada no loading inicial, no erro e no estado vazio
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  message: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 12,
  },
  // Botão de nova tentativa exibido em caso de erro sem dados em cache
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
  },
  actionText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: 'bold',
  },
})
