import { TipoUsuario, type Usuario } from '@/types/usuario'

import type { ParticipanteExpedicao } from './types'

/**
 * Regras de permissão no aplicativo para ações dentro de uma expedição.
 *
 * Como funciona na prática:
 * - A API bloqueia (com erro HTTP 403) tentativas de um `Expedicionario` registrar
 *   eventos em expedições em que ele não faz parte da equipe.
 * - Este módulo antecipa essa regra na interface (ex.: na `ExpeditionDetailScreen`
 *   e no `RegistroCard`) para desabilitar botões e exibir um aviso claro ao usuário.
 */

/** Mensagem padrão exibida na UI quando um expedicionário não participa da equipe. */
export const AVISO_SOMENTE_PARTICIPANTES = 'Somente participantes podem registrar eventos'

/**
 * Verifica se o usuário autenticado pode criar registros (coleta, diário, lembrete
 * ou evidência) em determinada expedição.
 *
 * Expedicionário só registra nas expedições de que participa; a API recusa o resto
 * com 403. Os demais perfis (ou quando ainda não há usuário carregado) não são bloqueados.
 *
 * @param user Dados mínimos do usuário logado (`id` e `tipo_usuario_id`)
 * @param expedicao Objeto contendo a lista de `participantes` da expedição
 * @returns `true` se o usuário tiver permissão para registrar; `false` caso contrário
 */
export function podeRegistrarNaExpedicao(
  user: Pick<Usuario, 'id' | 'tipo_usuario_id'> | null | undefined,
  expedicao: { participantes: ParticipanteExpedicao[] },
): boolean {
  // A API manda ids bigint como string ("15"); compara sempre como número.
  // Se não há usuário ou o perfil não é Expedicionario, mantém a permissão liberada.
  if (!user || Number(user.tipo_usuario_id) !== TipoUsuario.Expedicionario) return true
  // Normaliza o ID do usuário para número antes de buscar na lista da equipe
  const usuarioId = Number(user.id)
  return expedicao.participantes.some(participante => Number(participante.id) === usuarioId)
}
