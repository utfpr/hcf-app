import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ArrowLeft, Bell, BookOpen, Clock, Leaf, Plus, RefreshCw, Users, Lock } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { useFeedback } from '@/components/feedback/FeedbackContext'
import { useAuth } from '@/contexts/Auth/useAuth'
import { useOffline } from '@/features/offline/OfflineContext'
import { useSync } from '@/features/sync/hooks/useSync'
import { CampoBusca } from '@/components/CampoBusca'
import { FiltroChips, type OpcaoFiltro } from '@/components/FiltroChips'
import { OfflineBanner } from '@/components/OfflineBanner'
import { contemTermo } from '@/libraries/text/normalizar'

import { EvidenceMode, RootStackParamList } from '@/navigation/types'
import { colors } from '@/theme/colors'

import { useRegistrosExpedicao } from '../evento/hooks/useRegistrosExpedicao'
import { useExpedition } from '../expedition/hooks/useExpedition'
import { AVISO_SOMENTE_PARTICIPANTES, podeRegistrarNaExpedicao } from '../expedition/permissoes'
import { formatDate, getStatus } from '../expedition/utils'

import { LembreteCard } from '@/features/lembrete/components/LembreteCard'
import { useLembretes } from '../lembrete/hooks/useLembretes'
import type { Lembrete } from '../lembrete/types'

import { EvidenciaViewer } from './components/EvidenciaViewer'
import { RegistroCard } from './components/RegistroCard'

import type { Evidencia, RegistroExpedicao } from '../evento/types'
import { AdicionarEvidenciaModal } from './components/AdicionarEvidenciaModal'

/**
 * Tela de detalhes da expedição (`ExpeditionDetail`).
 *
 * Como funciona na prática:
 * - Carrega os dados da expedição (`useExpedition`), os registros de campo (`useRegistrosExpedicao`)
 *   e os lembretes (`useLembretes`) com suporte offline-first.
 * - Exibe informações gerais, equipe participante, aviso de permissão e botão para
 *   sincronizar apenas os dados e mídias desta expedição.
 * - Alterna entre as abas **Registros** (com busca, filtro Coleta/Diário, player de áudio
 *   coordenado e anexação de evidências) e **Lembretes**.
 * - Disponibiliza o botão flutuante `+` (quando a expedição não está finalizada e o usuário
 *   pode registrar) para criar novas coletas, diários ou lembretes.
 */

/** Tipo de registro selecionado nos chips de filtro da aba Registros. */
type FiltroTipo = 'todos' | 'COLETA' | 'DIARIO'

/** Opções exibidas nos chips de filtro acima da lista de registros. */
const OPCOES_TIPO: ReadonlyArray<OpcaoFiltro<FiltroTipo>> = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'COLETA', rotulo: 'Coletas' },
  { valor: 'DIARIO', rotulo: 'Diários' },
]

// Nome científico, família ou nº da coleta
/**
 * Verifica se um registro corresponde ao termo digitado na busca (comparando nome científico,
 * família, número da coleta ou texto de observações).
 */
function registroBate(registro: RegistroExpedicao, busca: string): boolean {
  return contemTermo(registro.coleta?.nome_cientifico, busca)
    || contemTermo(registro.coleta?.familia, busca)
    || contemTermo(registro.numero_coleta, busca)
    || contemTermo(registro.observacoes, busca)
}

/** Tipagem dos parâmetros de rota recebidos por `ExpeditionDetail`. */
type ExpeditionDetailRouteProp = RouteProp<RootStackParamList, 'ExpeditionDetail'>
/** Tipagem do objeto de navegação a partir de `ExpeditionDetail`. */
type ExpeditionDetailNavigationProp = NativeStackNavigationProp<RootStackParamList, 'ExpeditionDetail'>

/**
 * Componente principal da tela de detalhes de uma expedição.
 */
