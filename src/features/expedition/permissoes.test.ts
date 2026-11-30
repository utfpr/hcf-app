import { TipoUsuario } from '@/types/usuario'

import { podeRegistrarNaExpedicao } from './permissoes'

/**
 * Testes unitários da regra `podeRegistrarNaExpedicao`.
 *
 * O que está sendo testado:
 * - Se usuários com perfil `Expedicionario` só conseguem registrar quando seu ID
 *   consta na lista de participantes da expedição.
 * - Se a comparação funciona mesmo quando a API devolve IDs numéricos como string (`bigint`).
 * - Se os demais perfis (`Curador`, `Operador`, `Identificador`) ou estado sem usuário
 *   continuam liberados como esperado.
 *
 * Como o ambiente é simulado:
 * - Não há mocks de rede ou banco; são usados objetos simples (fixtures) em memória.
 */

// Fixture de expedição com dois participantes cadastrados (IDs 7 e 9)
const expedicao = { participantes: [{ id: 7, nome: 'Ana' }, { id: 9, nome: 'Bruno' }] }

describe('podeRegistrarNaExpedicao', () => {
  // Cenário feliz: expedicionário está na equipe
  it('permite ao expedicionário participante', () => {
    expect(podeRegistrarNaExpedicao({ id: 7, tipo_usuario_id: TipoUsuario.Expedicionario }, expedicao)).toBe(true)
  })

  // Garante resiliência à serialização de bigint como string pela API
  it('compara ids que a API manda como string (bigint)', () => {
    const daApi = { participantes: [{ id: '15', nome: 'Exp' }] } as unknown as typeof expedicao
    const usuario = { id: 15, tipo_usuario_id: '4' } as unknown as Parameters<typeof podeRegistrarNaExpedicao>[0]
    expect(podeRegistrarNaExpedicao(usuario, daApi)).toBe(true)
    const usuarioString = { id: '15', tipo_usuario_id: 4 } as unknown as Parameters<typeof podeRegistrarNaExpedicao>[0]
    expect(podeRegistrarNaExpedicao(usuarioString, { participantes: [{ id: 15, nome: 'Exp' }] })).toBe(true)
  })

  // Expedicionário fora da lista de participantes deve ser bloqueado na UI
  it('bloqueia o expedicionário que não participa', () => {
    expect(podeRegistrarNaExpedicao({ id: 8, tipo_usuario_id: TipoUsuario.Expedicionario }, expedicao)).toBe(false)
  })

  // Expedição sem equipe cadastrada também impede registro por expedicionário
  it('bloqueia o expedicionário numa expedição sem equipe', () => {
    expect(podeRegistrarNaExpedicao({ id: 7, tipo_usuario_id: TipoUsuario.Expedicionario }, { participantes: [] })).toBe(false)
  })

  // Outros papéis de usuário não sofrem restrição por equipe nesta regra
  it.each([TipoUsuario.Curador, TipoUsuario.Operador, TipoUsuario.Identificador])(
    'não muda nada para o tipo %s, mesmo sem participar',
    tipo => {
      expect(podeRegistrarNaExpedicao({ id: 8, tipo_usuario_id: tipo }, expedicao)).toBe(true)
    },
  )

  // Enquanto o usuário ainda não foi carregado no contexto, evita bloqueio indevido
  it('sem usuário carregado, não bloqueia', () => {
    expect(podeRegistrarNaExpedicao(null, expedicao)).toBe(true)
  })
})
