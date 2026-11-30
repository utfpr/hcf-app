import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigation, usePreventRemove } from '@react-navigation/native'

import { useFeedback } from '@/components/feedback/FeedbackContext'

/**
 * Hook de proteção contra saída acidental de formulários com rascunho não salvo na fila.
 *
 * Como funciona na prática:
 * 1. Usa `usePreventRemove` do React Navigation para interceptar o botão voltar, gesto de
 *    retorno ou botão físico do Android quando há campos preenchidos ou anexos (`pendente`).
 * 2. Exibe um diálogo explicando que os dados e anexos continuam salvos como rascunho no
 *    aparelho, mas só entram na fila de envio offline depois que o usuário tocar em "Salvar".
 * 3. Quando o formulário conclui o salvamento na `OfflineStore`, chama `sair(acao)` para
 *    desligar o bloqueio e navegar no próximo render sem exibir o diálogo.
 */

/** Parâmetros que indicam se o formulário possui alterações ainda não enviadas para a fila offline. */
interface OpcoesConfirmarSaida {
  /** `true` quando há algo preenchido ou anexado que ainda não foi salvo. */
  pendente: boolean
  /** Quantidade de fotos/áudios anexados no formulário atual (adapta a mensagem do diálogo). */
  anexos: number
}

/** Texto do aviso ao sair: o rascunho guarda tudo, mas só o "Salvar" põe na fila de envio */
export function mensagemSaida(anexos: number): string {
  if (anexos === 0) {
    return 'O que você preencheu fica guardado neste aparelho como rascunho e volta quando você abrir o formulário de novo.'
  }
  const quem = anexos === 1 ? 'O anexo' : `Os ${anexos} anexos`
  return `${quem} e o que você preencheu ficam guardados neste aparelho como rascunho. `
    + 'Eles só entram na fila de envio depois de salvar.'
}

/**
 * Pergunta antes de sair de um formulário com algo não salvo (botão voltar, gesto
 * ou voltar do Android), para quem voltou sem querer não achar que perdeu os anexos.
 * `sair` é a saída depois de salvar, sem perguntar.
 */
export function useConfirmarSaida({ pendente, anexos }: OpcoesConfirmarSaida) {
  const navigation = useNavigation()
  const { dialogo } = useFeedback()
  // Quando `true`, desativa `usePreventRemove` para permitir sair programaticamente após salvar
  const [liberado, setLiberado] = useState(false)
  // Guarda a função de navegação que será disparada assim que `liberado` atualizar o bloqueio
  const depoisDeLiberar = useRef<(() => void) | null>(null)

  // Intercepta tentativas de sair da tela enquanto houver alterações não salvas e o bloqueio estiver ativo
  usePreventRemove(pendente && !liberado, ({ data }) => {
    dialogo({
      titulo: 'Sair sem salvar?',
      mensagem: mensagemSaida(anexos),
      acoes: [
        { texto: 'Sair', estilo: 'destrutivo', aoPressionar: () => navigation.dispatch(data.action) },
        { texto: 'Continuar editando', estilo: 'cancelar' },
      ],
    })
  })

  // A navegação só pode sair depois que o bloqueio foi desligado (no render seguinte)
  useEffect(() => {
    if (!liberado || !depoisDeLiberar.current) return
    const acao = depoisDeLiberar.current
    depoisDeLiberar.current = null
    acao()
  }, [liberado])

  /** Libera o bloqueio de saída e executa `acao` no ciclo seguinte (usado após salvar com sucesso). */
  const sair = useCallback((acao: () => void) => {
    depoisDeLiberar.current = acao
    setLiberado(true)
  }, [])

  return { sair }
}
