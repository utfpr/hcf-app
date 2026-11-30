import React from 'react'

import { ListaAnexos } from '@/features/evento/components/Multimidia'
import type { MultimidiaState } from '@/features/evento/hooks/useMultimidia'

import { CardFicha } from './CardFicha'

/**
 * Card de revisão das mídias anexadas antes de salvar um registro de campo ou lembrete.
 *
 * Como funciona na prática:
 * - Lê os anexos pendentes do estado compartilhado `MultimidiaState` (gerenciado por `useMultimidia`).
 * - Se não houver nenhuma mídia anexada, retorna `null` para manter o formulário limpo.
 * - Quando há anexos, envolve `<ListaAnexos>` dentro de `<CardFicha>` com a contagem no título.
 */

/** Propriedades aceitas pelo componente `<CardMidiasAssociadas>`. */
interface CardMidiasAssociadasProps {
  /** Estado e ações de multimídia (pendentes, gravação, reprodução e remoção). */
  multimidia: MultimidiaState
  /** No lembrete só há fotos, então quando `true` o título muda para "Fotos associadas". */
  apenasFotos?: boolean
  /** Bloqueia ações nos anexos (ex.: remoção) enquanto o formulário está salvando. */
  disabled?: boolean
}

/**
 * Último card do formulário: exibe as mídias que sobem na sincronização, para revisar
 * antes de salvar. Fica no fim da rolagem para não cobrir os campos; sem mídia, some.
 */
export function CardMidiasAssociadas({ multimidia, apenasFotos = false, disabled = false }: CardMidiasAssociadasProps) {
  // Conta quantos anexos estão pendentes para exibir no título ou ocultar o card inteiro
  const quantidade = multimidia.pendentes.length
  if (quantidade === 0) return null

  return (
    <CardFicha titulo={`${apenasFotos ? 'Fotos associadas' : 'Mídias associadas'} (${quantidade})`}>
      {/* Lista interativa que permite visualizar, reproduzir áudio/vídeo e remover anexos */}
      <ListaAnexos state={multimidia} disabled={disabled} />
    </CardFicha>
  )
}
