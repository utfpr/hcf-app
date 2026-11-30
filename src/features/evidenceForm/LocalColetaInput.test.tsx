import React, { useState } from 'react'
import { Text, TextInput, TouchableOpacity } from 'react-native'
import ReactTestRenderer from 'react-test-renderer'

import { type CidadeEstado, EMPTY_FICHA, type FichaValues, type OpcaoLocalColeta } from '@/features/evento/fichaCampos'

import { LocalColetaInput } from './LocalColetaInput'

/**
 * Testes unitários do componente `<LocalColetaInput>`.
 *
 * O que está sendo testado:
 * - Filtro de sugestões da expedição durante a digitação e preenchimento automático de
 *   `referencia_local`, `municipio` e `estado` ao tocar em um item.
 * - Mensagens informativas quando não há correspondência ou quando a expedição não possui locais.
 * - Exibição de todos os locais ao focar o campo vazio.
 * - Regra de visibilidade dos campos "Município" e "Estado" (visíveis para local livre,
 *   ocultos para local escolhido na lista), inclusive ao restaurar rascunho.
 * - Pré-preenchimento automático com `cidadeUnica` quando aplicável.
 *
 * Como o ambiente é simulado:
 * - Usa `react-test-renderer` com uma lista fixa de `LOCAIS` (fixture) e um componente wrapper
 *   (`Formulario`) com `useState` para simular o controle do formulário pai.
 */

/** Fixture com dois locais cadastrados em municípios diferentes para simular rotas da expedição. */
const LOCAIS: OpcaoLocalColeta[] = [
  { id: 7, descricao: 'Trilha da cachoeira', municipio: 'Campo Mourão', estado: 'Paraná' },
  { id: 9, descricao: 'Margem do rio', municipio: 'Peabiru', estado: 'Paraná' },
]

/**
 * Renderiza `<LocalColetaInput>` dentro de um formulário controlado em memória e retorna
 * o renderer junto com um getter `ficha()` para inspecionar o estado atualizado.
 */
function render(
  locais: OpcaoLocalColeta[],
  { inicial = EMPTY_FICHA, cidadeUnica = null }: { inicial?: FichaValues; cidadeUnica?: CidadeEstado | null } = {},
) {
  let ficha: FichaValues = inicial

  function Formulario() {
    const [valor, setValor] = useState<FichaValues>(inicial)
    ficha = valor
    return <LocalColetaInput ficha={valor} locais={locais} onChange={setValor} cidadeUnica={cidadeUnica} />
  }

  let renderer!: ReactTestRenderer.ReactTestRenderer
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<Formulario />)
  })
  return { renderer, ficha: () => ficha }
}

/** Simula digitação no primeiro `<TextInput>` (campo principal do local da coleta). */
function digitar(renderer: ReactTestRenderer.ReactTestRenderer, texto: string) {
  ReactTestRenderer.act(() => {
    renderer.root.findAllByType(TextInput)[0].props.onChangeText(texto)
  })
}

/** Coleta todos os textos renderizados na árvore para verificar sugestões, rótulos e avisos. */
function textos(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAllByType(Text).map(node => [node.props.children].flat().join(''))
}

