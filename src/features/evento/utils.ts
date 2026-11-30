import { API_BASE_URL } from '@env'

import type { Evidencia } from './types'

/**
 * Utilitários para resolver URLs e classificar o tipo de mídia de uma `Evidencia`.
 *
 * Papel no app:
 * - Converte caminhos relativos vindos da API (ex.: `/uploads/foto.jpg`) em URLs
 *   absolutas apontando para a origem do servidor, preservando URIs locais (`file://`).
 * - Classifica o `mime_type` da evidência em categorias simples (`imagem`, `audio`,
 *   `video`, `outro`) para os componentes decidirem qual player ou miniatura renderizar.
 */

// A API serve os arquivos em /uploads na raiz do servidor, fora do prefixo da API (ex.: /api)
// Extrai apenas esquema + host + porta de `API_BASE_URL` (ex.: "https://exemplo.com")
const API_ORIGIN = API_BASE_URL.match(/^https?:\/\/[^/]+/)?.[0] ?? ''

/**
 * Garante que uma URL de arquivo seja utilizável pelos componentes de mídia.
 * Se já possuir esquema (`file://`, `https://`, `content://` etc.), retorna como está;
 * caso contrário, prefixa com `API_ORIGIN`.
 */
export function urlDoArquivo(url: string): string {
  // Arquivo que ainda está só no aparelho já vem com o caminho completo (file://)
  if (/^[a-z]+:\/\//i.test(url)) return url
  return `${API_ORIGIN}${url}`
}

/** Atalho que retorna a URL resolvida do arquivo de uma `Evidencia`. */
export function arquivoUrl(evidencia: Evidencia): string {
  return urlDoArquivo(evidencia.url)
}

/** Categorias simplificadas de mídia reconhecidas pela interface do aplicativo. */
export type TipoEvidencia = 'imagem' | 'audio' | 'video' | 'outro'

/**
 * Infere a categoria visual/funcional de uma evidência a partir do seu `mime_type`.
 */
export function tipoEvidencia(evidencia: Evidencia): TipoEvidencia {
  if (evidencia.mime_type.startsWith('image/')) return 'imagem'
  if (evidencia.mime_type.startsWith('audio/')) return 'audio'
  if (evidencia.mime_type.startsWith('video/')) return 'video'
  return 'outro'
}