export function ExpeditionDetailScreen() {
  const navigation = useNavigation<ExpeditionDetailNavigationProp>()
  const route = useRoute<ExpeditionDetailRouteProp>()
  const { expeditionId } = route.params

  const { toast } = useFeedback()
  const { user } = useAuth()
  const { sincronizar } = useOffline()
  const { progressoTexto } = useSync()
  // Evita disparos simultâneos do botão "Sincronizar expedição"
  const [sincronizando, setSincronizando] = useState(false)
  // O indicador do RefreshControl só aparece quando o usuário puxa a tela: ligado
  // à revalidação das queries, ele piscava a cada gravação durante a sincronização
  const [puxando, setPuxando] = useState(false)
  // Controla a visibilidade do menu flutuante aberto pelo botão "+"
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  // O SafeAreaView reserva espaço com padding, mas posição absoluta ignora padding:
  // sem somar o inset, os botões de navegação do Android cobrem o "+"
  const insets = useSafeAreaInsets()
  // Modais/estados auxiliares de mídia: evidência aberta em tela cheia, áudio ativo e modal de anexo
  const [evidenciaAberta, setEvidenciaAberta] = useState<Evidencia | null>(null)
  const [audioAtivoId, setAudioAtivoId] = useState<number | null>(null)
  const [registroParaEvidencia, setRegistroParaEvidencia] = useState<RegistroExpedicao | null>(null)

  // Aba selecionada e filtros da aba de Registros
  const [activeTab, setActiveTab] = useState<'registros' | 'lembretes'>('registros')
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos')
  const [buscaRegistro, setBuscaRegistro] = useState('')

  /** Abre uma evidência no visualizador em tela cheia, interrompendo qualquer áudio tocando. */
  function handleOpenEvidencia(evidencia: Evidencia) {
    // Para o áudio que estiver tocando antes de abrir a foto/vídeo
    setAudioAtivoId(null)
    setEvidenciaAberta(evidencia)
  }

  /** Abre o modal para anexar novas evidências a um registro, parando áudios ativos antes. */
  function handleAddEvidencia(registro: RegistroExpedicao) {   // <- NOVO
    setAudioAtivoId(null) // para o áudio que estiver tocando
    setRegistroParaEvidencia(registro)
  }

  // Consultas principais da tela (detalhes da expedição, registros e lembretes)
  const { data, error, loading, refresh } = useExpedition(Number(expeditionId))
  const registros = useRegistrosExpedicao(Number(expeditionId))
  // Aplica filtro por tipo (COLETA/DIARIO) e busca textual sobre os registros carregados
  const registrosFiltrados = useMemo(() => (registros.data ?? []).filter(registro => (
    (filtroTipo === 'todos' || registro.tipo === filtroTipo)
    && (!buscaRegistro.trim() || registroBate(registro, buscaRegistro))
  )), [registros.data, filtroTipo, buscaRegistro])

  // Só os lembretes criados nesta expedição, o mais próximo primeiro. Todos de uma vez,
  // como os registros: a aba não pagina
  const lembretes = useLembretes({ expedicao_id: Number(expeditionId), limite: 100 })

  /** Atualiza expedição, registros e lembretes em conjunto no gesto de puxar a tela. */
  async function handleRefresh() {
    setPuxando(true)
    try {
      await Promise.all([refresh(), registros.refresh(), lembretes.refresh()])
    } finally {
      setPuxando(false)
    }
  }

  // Sincroniza só o que é desta expedição (registros, lembretes e mídia), igual à tela de sincronização
  /** Envia alterações pendentes e baixa atualizações apenas desta expedição, exibindo toast ao final. */
  async function handleSincronizarExpedicao() {
    if (sincronizando) return
    setSincronizando(true)
    try {
      const resultado = await sincronizar({ expedicaoId: Number(expeditionId) })
      toast(resultado.success
        ? { tipo: 'sucesso', titulo: 'Sincronização', mensagem: 'A expedição foi sincronizada.' }
        : { tipo: 'erro', titulo: 'Sincronização', mensagem: resultado.message ?? 'Não foi possível concluir.' })
      // Sem refresh aqui: a sincronização já avisa as telas, uma vez, ao terminar
    } finally {
      setSincronizando(false)
    }
  }

  /** Fecha o menu flutuante, para áudios e navega para o formulário de Coleta ou Diário. */
  function handleOpenForm(mode: EvidenceMode) {
    setIsMenuOpen(false)
    setAudioAtivoId(null)
    navigation.navigate('Formulario', { expeditionId, mode })
  }

  /** Fecha o menu flutuante e navega para a criação/lista de lembretes da expedição. */
  function handleOpenLembrete() {
    setIsMenuOpen(false)
    navigation.navigate('Reminders', { expeditionId })
  }

  /** Renderiza a barra superior fixa com botão de voltar e título centralizado. */
  function renderHeader() {
    return (
      <View style={styles.header}>
        <TouchableOpacity
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          onPress={() => navigation.goBack()}
        >
          <ArrowLeft color={colors.textPrimary} size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalhes da Expedição</Text>
        <View style={styles.headerSpacer} />
      </View>
    )
  }

  // Carregando pela primeira vez (sem nada em cache ainda)
  if (loading && !data) {
    return (
      <SafeAreaView style={styles.wrapper}>
        {renderHeader()}
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaView>
    )
  }

  // Erro ao buscar (sem nada em cache para mostrar)
  if (error && !data) {
    return (
      <SafeAreaView style={styles.wrapper}>
        {renderHeader()}
        <View style={styles.centered}>
          <Text style={styles.notFoundText}>Não foi possível carregar a expedição.</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => refresh()}>
            <Text style={styles.retryButtonText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  // Terminou de carregar e não veio nada (id inválido, por exemplo)
  if (!data) {
    return (
      <SafeAreaView style={styles.wrapper}>
        {renderHeader()}
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>Expedição não encontrada.</Text>
        </View>
      </SafeAreaView>
    )
  }

  const status = getStatus(data.data_inicio, data.data_fim)
  // Expedição encerrada não recebe novos registros (só evidências nos registros existentes)
  const isFinalizada = status === 'Finalizada'
  // Expedicionário fora da equipe só visualiza (a API recusaria com 403)
  const podeRegistrar = podeRegistrarNaExpedicao(user, data)

  return (
    <SafeAreaView style={styles.wrapper}>
      <StatusBar barStyle="light-content" backgroundColor={colors.background} />
      {renderHeader()}
      <OfflineBanner />

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={(
          <RefreshControl
            refreshing={puxando}
            onRefresh={handleRefresh}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        )}
      >
        {/* Identificação, período e status atual da expedição */}
        <Text style={styles.expeditionName}>
          {data.descricao ?? `Expedição #${data.id}`}
        </Text>
        <View style={styles.infoRow}>
          <View style={[styles.iconRow, styles.infoItem]}>
            <Clock color={colors.placeholder} size={12} />
            <Text style={styles.info}>
              {formatDate(data.data_inicio)} – {formatDate(data.data_fim)}
            </Text>
          </View>
          <Text style={styles.status}>{status}</Text>
        </View>

        <View style={styles.divider} />

        {/* Seção da equipe participante e eventual aviso de permissão somente leitura */}
        <View style={[styles.iconRow, styles.sectionHeader]}>
          <Users size={12} color={colors.textSecondary} />
          <Text style={styles.sectionTitleText}>EQUIPE</Text>
        </View>
        {data.participantes.length > 0 ? (
          <View style={styles.teamRow}>
            {data.participantes.map(participante => (
              <View key={participante.id} style={styles.memberTag}>
                <Text style={styles.memberTagText}>{participante.nome}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyTeamText}>Nenhum participante cadastrado.</Text>
        )}

        {!podeRegistrar && (
          <View style={styles.avisoParticipantes} accessibilityRole="alert">
            <Lock size={14} color={colors.bell} />
            <Text style={styles.avisoParticipantesText}>{AVISO_SOMENTE_PARTICIPANTES}</Text>
          </View>
        )}

        <View style={styles.divider} />

        {/* Fica disponível também com a expedição finalizada */}
        <TouchableOpacity
          style={[styles.syncButton, sincronizando && styles.syncButtonDisabled]}
          onPress={handleSincronizarExpedicao}
          disabled={sincronizando}
        >
          {sincronizando
            ? <ActivityIndicator color={colors.onAccent} />
            : <RefreshCw color={colors.onAccent} size={18} />}
          <Text style={styles.syncButtonText}>
            {sincronizando ? (progressoTexto ?? 'Sincronizando...') : 'Sincronizar expedição'}
          </Text>
        </TouchableOpacity>

        {/* Seletor de abas entre Registros e Lembretes com contadores */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'registros' && styles.tabButtonActive]}
            onPress={() => setActiveTab('registros')}
          >
            <Text style={[styles.tabText, activeTab === 'registros' && styles.tabTextActive]}>
              Registros ({registros.data?.length ?? 0})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'lembretes' && styles.tabButtonActive]}
            onPress={() => setActiveTab('lembretes')}
          >
            <Text style={[styles.tabText, activeTab === 'lembretes' && styles.tabTextActive]}>
              Lembretes ({lembretes.data?.total ?? 0})
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'registros' ? (
          /* Conteúdo da aba de Registros */
          registros.loading && !registros.data ? (
            <ActivityIndicator color={colors.accent} />
          ) : registros.error && !registros.data ? (
            <View>
              <Text style={styles.emptyTeamText}>Não foi possível carregar os registros.</Text>
              <TouchableOpacity onPress={() => registros.refresh()}>
                <Text style={styles.retryLink}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : registros.data?.length ? (
            <View>
              {/* Filtros por tipo e busca aplicados apenas quando há registros */}
              <View style={styles.filtrosRegistros}>
                <FiltroChips opcoes={OPCOES_TIPO} selecionado={filtroTipo} onSelecionar={setFiltroTipo} />
                <CampoBusca
                  value={buscaRegistro}
                  onChangeText={setBuscaRegistro}
                  placeholder="Nome científico, família ou nº da coleta"
                />
              </View>
              {registrosFiltrados.length === 0 ? (
                <Text style={styles.emptyTeamText}>Nenhum registro com esse filtro.</Text>
              ) : null}
              {registrosFiltrados.map(registro => (
              <RegistroCard
                // client_uuid não muda quando o id provisório (-seq) vira o id da API
                key={registro.client_uuid ?? registro.id}
                registro={registro}
                onAddEvidencia={handleAddEvidencia}
                podeAdicionarEvidencia={podeRegistrar}
                onOpenEvidencia={handleOpenEvidencia}
                audioAtivoId={audioAtivoId}
                onActivateAudio={setAudioAtivoId}
              />
              ))}
            </View>
          ) : (
            <Text style={styles.emptyTeamText}>
              {isFinalizada || !podeRegistrar
                ? 'Nenhum registro nesta expedição.'
                : 'Nenhum registro ainda. Use o botão + para adicionar uma coleta ou diário.'}
            </Text>
          )
        ) : (
          /* Conteúdo da aba de Lembretes */
          lembretes.loading && !lembretes.data ? (
            <ActivityIndicator color={colors.accent} />
          ) : lembretes.error && !lembretes.data ? (
            <View>
              <Text style={styles.emptyTeamText}>Não foi possível carregar os lembretes.</Text>
              <TouchableOpacity onPress={() => lembretes.refresh()}>
                <Text style={styles.retryLink}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : lembretes.data?.itens.length ? (
            lembretes.data.itens.map((lembrete: Lembrete) => (
              <LembreteCard key={lembrete.id} lembrete={lembrete} />
            ))
          ) : (
            <Text style={styles.emptyTeamText}>
              {podeRegistrar
                ? 'Nenhum lembrete criado nesta expedição. Use o botão + para criar um lembrete.'
                : 'Nenhum lembrete criado nesta expedição.'}
            </Text>
          )
        )}
      </ScrollView>

      {/* Expedição finalizada é só para visualizar: sem o botão de novos registros */}
      {!isFinalizada && (
        <>
          {/* Menu de ações rápidas (Coleta, Diário, Lembrete) exibido acima do botão "+" */}
          {isMenuOpen && podeRegistrar && (
            <View style={[styles.floatingMenu, { bottom: 100 + insets.bottom }]}>
              <TouchableOpacity style={[styles.menuOption, styles.iconRow]} onPress={() => handleOpenForm('collection')}>
                <Leaf color={colors.accent} size={20} />
                <Text style={styles.menuOptionText}>Coleta</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.menuOption, styles.iconRow]} onPress={() => handleOpenForm('diary')}>
                <BookOpen color={colors.diary} size={20} />
                <Text style={styles.menuOptionText}>Diário</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.menuOption, styles.iconRow]} onPress={handleOpenLembrete}>
                <Bell color={colors.bell} size={20} />
                <Text style={styles.menuOptionText}>Lembrete</Text>
              </TouchableOpacity>
            </View>
          )}
          {/* Botão flutuante "+" posicionado acima da barra de navegação do aparelho */}
          <TouchableOpacity
            style={[styles.floatingButton, { bottom: 24 + insets.bottom }, !podeRegistrar && styles.floatingButtonDisabled]}
            onPress={() => setIsMenuOpen(!isMenuOpen)}
            disabled={!podeRegistrar}
            accessibilityState={{ disabled: !podeRegistrar }}
            accessibilityHint={podeRegistrar ? undefined : AVISO_SOMENTE_PARTICIPANTES}
          >
            <Text style={styles.floatingButtonText}><Plus color={colors.onAccent} size={32}/></Text>
          </TouchableOpacity>
        </>
      )}

      {/* Modais globais da tela: visualizador de foto/vídeo e anexo de novas evidências */}
      <EvidenciaViewer evidencia={evidenciaAberta} onClose={() => setEvidenciaAberta(null)} />
        
      <AdicionarEvidenciaModal
        registro={registroParaEvidencia}
        expedicaoId={Number(expeditionId)}
        onClose={() => setRegistroParaEvidencia(null)}
      />
    </SafeAreaView>
  )
}

