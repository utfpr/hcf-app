import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  AlertCircle, BookOpen, Check, ChevronRight, CloudDownload, CloudUpload, RefreshCw, Wifi, WifiOff, X,
} from 'lucide-react-native'
import React, { useMemo, useState } from 'react'
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useAuth } from '@/contexts/Auth/useAuth'
import { useFeedback } from '@/components/feedback/FeedbackContext'
import { useHomeExpeditions } from '@/features/home/hooks/useHomeExpeditions'
import { useOffline } from '@/features/offline/OfflineContext'
import type { Pendencias } from '@/features/offline/types'
import { useSync } from '@/features/sync/hooks/useSync'
import { useTaxonomia } from '@/features/taxonomia/hooks/useTaxonomia'
import { useConexao } from '@/libraries/network/conexao'
import { RootStackParamList } from '@/navigation/types'
import { colors } from '@/theme/colors'

import type { SyncResult } from './types'

/**
 * Tela dedicada de gerenciamento de sincronização do aplicativo.
 *
 * Como funciona na prática:
 * 1. Exibe o resumo da última sincronização, o status de conexão (Wi-Fi/offline),
 *    a contagem ou progresso de itens pendentes e eventuais itens recusados pela API.
 * 2. Permite escolher uma expedição específica (via modal) e sincronizar apenas ela,
 *    ou executar ações separadas: só enviar pendências, só baixar expedições, importar
 *    famílias taxonômicas ou sincronizar tudo pelo botão fixo no rodapé.
 * 3. Conecta-se a `useOffline`, `useSync`, `useTaxonomia`, `useHomeExpeditions` e `useConexao`.
 */

/** Identificador de qual botão/ação está em execução para travar cliques duplicados e mostrar spinner. */
type Action = 'current' | 'enviar' | 'baixar' | 'taxonomy' | 'all'

/** Estrutura resumida para listar na tela cada item que falhou na última sincronização. */
interface ItemComErro {
  /** Identificador local do item na fila (`local_id`). */
  id: string
  /** Rótulo legível do item (ex.: nome da coleta, diário, lembrete ou arquivo de mídia). */
  titulo: string
  /** Motivo do erro devolvido pela API ou pela validação local. */
  erro: string
}

// O que a API recusou na última sincronização, para o usuário saber o que corrigir
function itensComErro(pendencias: Pendencias | null): ItemComErro[] {
  if (!pendencias) return []
  return [
    ...pendencias.eventos.filter(item => item.status === 'error').map(item => ({
      id: item.local_id,
      titulo: item.payload.tipo === 'COLETA'
        ? `Coleta${item.payload.coleta?.nome_cientifico ? `: ${item.payload.coleta.nome_cientifico}` : ''}`
        : 'Diário',
      erro: item.erro ?? '',
    })),
    ...pendencias.lembretes.filter(item => item.status === 'error').map(item => ({
      id: item.local_id,
      titulo: `Lembrete: ${item.payload.local_coleta}`,
      erro: item.erro ?? '',
    })),
    ...pendencias.midias.filter(item => item.status === 'error').map(item => ({
      id: item.local_id,
      titulo: `Mídia: ${item.payload.nome}`,
      erro: item.erro ?? '',
    })),
  ]
}

/**
 * Tela modal/stack de sincronização manual de dados, expedições e taxonomia.
 */
