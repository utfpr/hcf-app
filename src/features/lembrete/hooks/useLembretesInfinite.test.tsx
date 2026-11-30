import React from 'react'
import ReactTestRenderer from 'react-test-renderer'
import { SWRConfig } from 'swr'

import type { FiltrosLembrete, Lembrete } from '../types'
import { useLembretesInfinite } from './useLembretesInfinite'

/**
 * Testes de integração do hook `useLembretesInfinite`.
 *
 * Como o ambiente é simulado:
 * - Usa `react-test-renderer` com um componente wrapper `<Teste>` para executar o
 *   hook em um ciclo de vida React real.
 * - Envolve com `<SWRConfig>` usando um `Map` isolado por renderização para que
 *   o cache de um teste não interfira no outro.
 * - Mocka `@/features/offline/OfflineContext` com `mockStore` contendo 25
 *   lembretes sintéticos e nenhuma pendência.
 */

// Fixture com 25 lembretes sequenciais, um por dia a partir de 01/11/2026
const mockLembretes: Lembrete[] = Array.from({ length: 25 }, (_, i) => ({
  id: i + 1,
  data_coleta: `2026-11-${String(i + 1).padStart(2, '0')}`,
  local_coleta: `Local ${i + 1}`,
  created_at: '2026-10-01T00:00:00.000Z',
  updated_at: '2026-10-01T00:00:00.000Z',
  created_by: 14,
  updated_by: 14,
} as Lembrete))

// Store offline simulado retornando os 25 lembretes e lista de pendências vazia
const mockStore = {
  usuarioId: 14,
  lerLembretes: jest.fn(async () => mockLembretes),
  pendencias: jest.fn(async () => ({ proximo_seq: 1, eventos: [], midias: [], lembretes: [] })),
}

// Substitui o contexto offline real pelo mockStore durante toda a suíte
jest.mock('@/features/offline/OfflineContext', () => ({
  useOffline: () => ({ store: mockStore, baixar: jest.fn(async () => ({ success: true })) }),
}))

type Estado = ReturnType<typeof useLembretesInfinite>

/**
 * Monta o hook dentro de um provedor SWR isolado e devolve uma referência
 * mutável para o retorno atual (`estado.atual`) + helper para trocar filtros.
 */
function renderizar(filtros: FiltrosLembrete) {
  const estado: { atual?: Estado } = {}
  function Teste({ f }: { f: FiltrosLembrete }) {
    estado.atual = useLembretesInfinite(f)
    return null
  }
  const arvore = (f: FiltrosLembrete) => (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <Teste f={f} />
    </SWRConfig>
  )

  let renderer!: ReactTestRenderer.ReactTestRenderer
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(arvore(filtros))
  })
  return {
    estado,
    trocarFiltros: (novos: FiltrosLembrete) => ReactTestRenderer.act(() => renderer.update(arvore(novos))),
  }
}

/** Aguarda a resolução da Promise assíncrona do fetcher dentro de `act`. */
async function esperarCarregar() {
  await ReactTestRenderer.act(async () => {})
}

describe('useLembretesInfinite', () => {
  // Cenário 1: paginação incremental local (10 -> 20 -> 25) até esgotar `hasMore`
  it('mostra de 10 em 10 até acabar', async () => {
    const { estado } = renderizar({ order: 'data_coleta:asc' })
    await esperarCarregar()

    expect(estado.atual!.itens).toHaveLength(10)
    expect(estado.atual!.total).toBe(25)
    expect(estado.atual!.hasMore).toBe(true)

    ReactTestRenderer.act(() => estado.atual!.loadMore())
    expect(estado.atual!.itens).toHaveLength(20)

    ReactTestRenderer.act(() => estado.atual!.loadMore())
    expect(estado.atual!.itens).toHaveLength(25)
    expect(estado.atual!.hasMore).toBe(false)
  })

  // Cenário 2: após carregar mais itens, alterar filtros deve resetar o corte para os 10 primeiros do novo filtro
  it('aplica filtro e ordem, e volta para o começo quando o filtro muda', async () => {
    const { estado, trocarFiltros } = renderizar({ order: 'data_coleta:asc' })
    await esperarCarregar()
    ReactTestRenderer.act(() => estado.atual!.loadMore())
    expect(estado.atual!.itens).toHaveLength(20)

    trocarFiltros({ order: 'data_coleta:desc', data_coleta_ate: '2026-11-12' })

    expect(estado.atual!.total).toBe(12)
    expect(estado.atual!.itens.map(l => l.id)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3])
  })
})
