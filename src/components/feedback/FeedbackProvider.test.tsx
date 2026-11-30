import React from 'react'
import { Modal, Platform, Text, TouchableOpacity } from 'react-native'
import ReactTestRenderer from 'react-test-renderer'

import { type FeedbackContextValue, useFeedback } from './FeedbackContext'
import { FeedbackProvider } from './FeedbackProvider'

/**
 * Testes automatizados (Jest + react-test-renderer) do `FeedbackProvider`.
 *
 * Como os testes rodam no Node.js (sem celular nem tela real), usamos:
 * - mocks para simular APIs nativas (como áreas seguras da tela);
 * - `ReactTestRenderer` para montar os componentes em memória e inspecionar o que foi renderizado;
 * - timers falsos (`jest.useFakeTimers`) para avançar o relógio instantaneamente.
 */

// Simula o espaço ocupado pela barra de status no topo do aparelho durante os testes
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}))

// No iOS a ação só roda quando o Modal termina de fechar (`onDismiss`).
// Como o ambiente de teste não roda animações nativas de fechamento, disparamos `onDismiss` manualmente.
function terminarDeFechar(renderer: ReactTestRenderer.ReactTestRenderer) {
  if (Platform.OS === 'ios') ReactTestRenderer.act(() => renderer.root.findByType(Modal).props.onDismiss())
}

/**
 * Monta um `<FeedbackProvider>` em memória e expõe:
 * - `feedback`: o objeto retornado por `useFeedback()` para chamar `toast()` e `dialogo()` nos testes;
 * - `renderer`: a árvore renderizada para simular cliques e verificar props;
 * - `textos()`: função auxiliar que devolve todos os textos visíveis na árvore atual.
 */
function renderizar() {
  const feedback: { atual?: FeedbackContextValue } = {}
  // Componente invisível usado só para capturar o valor do Context dentro do Provider
  function Captura() {
    feedback.atual = useFeedback()
    return null
  }
  let renderer!: ReactTestRenderer.ReactTestRenderer
  // `act(...)` garante que o React processe todas as atualizações de estado antes das asserções
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<FeedbackProvider><Captura /></FeedbackProvider>)
  })
  const textos = () => renderer.root.findAllByType(Text).map(node => [node.props.children].flat().join(''))
  return { feedback: feedback.atual!, renderer, textos }
}

describe('FeedbackProvider', () => {
  // Substitui `setTimeout` por um relógio controlado pelo Jest antes de cada teste
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('mostra o toast e o esconde sozinho depois do tempo', () => {
    const { feedback, textos } = renderizar()

    ReactTestRenderer.act(() => {
      feedback.toast({ tipo: 'sucesso', titulo: 'Coleta salva', mensagem: 'Salvo no aparelho.' })
    })
    expect(textos()).toEqual(expect.arrayContaining(['Coleta salva', 'Salvo no aparelho.']))

    // Avança o relógio além dos 3500ms de duração + 180ms da animação de saída
    ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(3500 + 500)
    })
    expect(textos()).not.toContain('Coleta salva')
  })

  it('um toast novo substitui o anterior', () => {
    const { feedback, textos } = renderizar()

    ReactTestRenderer.act(() => {
      feedback.toast({ titulo: 'Primeiro' })
      feedback.toast({ tipo: 'erro', titulo: 'Segundo' })
    })

    expect(textos()).toContain('Segundo')
    expect(textos()).not.toContain('Primeiro')
  })

  it('o diálogo chama a ação escolhida e fecha', () => {
    const { feedback, renderer, textos } = renderizar()
    // `jest.fn()` cria uma função espiã para verificarmos se e quantas vezes ela foi chamada
    const sair = jest.fn()

    ReactTestRenderer.act(() => {
      feedback.dialogo({
        titulo: 'Sair do app',
        acoes: [{ texto: 'Sair', estilo: 'destrutivo', aoPressionar: sair }, { texto: 'Cancelar', estilo: 'cancelar' }],
      })
    })
    expect(renderer.root.findByType(Modal).props.visible).toBe(true)

    // Procura o botão cujo texto interno é "Sair" e simula um toque nele
    const botaoSair = renderer.root.findAllByType(TouchableOpacity)
      .find(botao => botao.findAllByType(Text).some(texto => texto.props.children === 'Sair'))!
    ReactTestRenderer.act(() => botaoSair.props.onPress())
    terminarDeFechar(renderer)

    expect(sair).toHaveBeenCalledTimes(1)
    expect(renderer.root.findByType(Modal).props.visible).toBe(false)
    expect(textos()).not.toContain('Sair do app')
  })

  it('o voltar do Android vale como Cancelar, e não fecha um diálogo sem essa opção', () => {
    const { feedback, renderer } = renderizar()
    const cancelar = jest.fn()

    // Caso 1: diálogo COM opção `'cancelar'` -> `onRequestClose` (voltar do Android) executa a ação e fecha
    ReactTestRenderer.act(() => {
      feedback.dialogo({ titulo: 'Com cancelar', acoes: [{ texto: 'Cancelar', estilo: 'cancelar', aoPressionar: cancelar }] })
    })
    ReactTestRenderer.act(() => renderer.root.findByType(Modal).props.onRequestClose())
    terminarDeFechar(renderer)
    expect(cancelar).toHaveBeenCalledTimes(1)
    expect(renderer.root.findByType(Modal).props.visible).toBe(false)

    // Caso 2: diálogo SEM opção `'cancelar'` -> `onRequestClose` é ignorado e o modal continua visível
    ReactTestRenderer.act(() => {
      feedback.dialogo({ titulo: 'Sem cancelar', acoes: [{ texto: 'OK' }] })
    })
    ReactTestRenderer.act(() => renderer.root.findByType(Modal).props.onRequestClose())
    expect(renderer.root.findByType(Modal).props.visible).toBe(true)
  })
})
