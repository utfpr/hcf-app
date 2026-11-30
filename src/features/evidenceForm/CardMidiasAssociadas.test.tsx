import React from 'react'
import { Text } from 'react-native'
import ReactTestRenderer from 'react-test-renderer'

import type { EvidenciaPendente, MultimidiaState } from '@/features/evento/hooks/useMultimidia'

import { CardMidiasAssociadas } from './CardMidiasAssociadas'

/**
 * Testes unitários do componente `<CardMidiasAssociadas>`.
 *
 * O que está sendo testado:
 * - Ocultação automática do card quando não há mídias pendentes.
 * - Exibição da contagem e da lista de anexos no título padrão ("Mídias associadas (N)").
 * - Adaptação do título para "Fotos associadas (N)" quando `apenasFotos` é `true` (caso do lembrete).
 *
 * Como o ambiente é simulado:
 * - Usa `react-test-renderer` com fixtures mínimas de `EvidenciaPendente` e um mock de
 *   `MultimidiaState` com funções `jest.fn()`.
 */

/** Cria uma evidência pendente fictícia do tipo imagem para os cenários de teste. */
function foto(n: number): EvidenciaPendente {
  return {
    id: `foto-${n}`,
    tipo: 'imagem',
    detalhe: '1 MB',
    payload: {
      nome: `foto-${n}.jpg`,
      data_captura: '2026-11-17T10:00:00.000Z',
      arquivo: { uri: `file:///foto-${n}.jpg`, name: `foto-${n}.jpg`, type: 'image/jpeg' },
    },
  }
}

/** Monta um objeto `MultimidiaState` simulado contendo apenas os campos necessários para renderizar a lista. */
function estado(pendentes: EvidenciaPendente[]): MultimidiaState {
  return {
    pendentes,
    isRecording: false,
    playingId: null,
    alternarReproducao: jest.fn(),
    remover: jest.fn(),
  } as unknown as MultimidiaState
}

/** Renderiza `<CardMidiasAssociadas>` dentro de `ReactTestRenderer.act` com a lista de mídias informada. */
function render(pendentes: EvidenciaPendente[], apenasFotos = false) {
  let renderer!: ReactTestRenderer.ReactTestRenderer
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<CardMidiasAssociadas multimidia={estado(pendentes)} apenasFotos={apenasFotos} />)
  })
  return renderer
}

/** Extrai e concatena o texto de todos os nós `<Text>` renderizados para facilitar asserções. */
const textos = (renderer: ReactTestRenderer.ReactTestRenderer) =>
  renderer.root.findAllByType(Text).map(node => [node.props.children].flat().join(''))

// Suite principal validando visibilidade, contagem e rótulo do card de mídias
describe('CardMidiasAssociadas', () => {
  // Quando não há anexos, o card não deve ocupar espaço no formulário
  it('sem mídia, não aparece', () => {
    expect(render([]).toJSON()).toBeNull()
  })

  // No formulário de coleta/diário, o título inclui o total e cada mídia aparece listada
  it('mostra a quantidade no título e lista as mídias', () => {
    const lista = textos(render([foto(1), foto(2)]))

    expect(lista).toContain('Mídias associadas (2)')
    expect(lista).toContain('foto-1.jpg')
    expect(lista).toContain('foto-2.jpg')
  })

  // No formulário de lembrete (apenas fotos), o título usa "Fotos associadas"
  it('no lembrete (só fotos) o título diz "Fotos associadas"', () => {
    expect(textos(render([foto(1)], true))).toContain('Fotos associadas (1)')
  })
})