/** Estilos visuais da tela de detalhes da expedição. */
const styles = StyleSheet.create({
  filtrosRegistros: {
    gap: 8,
    marginBottom: 12,
  },
  wrapper: {
    flex: 1,
    backgroundColor: colors.background,
  },
  /** Barra superior com botão voltar, título e espaçador simétrico à direita. */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderAlt,
  },
  CardIcon: {
    fontSize: 14,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
  },
  headerSpacer: { width: 22 },
  /** Padding inferior extra evita que o último card fique encoberto pelo botão "+". */
  container: {
    padding: 16,
    paddingBottom: 100,
  },
  expeditionName: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: 'bold',
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  infoItem: { marginRight: 12 },
  info: { color: colors.textSecondary, fontSize: 12 },
  status: { color: colors.accent, fontWeight: 700 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 16, marginHorizontal: -16 },
  sectionHeader: { marginBottom: 8 },
  sectionTitleText: { color: colors.textSecondary, fontSize: 12, fontWeight: 700 },
  /** Chips de integrantes que quebram linha automaticamente conforme a largura da tela. */
  teamRow: { flexDirection: 'row', flexWrap: 'wrap' },
  memberTag: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  memberTagText: { color: colors.textPrimary, fontSize: 12 },
  emptyTeamText: { color: colors.textSecondary, fontSize: 13 },
  retryLink: { color: colors.accent, fontSize: 13, marginTop: 6 },
  /** Barra de abas alternando entre Registros e Lembretes. */
  tabContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: colors.accent,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.onAccent,
  },
  /** Botão flutuante circular "+" fixado no canto inferior direito. */
  floatingButton: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingButtonDisabled: { opacity: 0.4 },
  /** Banner de alerta exibido para expedicionários fora da equipe. */
  avisoParticipantes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(242, 201, 76, 0.12)',
  },
  avisoParticipantesText: { color: colors.bell, fontSize: 12, flex: 1 },
  floatingButtonText: { color: colors.onAccent, fontSize: 28, lineHeight: 30 },
  /** Pilha de opções flutuantes posicionada logo acima do botão "+". */
  floatingMenu: { position: 'absolute', bottom: 100, right: 24 },
  menuOption: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 22,
    marginBottom: 10,
    gap: 10,
  },
  menuOptionText: { color: colors.textPrimary, fontSize: 16 },
  /** Botão principal de sincronização desta expedição. */
  syncButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  syncButtonDisabled: { opacity: 0.6 },
  syncButtonText: { color: colors.onAccent, fontSize: 16, fontWeight: '600' },
  notFound: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notFoundText: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 16,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  retryButton: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  retryButtonText: {
    color: colors.background,
    fontSize: 14,
    fontWeight: 'bold',
  },
})