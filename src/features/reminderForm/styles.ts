import { StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';

/**
 * Estilos complementares exclusivos da tela de criação de lembrete (`reminderForm.tsx`).
 *
 * Como funciona na prática:
 * - A estrutura principal (container, cabeçalho, cards, inputs e listas) é reutilizada de
 *   `../evidenceForm/styles.ts`.
 * - Este arquivo define apenas os elementos específicos do lembrete: rótulos com ícone ao lado,
 *   altura reduzida para os campos multilinha de local/descrição, botão de captura de GPS e
 *   texto explicativo da data de retorno.
 */

// Só o que o lembrete tem a mais; o resto vem de evidenceForm/styles.
/** Estilos específicos do formulário de lembrete de coleta. */
export const reminderStyles = StyleSheet.create({
  // --- Rótulos com ícone alinhado à esquerda ("Local da coleta *", "Data para voltar *") ---
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    marginBottom: 8,
  },
  labelInline: {
    color: colors.textSecondary,
    fontSize: 13,
  },

  // --- Campos de texto compactos (local livre e descrição) ---
  localInput: {
    minHeight: 72,
  },

  // --- Botão em pílula para registrar ou atualizar as coordenadas GPS do ponto ---
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderAlt,
  },
  secondaryButtonText: {
    color: colors.accent,
    fontSize: 12,
  },

  // --- Texto auxiliar abaixo do seletor de data ---
  hint: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 6,
  },
});
