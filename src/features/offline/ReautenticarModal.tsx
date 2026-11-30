import { useState } from 'react'
import {
  ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native'

import { useAuth } from '@/contexts/Auth/useAuth'
import { colors } from '@/theme/colors'

/**
 * Modal de reautenticação rápida exibido pelo `OfflineContext` quando o token vence
 * antes ou durante uma sincronização.
 *
 * Como funciona na prática:
 * 1. Mantém o usuário na área logada sem apagar `pendencias.json` nem exigir novo login
 *    completo (o campo de e-mail fica travado no usuário atual).
 * 2. Ao digitar a senha e confirmar, chama `reautenticar(senha)` do `AuthContext`; se der
 *    certo, limpa o estado local e aciona `onSucesso` para o `OfflineProvider` retomar o envio.
 */

/** Propriedades aceitas por `<ReautenticarModal>`. */
interface ReautenticarModalProps {
  /** Controla se o modal sobreposto está visível na tela. */
  visible: boolean
  /** Callback executado após renovar a sessão com sucesso para retomar a sincronização. */
  onSucesso: () => void
  /** Callback executado quando o usuário cancela ou fecha o modal pelo botão voltar. */
  onCancelar: () => void
}

/** Sessão vencida com dados para enviar: só a senha, com o e-mail do usuário travado */
export function ReautenticarModal({ visible, onSucesso, onCancelar }: ReautenticarModalProps) {
  const { user, reautenticar } = useAuth()
  // Estados locais do formulário de senha dentro do modal
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Limpa senha e mensagem de erro antes de notificar o cancelamento ao `OfflineContext`
  function fechar() {
    setSenha('')
    setErro(null)
    onCancelar()
  }

  // Envia a senha ao `AuthContext` para renovar os tokens preservando a pasta offline do usuário
  async function handleEntrar() {
    if (!senha || enviando) return
    setEnviando(true)
    setErro(null)
    const resultado = await reautenticar(senha)
    setEnviando(false)
    if (!resultado.ok) {
      setErro(resultado.message ?? 'Não foi possível entrar.')
      return
    }
    setSenha('')
    onSucesso()
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={fechar}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Sessão expirada</Text>
          <Text style={styles.text}>
            Digite sua senha para continuar. Os registros salvos no aparelho estão seguros e
            serão enviados assim que você entrar.
          </Text>

          {/* E-mail bloqueado para impedir troca de conta enquanto há pendências locais */}
          <Text style={styles.label}>E-mail</Text>
          <TextInput style={[styles.input, styles.inputTravado]} value={user?.email} editable={false} />

          <Text style={styles.label}>Senha</Text>
          <TextInput
            style={styles.input}
            value={senha}
            onChangeText={setSenha}
            secureTextEntry
            autoFocus
            placeholder="••••••••••"
            placeholderTextColor={colors.placeholder}
            onSubmitEditing={handleEntrar}
          />

          {/* Exibe feedback de senha incorreta ou falha de rede retornado por `reautenticar` */}
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}

          <View style={styles.actions}>
            <Pressable style={styles.secondary} onPress={fechar} disabled={enviando}>
              <Text style={styles.secondaryText}>Cancelar</Text>
            </Pressable>
            <Pressable
              style={[styles.primary, (!senha || enviando) && styles.disabled]}
              onPress={handleEntrar}
              disabled={!senha || enviando}
            >
              {/* Substitui o texto pelo indicador de carregamento enquanto valida a senha */}
              {enviando
                ? <ActivityIndicator color={colors.onAccent} />
                : <Text style={styles.primaryText}>Entrar e sincronizar</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}

// Estilos visuais do diálogo modal de reautenticação
const styles = StyleSheet.create({
  /** Fundo escuro semitransparente que centraliza o cartão do modal na tela. */
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  /** Cartão principal do modal com bordas arredondadas e espaçamento interno. */
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 16,
    padding: 20,
  },
  /** Título de destaque "Sessão expirada". */
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 8 },
  /** Texto explicativo tranquilizando o usuário sobre a segurança dos dados locais. */
  text: { color: colors.textSecondary, fontSize: 14, lineHeight: 20, marginBottom: 16 },
  /** Rótulo dos campos de e-mail e senha. */
  label: { color: colors.textSecondary, fontSize: 13, marginBottom: 6 },
  /** Estilo base dos campos de entrada do modal. */
  input: {
    borderWidth: 1,
    borderColor: colors.borderAlt,
    borderRadius: 10,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  /** Reduz a opacidade do campo de e-mail para indicar que não é editável. */
  inputTravado: { opacity: 0.6 },
  /** Mensagem de erro exibida em vermelho quando a autenticação falha. */
  erro: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  /** Linha inferior com os botões de cancelar e confirmar alinhados à direita. */
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  /** Área clicável do botão secundário "Cancelar". */
  secondary: { paddingVertical: 12, paddingHorizontal: 16 },
  /** Texto do botão "Cancelar". */
  secondaryText: { color: colors.textSecondary, fontSize: 15 },
  /** Botão principal de confirmação com largura mínima fixa para evitar saltos ao exibir o spinner. */
  primary: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    minWidth: 150,
    alignItems: 'center',
  },
  /** Texto do botão principal "Entrar e sincronizar". */
  primaryText: { color: colors.onAccent, fontSize: 15, fontWeight: '600' },
  /** Aparência esmaecida aplicada quando a senha está vazia ou o envio está em curso. */
  disabled: { opacity: 0.5 },
})