export function SyncScreen() {
  const { toast } = useFeedback()

  /** Exibe um toast de sucesso ou erro conforme o `SyncResult` devolvido pela operação. */
  function mostrarResultado(titulo: string, resultado: SyncResult, sucesso: string) {
    toast(resultado.success
      ? { tipo: 'sucesso', titulo, mensagem: sucesso }
      : { tipo: 'erro', titulo, mensagem: resultado.message ?? 'Não foi possível concluir.' })
  }

  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const { active, future, history, loading, error } = useHomeExpeditions()
  const { lastSyncFormatted, progressoTexto } = useSync()
  const { sincronizar, baixar, pendencias, pendentes } = useOffline()
  const taxonomia = useTaxonomia()
  const { wifi, online } = useConexao()
  // Qual ação está rodando no momento (null quando ocioso)
  const [busy, setBusy] = useState<Action | null>(null)
  // ID da expedição selecionada manualmente pelo usuário no modal
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // Controla a abertura do modal de escolha de expedição
  const [pickerOpen, setPickerOpen] = useState(false)

  // Agrupa expedições não vazias por fase para exibir no modal seletor
  const secoes = useMemo(() => [
    { titulo: 'Em andamento', itens: active },
    { titulo: 'Planejadas', itens: future },
    { titulo: 'Finalizadas', itens: history },
  ].filter(secao => secao.itens.length > 0), [active, future, history])

  // A expedição escolhida pelo usuário; sem escolha, a que está em andamento (ou a próxima planejada)
  const current = useMemo(() => {
    const escolhida = selectedId
      ? [...active, ...future, ...history].find(item => item.id === selectedId)
      : undefined
    return escolhida ?? active[0] ?? future[0]
  }, [selectedId, active, future, history])
  // Lista memorizada de itens com erro para evitar reprocessar pendências a cada render
  const erros = useMemo(() => itensComErro(pendencias), [pendencias])

  /** Executa uma das ações de sincronização garantindo bloqueio de UI enquanto `busy` estiver ativo. */
  async function run(action: Action) {
    setBusy(action)
    try {
      if (action === 'taxonomy') {
        mostrarResultado('Dados taxonômicos', await taxonomia.importar(), 'Famílias atualizadas no aparelho.')
      } else if (action === 'enviar') {
        mostrarResultado(
          'Envio',
          await sincronizar({ semBaixar: true }),
          'Tudo o que estava no aparelho foi enviado para o servidor.',
        )
      } else if (action === 'baixar') {
        mostrarResultado(
          'Dados da API',
          await baixar(),
          'Expedições, registros e lembretes atualizados no aparelho.',
        )
      } else if (action === 'current' && current) {
        mostrarResultado(
          'Sincronização',
          await sincronizar({ expedicaoId: Number(current.id) }),
          'Os registros da expedição foram sincronizados.',
        )
      } else {
        mostrarResultado('Sincronização', await sincronizar(), 'Todos os dados foram sincronizados com sucesso.')
      }
    } finally {
      setBusy(null)
    }
  }

  /** Abre o modal inferior para o usuário trocar a expedição alvo. */
  function handleChooseExpedition() {
    setPickerOpen(true)
  }

  /** Seleciona uma expedição no modal e fecha a lista. */
  function handleSelectExpedition(id: string) {
    setSelectedId(id)
    setPickerOpen(false)
  }

  /** Define o texto exibido no cartão da expedição atual conforme o estado de carregamento/erro. */
  function currentTitle() {
    if (current) return current.name
    if (loading) return 'Carregando...'
    if (error) return 'Não foi possível carregar a expedição'
    return 'Nenhuma expedição ativa esta semana'
  }

  // Enquanto alguma ação estiver rodando, todos os botões ficam desabilitados
  const disabled = busy !== null
  // Enviar exige Wi-Fi; importar taxonomia (API → app) funciona em qualquer rede
  const envioBloqueado = disabled || !wifi

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Cabeçalho com botão de fechar e nome do usuário logado */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <X size={24} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.userName} numberOfLines={1}>{user?.nome}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Sincronize seus dados</Text>
        <Text style={styles.subtitle}>
          Tudo o que você registra fica salvo no aparelho, mesmo offline. Ao abrir o app no
          Wi-Fi, as expedições do web e a taxonomia são baixadas sozinhas. "Sincronizar tudo"
          envia o que está no aparelho e baixa tudo de novo.
        </Text>
        <Text style={styles.lastSyncInfo}>Última sincronização: {lastSyncFormatted}</Text>

        {/* Indicador de conexão Wi-Fi exigida para envios ao servidor */}
        <View style={styles.statusRow}>
          {wifi ? <Wifi size={16} color={colors.accent} /> : <WifiOff size={16} color={colors.danger} />}
          <Text style={[styles.statusText, !wifi && styles.statusTextAlerta]}>
            {wifi ? 'Conectado ao Wi-Fi' : 'Sem Wi-Fi: conecte-se para sincronizar'}
          </Text>
        </View>
        {/* Mostra progresso em tempo real durante o envio ou o total de itens na fila */}
        <Text style={styles.pendentesText}>
          {progressoTexto
            ?? (pendentes === 0
              ? 'Nada pendente: tudo o que está no aparelho já foi enviado.'
              : `${pendentes} item(ns) aguardando envio.`)}
        </Text>

        {/* Quadro de erros exibido apenas quando a API recusou algum item anteriormente */}
        {erros.length > 0 ? (
          <View style={styles.errorBox}>
            <View style={styles.statusRow}>
              <AlertCircle size={16} color={colors.danger} />
              <Text style={styles.errorTitle}>Itens recusados pela API ({erros.length})</Text>
            </View>
            {erros.map(item => (
              <View key={item.id} style={styles.errorItem}>
                <Text style={styles.errorItemTitle} numberOfLines={1}>{item.titulo}</Text>
                <Text style={styles.errorItemText}>{item.erro}</Text>
              </View>
            ))}
            <Text style={styles.errorHint}>Eles são tentados de novo a cada sincronização.</Text>
          </View>
        ) : null}

        {/* Seção de sincronização focada em uma expedição escolhida */}
        <Text style={styles.sectionLabel}>Expedição a sincronizar</Text>
        <Pressable style={styles.currentCard} onPress={handleChooseExpedition} disabled={disabled}>
          <View style={styles.currentInfo}>
            <Text style={styles.currentName} numberOfLines={2}>{currentTitle()}</Text>
            {current ? (
              <Text style={styles.currentMeta} numberOfLines={1}>
                {current.date} – {current.location}
              </Text>
            ) : null}
          </View>
          <ChevronRight size={20} color={colors.textSecondary} />
        </Pressable>

        <Pressable
          style={[styles.primaryButton, (envioBloqueado || !current) && styles.buttonDisabled]}
          onPress={() => run('current')}
          disabled={envioBloqueado || !current}
        >
          {busy === 'current' ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <RefreshCw size={18} color={colors.onAccent} />
          )}
          <Text style={styles.primaryButtonText}>Sincronizar expedição</Text>
        </Pressable>

        {/* Seção de ações granulares: apenas enviar, apenas baixar ou atualizar taxonomia */}
        <Text style={styles.sectionLabel}>Só enviar ou só baixar</Text>
        <Pressable
          style={[styles.secondaryButton, styles.secondaryButtonSpaced, (envioBloqueado || pendentes === 0) && styles.buttonDisabled]}
          onPress={() => run('enviar')}
          disabled={envioBloqueado || pendentes === 0}
        >
          {busy === 'enviar' ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <CloudUpload size={18} color={colors.accent} />
          )}
          <Text style={styles.secondaryButtonText}>Enviar tudo para o servidor</Text>
        </Pressable>

        <Pressable
          style={[styles.secondaryButton, styles.secondaryButtonSpaced, (disabled || !online) && styles.buttonDisabled]}
          onPress={() => run('baixar')}
          disabled={disabled || !online}
        >
          {busy === 'baixar' ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <CloudDownload size={18} color={colors.accent} />
          )}
          <Text style={styles.secondaryButtonText}>Atualizar expedições</Text>
        </Pressable>

        <Pressable
          style={[styles.secondaryButton, (disabled || !online) && styles.buttonDisabled]}
          onPress={() => run('taxonomy')}
          disabled={disabled || !online}
        >
          {busy === 'taxonomy' ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <BookOpen size={18} color={colors.accent} />
          )}
          <Text style={styles.secondaryButtonText}>Sincronizar dados taxonômicos</Text>
        </Pressable>
        <Text style={styles.taxonomiaInfo}>
          {taxonomia.atualizadoEm
            ? `${taxonomia.total} famílias no aparelho (atualizado em ${taxonomia.atualizadoEm})`
            : 'Dados taxonômicos ainda não importados'}
        </Text>
      </ScrollView>

      {/* Rodapé fixo com o botão principal de sincronização completa */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          style={[styles.primaryButton, styles.footerButton, envioBloqueado && styles.buttonDisabled]}
          onPress={() => run('all')}
          disabled={envioBloqueado}
        >
          {busy === 'all' ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <RefreshCw size={18} color={colors.onAccent} />
          )}
          <Text style={styles.primaryButtonText}>Sincronizar tudo</Text>
        </Pressable>
      </View>

      {/* Modal bottom-sheet para escolher qual expedição sincronizar individualmente */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setPickerOpen(false)}>
          {/* `onPress` vazio impede que toques dentro da folha fechem o modal por propagação */}
          <Pressable style={[styles.modalSheet, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Escolha a expedição</Text>
              <Pressable onPress={() => setPickerOpen(false)} hitSlop={10}>
                <X size={22} color={colors.textPrimary} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalContent}>
              {secoes.length === 0 ? (
                <Text style={styles.modalEmpty}>Nenhuma expedição no aparelho</Text>
              ) : secoes.map(secao => (
                <View key={secao.titulo} style={styles.modalSection}>
                  <Text style={styles.sectionLabel}>{secao.titulo}</Text>
                  {secao.itens.map(item => {
                    const selecionada = item.id === current?.id
                    return (
                      <Pressable
                        key={item.id}
                        style={[styles.modalItem, selecionada && styles.modalItemSelected]}
                        onPress={() => handleSelectExpedition(item.id)}
                      >
                        <View style={styles.currentInfo}>
                          <Text style={styles.currentName} numberOfLines={2}>{item.name}</Text>
                          <Text style={styles.currentMeta} numberOfLines={1}>
                            {item.date} – {item.location}
                          </Text>
                        </View>
                        {selecionada ? <Check size={20} color={colors.accent} /> : null}
                      </Pressable>
                    )
                  })}
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

// Estilos da tela de sincronização, cartões, botões de ação e modal seletor
const styles = StyleSheet.create({
  /** Contêiner raiz em tela cheia usando a cor de fundo do tema. */
  container: { flex: 1, backgroundColor: colors.background },
  /** Barra superior com botão de fechar à esquerda e nome do usuário à direita. */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  userName: { color: colors.textPrimary, fontSize: 16, maxWidth: '60%' },
  content: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 24 },
  title: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 12,
  },
  lastSyncInfo: {
    color: colors.accent,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: '500',
  },
  /** Linha de ícone + texto para status de Wi-Fi ou cabeçalho de erros. */
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusText: { color: colors.textSecondary, fontSize: 13 },
  statusTextAlerta: { color: colors.danger },
  pendentesText: { color: colors.textPrimary, fontSize: 14, marginTop: 8, marginBottom: 20 },
  /** Caixa destacada com borda vermelha listando itens recusados pela API. */
  errorBox: {
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  errorTitle: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  errorItem: { marginTop: 10 },
  errorItemTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  errorItemText: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  errorHint: { color: colors.textSecondary, fontSize: 12, marginTop: 10 },
  sectionLabel: { color: colors.textSecondary, fontSize: 13, marginBottom: 8 },
  /** Cartão clicável que mostra a expedição atualmente selecionada para sincronizar. */
  currentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  currentInfo: { flex: 1, marginRight: 12 },
  currentName: { color: colors.textPrimary, fontSize: 16, fontWeight: '600' },
  currentMeta: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  /** Botão de destaque preenchido com a cor principal (`colors.accent`). */
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  primaryButtonText: { color: colors.onAccent, fontSize: 16, fontWeight: '600' },
  /** Botão secundário com contorno verde para ações isoladas (enviar, baixar, taxonomia). */
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.backgroundAccent,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
  },
  secondaryButtonText: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  secondaryButtonSpaced: { marginBottom: 12 },
  taxonomiaInfo: { color: colors.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 },
  /** Reduz opacidade para sinalizar visualmente botões bloqueados (sem Wi-Fi/offline/ocupado). */
  buttonDisabled: { opacity: 0.5 },
  /** Barra fixa inferior contendo o botão "Sincronizar tudo". */
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerButton: { marginBottom: 0 },
  /** Fundo semitransparente atrás do modal de seleção de expedição. */
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  /** Folha inferior arredondada que lista as expedições disponíveis no aparelho. */
  modalSheet: {
    maxHeight: '75%',
    backgroundColor: colors.background,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '600' },
  modalContent: { paddingHorizontal: 20, paddingTop: 16 },
  modalEmpty: { color: colors.textSecondary, fontSize: 14, textAlign: 'center', paddingVertical: 24 },
  modalSection: { marginBottom: 8 },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
  },
  modalItemSelected: { borderColor: colors.accent },
})
