import { createContext, useContext } from 'react'

/**
 * Define o contrato (tipos, Context e hook) do sistema global de feedback do app.
 *
 * A separação em dois arquivos evita dependências circulares:
 * - `FeedbackContext.ts` guarda os tipos, o Context e o hook `useFeedback()` usado pelas telas.
 * - `FeedbackProvider.tsx` implementa o estado e a interface visual (toast e diálogo).
 */

/** Categorias visuais possíveis para um aviso rápido (`toast`). */
export type TipoToast = 'sucesso' | 'erro' | 'info'

/** Dados necessários para exibir um aviso rápido no topo da tela. */
export interface ToastInput {
  /** Define cor, ícone e tempo de exibição; o padrão é `'info'`. */
  tipo?: TipoToast
  /** Frase curta e principal do aviso. */
  titulo: string
  /** Detalhe complementar exibido abaixo do título (opcional). */
  mensagem?: string
}

/** Configuração de cada botão exibido dentro de um diálogo modal. */
export interface AcaoDialogo {
  /** Texto mostrado dentro do botão (ex.: "Excluir", "Cancelar"). */
  texto: string
  /**
   * Aparência e comportamento do botão:
   * - `'padrao'`: ação principal destacada.
   * - `'cancelar'`: também é a ação executada pelo botão físico "Voltar" do Android.
   * - `'destrutivo'`: destaque em vermelho para ações irreversíveis (ex.: apagar, sair).
   */
  estilo?: 'padrao' | 'cancelar' | 'destrutivo'
  /** Função executada após o usuário tocar no botão e o diálogo fechar. */
  aoPressionar?: () => void
}

/** Dados necessários para abrir uma janela de diálogo com botões de escolha. */
export interface DialogoInput {
  /** Pergunta ou título principal do diálogo. */
  titulo: string
  /** Explicação adicional abaixo do título (opcional). */
  mensagem?: string
  /** Lista de botões de ação exibidos na parte inferior do diálogo. */
  acoes: AcaoDialogo[]
}

/** Funções disponibilizadas pelo Context para qualquer componente filho. */
export interface FeedbackContextValue {
  /** Aviso no topo que some sozinho; um novo substitui o anterior. */
  toast(input: ToastInput): void
  /** Pergunta com botões, no lugar do `Alert.alert` nativo do sistema. */
  dialogo(input: DialogoInput): void
}

/**
 * Context do React que transporta `toast` e `dialogo` pela árvore de componentes.
 * Começa como `undefined` para conseguirmos detectar se alguém esqueceu do `<FeedbackProvider>`.
 */
export const FeedbackContext = createContext<FeedbackContextValue | undefined>(undefined)

/**
 * Hook usado pelas telas para disparar toasts e diálogos de qualquer lugar do app.
 *
 * Exemplo de uso:
 * ```ts
 * const { toast, dialogo } = useFeedback()
 * toast({ tipo: 'sucesso', titulo: 'Salvo!' })
 * ```
 */
export function useFeedback(): FeedbackContextValue {
  const context = useContext(FeedbackContext)
  // Falha cedo com mensagem clara caso o hook seja chamado fora do Provider
  if (!context) throw new Error('useFeedback precisa estar dentro de <FeedbackProvider>')
  return context
}
