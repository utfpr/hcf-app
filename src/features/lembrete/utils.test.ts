import { dataBrParaIso, hojeIso, maskDataBr } from './utils'

/**
 * Testes unitários das funções puras de data em `utils.ts`.
 *
 * Como não dependem de React Native, rede ou armazenamento local, nenhum mock
 * externo é necessário — apenas entradas variadas e datas fixas para garantir
 * formatação, máscara e rejeição de datas inválidas.
 */

// Valida a inserção progressiva de barras e a remoção de caracteres não numéricos
describe('maskDataBr', () => {
  it.each([
    ['2', '2'],
    ['201', '20/1'],
    ['20112026', '20/11/2026'],
    ['20/11/2026', '20/11/2026'],
    ['20a11b2026999', '20/11/2026'],
  ])('%s -> %s', (input, expected) => {
    expect(maskDataBr(input)).toBe(expected)
  })
})

// Garante conversão correta para ISO e retorno null em datas inexistentes ou incompletas
describe('dataBrParaIso', () => {
  it('converts DD/MM/AAAA to YYYY-MM-DD', () => {
    expect(dataBrParaIso('20/11/2026')).toBe('2026-11-20')
  })

  // Testa dia inexistente no mês (30/02), mês 13, ano com 2 dígitos e string vazia
  it.each(['30/02/2026', '20/13/2026', '20/11/26', ''])('rejects %s', input => {
    expect(dataBrParaIso(input)).toBeNull()
  })
})

// Verifica o preenchimento com zero à esquerda para mês e dia em horário próximo da meia-noite
describe('hojeIso', () => {
  it('formats the local date with zero padding', () => {
    expect(hojeIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
