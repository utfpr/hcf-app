/**
 * Utilitários de apresentação e status de expedições usados na tela de detalhes.
 *
 * Como funciona na prática:
 * - Converte datas ISO vindas da API para o formato brasileiro `dd/mm/aaaa` sem
 *   sofrer deslocamento de fuso horário.
 * - Calcula em qual fase a expedição se encontra (`Planejada`, `Em andamento` ou
 *   `Finalizada`) para controlar exibição e bloqueio de novos registros na UI.
 */

/** Estados possíveis do ciclo de vida temporal de uma expedição. */
export type ExpeditionStatus = 'Em andamento' | 'Planejada' | 'Finalizada'

/**
 * Formata uma data ISO da API (ex.: "2026-02-15") como dd/mm/aaaa.
 * O JS interpreta essas datas como UTC; formatar em UTC evita mostrar um dia
 * antes no fuso do Brasil.
 *
 * @param isoDate String de data no padrão ISO
 * @returns Data formatada em `dd/mm/aaaa`
 */
export function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

/**
 * Calcula o status da expedição comparando hoje com o período dela:
 * antes do início = 'Planejada'; depois do fim = 'Finalizada';
 * entre as datas (incluindo o último dia inteiro) = 'Em andamento'.
 *
 * @param dataInicio Data de início da expedição (ISO)
 * @param dataFim Data de término da expedição (ISO)
 * @returns Status calculado (`'Planejada'`, `'Em andamento'` ou `'Finalizada'`)
 */
export function getStatus(dataInicio: string, dataFim: string): ExpeditionStatus {
  const hoje = new Date()
  const inicio = new Date(dataInicio)
  const fim = new Date(dataFim)

  // Considera o último dia inteiro como "em andamento"
  fim.setUTCHours(23, 59, 59, 999)

  // Compara a data/hora atual com as bordas do período
  if (hoje < inicio) return 'Planejada'
  if (hoje > fim) return 'Finalizada'
  return 'Em andamento'
}