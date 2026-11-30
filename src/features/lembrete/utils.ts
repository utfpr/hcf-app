/**
 * Utilitários de formatação, máscara e conversão de datas usados nos formulários
 * e fluxos de criação de lembretes.
 *
 * Como funciona na prática:
 * - `maskDataBr` formata a digitação do usuário no padrão brasileiro (`DD/MM/AAAA`).
 * - `dataBrParaIso` valida e converte `DD/MM/AAAA` para o formato `YYYY-MM-DD` da API.
 * - `hojeIso` gera a data atual do aparelho em `YYYY-MM-DD` para valores padrão/filtros.
 */

/**
 * Aplica máscara `DD/MM/AAAA` enquanto o usuário digita (mantém apenas dígitos
 * e insere as barras automaticamente, limitado a 8 dígitos).
 */
export function maskDataBr(value: string): string {
  // Remove tudo que não for número e limita a DDMMAAAA (8 dígitos)
  const digits = value.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

/**
 * Converte uma data no formato `DD/MM/AAAA` para `YYYY-MM-DD` esperado pela API.
 * Devolve `null` se a string estiver incompleta ou se a data não existir no
 * calendário (ex.: `30/02/2026`).
 */
export function dataBrParaIso(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  if (!match) return null

  const [, dia, mes, ano] = match
  const iso = `${ano}-${mes}-${dia}`
  // Cria em UTC para evitar deslocamentos de fuso e confirma que o JS não "ajustou"
  // uma data inválida (ex.: 30/02 virando 02/03, cujo toISOString não começa com `iso`)
  const date = new Date(`${iso}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(iso)) return null

  return iso
}

/**
 * Retorna a data de hoje no fuso horário local do aparelho, no formato `YYYY-MM-DD`.
 * Aceita um `Date` opcional para facilitar testes determinísticos.
 */
export function hojeIso(now: Date = new Date()): string {
  // `getMonth()` é base zero (0 = janeiro), por isso soma +1 antes do padding
  const mes = String(now.getMonth() + 1).padStart(2, '0')
  const dia = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${mes}-${dia}`
}
