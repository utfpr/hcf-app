import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Check, X } from 'lucide-react-native'

import { Multimidia } from '@/features/evento/components/Multimidia'
import { useAdicionarEvidencias } from '@/features/evento/hooks/useAdicionarEvidencias'
import { useMultimidia } from '@/features/evento/hooks/useMultimidia'
import type { RegistroExpedicao } from '@/features/evento/types'
import { colors } from '@/theme/colors'

/**
 * Modal para anexar novas evidências (fotos, vídeos, áudios ou arquivos) a um
 * registro já existente na expedição.
 *
 * Como funciona na prática:
 * - Abre quando o usuário toca em "Adicionar evidência" em um `RegistroCard`.
 * - Reutiliza o conjunto `useMultimidia` + `<Multimidia>` para capturar ou selecionar
 *   arquivos temporários no aparelho.
 * - Ao salvar, usa `useAdicionarEvidencias` para gravar as evidências na fila local
 *   do registro (elas sobem para a API na próxima sincronização).
 */

/** Propriedades aceitas pelo modal `AdicionarEvidenciaModal`. */
interface AdicionarEvidenciaModalProps {
  /** Registro alvo selecionado para receber novas evidências (`null` mantém o modal fechado). */
  registro: RegistroExpedicao | null
  /** ID da expedição dona do registro. */
  expedicaoId: number
  /** Callback chamado ao fechar o modal ou concluir o salvamento local. */
  onClose: () => void
}

/**
 * Container modal que controla a abertura e força o reset do estado interno
 * sempre que um novo registro é selecionado.
 */
export function AdicionarEvidenciaModal({ registro, expedicaoId, onClose }: AdicionarEvidenciaModalProps) {
  return (
    <Modal visible={!!registro} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* key remonta o conteúdo a cada abertura, zerando a lista de pendentes */}
        {registro ? (
          <Conteudo key={registro.id} registro={registro} expedicaoId={expedicaoId} onClose={onClose} />
        ) : null}
      </SafeAreaView>
    </Modal>
  )
}

/** Propriedades do conteúdo interno montado enquanto o modal está aberto. */
interface ConteudoProps {
  /** Registro atualmente aberto no modal. */
  registro: RegistroExpedicao
  /** ID da expedição atual. */
  expedicaoId: number
  /** Fecha o modal após cancelar ou salvar. */
  onClose: () => void
}

/**
 * Conteúdo interno do modal com captura de mídia e botão de confirmação.
 */
function Conteudo({ registro, expedicaoId, onClose }: ConteudoProps) {
  // Gerencia arquivos selecionados/gravados, erros de mídia e estado de captura em andamento
  const multimidia = useMultimidia()
  const { pendentes, setError } = multimidia

  // Hook que persiste as novas evidências localmente na fila offline da expedição
  const { trigger: adicionar, loading: isSaving } = useAdicionarEvidencias(expedicaoId)
  // Bloqueia o envio sem mídias, durante gravação/processamento ou enquanto salva
  const saveDisabled = pendentes.length === 0 || isSaving || multimidia.busy

  // Fica no aparelho; sobe junto com o resto no "Sincronizar"
  /** Valida, grava as mídias pendentes no armazenamento local e fecha o modal. */
  async function handleSave() {
    if (saveDisabled) return
    setError(null)

    try {
      await adicionar(registro, pendentes.map(p => p.payload))
    } catch {
      setError('Não foi possível salvar as evidências no aparelho. Tente novamente.')
      return
    }
    onClose()
  }

  // Exibe nome científico quando for coleta, ou "Diário" para anotações gerais
  const titulo = registro.tipo === 'COLETA'
    ? registro.coleta?.nome_cientifico ?? 'Coleta'
    : 'Diário'

  return (
    <>
      {/* Cabeçalho com identificação do registro e botão de fechar */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Adicionar evidência</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{titulo}</Text>
        </View>
        <TouchableOpacity onPress={onClose} disabled={isSaving} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <X size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Área rolável com os botões e prévias de captura multimídia */}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Multimidia state={multimidia} disabled={isSaving} />

        {/* Orientação inicial exibida enquanto nenhuma mídia foi adicionada */}
        {pendentes.length === 0 ? (
          <Text style={styles.hint}>Tire uma foto, grave um vídeo ou áudio, ou faça upload de arquivos. Você pode adicionar mais de um antes de salvar.</Text>
        ) : null}
      </ScrollView>

      {/* Botão fixo inferior para gravar as evidências no aparelho */}
      <TouchableOpacity
        style={[styles.saveButton, saveDisabled && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={saveDisabled}
      >
        {isSaving ? <ActivityIndicator color={colors.onAccent} /> : <Check size={18} color={colors.onAccent} />}
        <Text style={styles.saveButtonText}>
          {isSaving ? 'Salvando...' : `Salvar evidências${pendentes.length ? ` (${pendentes.length})` : ''}`}
        </Text>
      </TouchableOpacity>
    </>
  )
}

/** Estilos visuais do modal de adição de evidências. */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderAlt,
  },
  headerText: { flex: 1 },
  title: { color: colors.textPrimary, fontSize: 17, fontWeight: '600' },
  subtitle: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  content: { padding: 16, flexGrow: 1 },
  hint: { color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 24 },
  saveButton: {
    backgroundColor: colors.accent,
    marginHorizontal: 16,
    marginBottom: 20,
    paddingVertical: 15,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  saveButtonDisabled: { opacity: 0.5 },
  saveButtonText: { color: colors.onAccent, fontSize: 15, fontWeight: '500' },
})