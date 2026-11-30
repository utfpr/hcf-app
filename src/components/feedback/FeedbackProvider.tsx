import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CircleAlert, CircleCheck, Info } from 'lucide-react-native'

import { colors } from '@/theme/colors'

import {
  type AcaoDialogo,
  type DialogoInput,
  FeedbackContext,
  type FeedbackContextValue,
  type TipoToast,
  type ToastInput,
} from './FeedbackContext'

// Erro fica mais tempo na tela porque costuma trazer uma instrução para o usuário ler.
// O tipo `Record<TipoToast, number>` obriga que todos os tipos de toast tenham uma duração definida.
const DURACAO_MS: Record<TipoToast, number> = { sucesso: 3500, info: 3500, erro: 5000 }

/** Cor da borda lateral e do ícone para cada tipo de toast. */
const COR: Record<TipoToast, string> = {
  sucesso: colors.accent,
  info: colors.diary,
  erro: colors.danger,
}

/** Componente de ícone correspondente a cada tipo de toast. */
const ICONE: Record<TipoToast, typeof Info> = {
  sucesso: CircleCheck,
  info: Info,
  erro: CircleAlert,
}

interface ToastAtual extends ToastInput {
  // Muda a cada novo aviso, mesmo com texto repetido: usado como `key` para reiniciar o timer e a animação
  id: number
}

/**
 * Provedor global de avisos (`toast`) e perguntas (`dialogo`) no visual do app,
 * substituindo os diálogos nativos do Android/iOS (`Alert.alert`).
 * Deve envolver a aplicação acima de Auth e Offline, pois ambos também disparam avisos.
 */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  // Estado do toast atualmente visível (`null` = nenhum toast na tela)
  const [toastAtual, setToastAtual] = useState<ToastAtual | null>(null)
  // Estado do diálogo atualmente aberto (`null` = modal fechado)
  const [dialogoAtual, setDialogoAtual] = useState<DialogoInput | null>(null)
  // `useRef` guarda um contador que persiste entre renderizações sem causar nova renderização ao mudar
  const proximoId = useRef(1)

  // `useCallback` mantém a mesma referência de função entre renders para não re-renderizar quem usa `useFeedback()`
  const toast = useCallback((input: ToastInput) => {
    setToastAtual({ ...input, id: proximoId.current++ })
  }, [])

  const dialogo = useCallback((input: DialogoInput) => {
    setDialogoAtual(input)
  }, [])

  // `useMemo` evita recriar o objeto `{ toast, dialogo }` a cada renderização do Provider
  const value = useMemo<FeedbackContextValue>(() => ({ toast, dialogo }), [toast, dialogo])

  return (
    <FeedbackContext.Provider value={value}>
      {/* Toda a árvore de telas do aplicativo fica aqui dentro */}
      {children}

      {/* `key={toastAtual.id}` faz o React desmontar o toast antigo e montar o novo do zero */}
      {toastAtual ? <Toast key={toastAtual.id} toast={toastAtual} aoFechar={() => setToastAtual(null)} /> : null}

      <Dialogo dialogo={dialogoAtual} aoFechar={() => setDialogoAtual(null)} />
    </FeedbackContext.Provider>
  )
}

/**
 * Cartão flutuante de notificação no topo da tela que entra deslizando,
 * fecha automaticamente após alguns segundos ou ao ser tocado pelo usuário.
 */
function Toast({ toast, aoFechar }: { toast: ToastAtual; aoFechar: () => void }) {
  // `insets.top` dá a altura segura abaixo da barra de status / notch do aparelho
  const insets = useSafeAreaInsets()
  const tipo = toast.tipo ?? 'info'
  const Icone = ICONE[tipo]
  // Valor animado que vai de 0 (invisível/escondido) até 1 (totalmente visível)
  const visibilidade = useRef(new Animated.Value(0)).current

  /** Anima a saída (fade out) e só depois avisa o Provider para remover o componente. */
  const fechar = useCallback(() => {
    Animated.timing(visibilidade, { toValue: 0, duration: 180, useNativeDriver: true }).start(aoFechar)
  }, [visibilidade, aoFechar])

  // Ao montar o toast: anima a entrada e agenda o fechamento automático
  useEffect(() => {
    Animated.timing(visibilidade, { toValue: 1, duration: 200, useNativeDriver: true }).start()
    const timer = setTimeout(fechar, DURACAO_MS[tipo])
    // Função de limpeza: cancela o timer se o toast for substituído ou desmontado antes da hora
    return () => clearTimeout(timer)
  }, [visibilidade, fechar, tipo])

  // Converte a escala 0..1 em um deslocamento vertical suave (-16px até 0px)
  const translateY = visibilidade.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] })

  return (
    <Animated.View
      // `box-none` permite tocar normalmente na tela atrás da área transparente ao redor do toast
      pointerEvents="box-none"
      style={[styles.toastArea, { top: insets.top + 8, opacity: visibilidade, transform: [{ translateY }] }]}
    >
      <Pressable
        style={[styles.toast, { borderLeftColor: COR[tipo] }]}
        onPress={fechar}
        accessibilityRole="alert"
        accessibilityLabel={toast.mensagem ? `${toast.titulo}. ${toast.mensagem}` : toast.titulo}
        accessibilityHint="Toque para fechar"
      >
        <Icone size={20} color={COR[tipo]} />
        <View style={styles.toastTextos}>
          <Text style={styles.toastTitulo}>{toast.titulo}</Text>
          {toast.mensagem ? <Text style={styles.toastMensagem}>{toast.mensagem}</Text> : null}
        </View>
      </Pressable>
    </Animated.View>
  )
}

