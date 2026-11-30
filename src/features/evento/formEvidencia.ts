import type { ArquivoLocal, CriarEvidenciaPayload } from './types'

/**
 * Montagem do `FormData` multipart e normalização de MIME types para upload de evidências.
 *
 * Papel no app:
 * - Chamado por `EventoService.enviarEvidencia` antes de enviar o arquivo via `POST`.
 * - Corrige divergências comuns entre Android, iOS e seletores de arquivo (como
 *   `image/jpg` ou `application/octet-stream`) para garantir que o backend aceite o arquivo.
 */

/** Mapeamento de MIME types alternativos/legados para os padrões aceitos pela API. */
const MIME_ALIAS: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'audio/x-wav': 'audio/wav',
  'audio/x-m4a': 'audio/mp4',
}

/** Fallback de MIME type por extensão do arquivo quando o seletor envia `application/octet-stream` ou vazio. */
const EXTENSAO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mov: 'video/quicktime',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
}

/**
 * Determina o MIME type normalizado de um `ArquivoLocal`.
 *
 * Regras aplicadas em ordem:
 * 1. Se o `type` informado estiver em `MIME_ALIAS`, converte para o padrão aceito.
 * 2. Se houver um `type` válido diferente de `application/octet-stream`, mantém como está
 *    (importante para não confundir áudio `.mp4` com vídeo `.mp4`).
 * 3. Caso contrário, tenta inferir pela extensão do nome do arquivo em `EXTENSAO_MIME`.
 */
export function mimeDoArquivo(arquivo: ArquivoLocal): string {
  const type = arquivo.type.trim().toLowerCase()
  if (MIME_ALIAS[type]) return MIME_ALIAS[type]
  if (type && type !== 'application/octet-stream') return type

  // Extrai a extensão final do nome do arquivo (após o último ponto)
  const match = /\.([a-z0-9]+)$/i.exec(arquivo.name)
  const extensao = match ? match[1].toLowerCase() : ''
  return EXTENSAO_MIME[extensao] ?? type
}

/**
 * Constrói o objeto `FormData` esperado pelo endpoint `POST /v1/eventos/:id/evidencias`.
 * Inclui `nome`, `data_captura`, `client_uuid` (quando presente) e o descritor `{ uri, name, type }`
 * utilizado pelo `fetch`/XMLHttpRequest do React Native para streaming de arquivo local.
 */
export function montarFormEvidencia(payload: CriarEvidenciaPayload): FormData {
  const form = new FormData()
  form.append('nome', payload.nome)
  form.append('data_captura', payload.data_captura)
  if (payload.client_uuid) form.append('client_uuid', payload.client_uuid)
  // No React Native, o `FormData` aceita um objeto `{ uri, name, type }` no lugar de um `Blob` do navegador
  form.append('arquivo', {
    uri: payload.arquivo.uri,
    name: payload.arquivo.name,
    type: mimeDoArquivo(payload.arquivo),
  } as unknown as Blob)
  return form
}