// Suite cobrindo autocomplete, entrada livre, visibilidade de cidade/estado e restauração de rascunho
describe('LocalColetaInput', () => {
  // Digitar filtra as opções e tocar em uma fecha a lista e preenche cidade/estado
  it('sugere os locais da expedição enquanto digita e preenche local, cidade e estado ao tocar', () => {
    const { renderer, ficha } = render(LOCAIS)

    digitar(renderer, 'rio')

    expect(textos(renderer)).toContain('Margem do rio')
    expect(textos(renderer)).not.toContain('Trilha da cachoeira')

    ReactTestRenderer.act(() => {
      renderer.root.findAllByType(TouchableOpacity)[0].props.onPress()
    })

    expect(ficha()).toMatchObject({ referencia_local: 'Margem do rio', municipio: 'Peabiru', estado: 'Paraná' })
    expect(textos(renderer)).not.toContain('Peabiru – Paraná')
  })

  // Texto que não bate com nenhuma sugestão mostra aviso, mas preserva o valor digitado
  it('avisa quando o local não está na expedição, mantendo o texto digitado', () => {
    const { renderer, ficha } = render(LOCAIS)

    digitar(renderer, 'Beira da estrada, km 12')

    expect(textos(renderer)).toContain('Nenhum local da expedição encontrado. O local digitado será salvo assim mesmo.')
    expect(ficha().referencia_local).toBe('Beira da estrada, km 12')
  })

  // Quando a expedição não possui rotas/locais cadastrados, avisa e aceita entrada livre
  it('numa expedição sem locais cadastrados avisa e salva o texto digitado', () => {
    const { renderer, ficha } = render([])

    digitar(renderer, 'Trilha nova')

    expect(textos(renderer)).toContain('Esta expedição não tem locais cadastrados. O local digitado será salvo assim mesmo.')
    expect(ficha().referencia_local).toBe('Trilha nova')
  })

  // Focar o campo vazio com locais disponíveis abre todas as sugestões de imediato
  it('ao tocar no campo vazio mostra todos os locais da expedição', () => {
    const { renderer } = render(LOCAIS)

    ReactTestRenderer.act(() => {
      renderer.root.findAllByType(TextInput)[0].props.onFocus()
    })

    expect(textos(renderer)).toEqual(expect.arrayContaining(['Trilha da cachoeira', 'Margem do rio']))
  })

  // Local fora da lista exige informar Município e Estado manualmente (3 inputs no total)
  it('local digitado mostra Município e Estado', () => {
    const { renderer } = render(LOCAIS)

    digitar(renderer, 'Beira da estrada, km 12')

    expect(renderer.root.findAllByType(TextInput)).toHaveLength(3)
    expect(textos(renderer)).toEqual(expect.arrayContaining(['Município', 'Estado']))
  })

  // Local selecionado da lista já traz cidade/estado embutidos, mantendo apenas 1 input visível
  it('local escolhido na lista não mostra Município e Estado', () => {
    const { renderer } = render(LOCAIS)

    digitar(renderer, 'rio')
    ReactTestRenderer.act(() => {
      renderer.root.findAllByType(TouchableOpacity)[0].props.onPress()
    })

    expect(renderer.root.findAllByType(TextInput)).toHaveLength(1)
  })

  // Quando todas as rotas compartilham uma cidade, ela é sugerida automaticamente ao digitar local livre
  it('pré-preenche com a cidade única', () => {
    const { renderer, ficha } = render(LOCAIS, { cidadeUnica: { municipio: 'Campo Mourão', estado: 'Paraná' } })

    digitar(renderer, 'Beira da estrada, km 12')

    expect(ficha()).toMatchObject({ municipio: 'Campo Mourão', estado: 'Paraná' })
  })

  // Ao reabrir um rascunho cujo local pertence à lista da expedição, mantém os campos extras ocultos
  it('rascunho com local da lista abre sem os campos', () => {
    const { renderer } = render(LOCAIS, {
      inicial: { ...EMPTY_FICHA, referencia_local: 'Trilha da cachoeira', municipio: 'Campo Mourão', estado: 'Paraná' },
    })

    expect(renderer.root.findAllByType(TextInput)).toHaveLength(1)
  })

  // Ao reabrir um rascunho com local livre, exibe Município e Estado já preenchidos com os valores salvos
  it('rascunho com local digitado abre com os campos preenchidos', () => {
    const { renderer } = render(LOCAIS, {
      inicial: { ...EMPTY_FICHA, referencia_local: 'Beira da estrada', municipio: 'Peabiru', estado: 'PR' },
    })

    const [, municipio, estado] = renderer.root.findAllByType(TextInput)
    expect(municipio.props.value).toBe('Peabiru')
    expect(estado.props.value).toBe('PR')
  })
})