/**
 * Janela modal centralizada para confirmações e escolhas com múltiplos botões.
 */
function Dialogo({ dialogo, aoFechar }: { dialogo: DialogoInput | null; aoFechar: () => void }) {
  // Procura se existe algum botão marcado como `'cancelar'` para associá-lo ao "Voltar" do Android
  const cancelar = dialogo?.acoes.find(acao => acao.estilo === 'cancelar')
  // Guarda temporariamente a ação escolhida até o modal terminar de fechar no iOS
  const pendente = useRef<AcaoDialogo | undefined>(undefined)

  /** Executa o callback da ação pendente (se existir) e limpa a referência. */
  function executarPendente() {
    const acao = pendente.current
    pendente.current = undefined
    acao?.aoPressionar?.()
  }

  // No iOS, abrir outra tela ou recurso nativo (ex.: câmera) enquanto o Modal ainda está
  // fechando falha silenciosamente: por isso a ação espera o evento `onDismiss` do Modal.
  // O Android não possui `onDismiss` e não sofre desse problema, então executa na hora.
  function escolher(acao: AcaoDialogo | undefined) {
    pendente.current = acao
    aoFechar()
    if (Platform.OS !== 'ios') executarPendente()
  }

  return (
    <Modal
      visible={dialogo !== null}
      transparent
      // Faz o fundo escurecido do modal cobrir também a barra de status no Android
      statusBarTranslucent
      animationType="fade"
      onDismiss={executarPendente}
      // Botão "Voltar" do Android: só fecha quando há uma opção de cancelar definida
      onRequestClose={() => { if (cancelar) escolher(cancelar) }}
    >
      <View style={styles.fundo}>
        {dialogo ? (
          <View style={styles.dialogo} accessibilityRole="alert">
            <Text style={styles.dialogoTitulo}>{dialogo.titulo}</Text>
            {dialogo.mensagem ? <Text style={styles.dialogoMensagem}>{dialogo.mensagem}</Text> : null}

            <View style={styles.acoes}>
              {dialogo.acoes.map(acao => (
                <TouchableOpacity
                  key={acao.texto}
                  style={[
                    styles.acao,
                    acao.estilo === 'cancelar' && styles.acaoCancelar,
                    acao.estilo === 'destrutivo' && styles.acaoDestrutiva,
                  ]}
                  onPress={() => escolher(acao)}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.acaoTexto,
                      acao.estilo === 'cancelar' && styles.acaoTextoCancelar,
                      acao.estilo === 'destrutivo' && styles.acaoTextoDestrutiva,
                    ]}
                  >
                    {acao.texto}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  toastArea: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 1000, // Garante que o toast fique acima de outros elementos no iOS
    elevation: 10, // Garante que o toast fique acima de outros elementos no Android
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    borderLeftWidth: 4, // Faixa colorida à esquerda indicando sucesso, info ou erro
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  toastTextos: {
    flex: 1,
    gap: 2,
  },
  toastTitulo: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  toastMensagem: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialogo: {
    width: '100%',
    maxWidth: 360,
    padding: 20,
    backgroundColor: colors.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderAlt,
  },
  dialogoTitulo: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
  },
  dialogoMensagem: {
    marginTop: 8,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  acoes: {
    marginTop: 20,
    gap: 8,
  },
  acao: {
    minHeight: 44, // Altura mínima recomendada para toque confortável em dispositivos móveis
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.accent,
  },
  acaoCancelar: {
    backgroundColor: colors.surfaceAlt,
  },
  acaoDestrutiva: {
    backgroundColor: 'rgba(252, 165, 165, 0.15)',
  },
  acaoTexto: {
    color: colors.onAccent,
    fontSize: 15,
    fontWeight: '500',
  },
  acaoTextoCancelar: {
    color: colors.textPrimary,
  },
  acaoTextoDestrutiva: {
    color: colors.danger,
  },
})
