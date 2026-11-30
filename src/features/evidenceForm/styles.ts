import { StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';

/**
 * Folha de estilos compartilhada pelos formulários de campo (`evidenceForm` e `reminderForm`).
 *
 * Organiza a estrutura visual em blocos:
 * - Estrutura da tela e cabeçalho (`container`, `header`, `headerTitle`).
 * - Barra de metadados no topo (`metaRow`, `metaChip`, `metaText`).
 * - Área rolável e cards de seção (`content`, `cards`, `formCard`, `cardHeader`, `cardTitulo`, `cardDica`).
 * - Chips de seleção múltipla/única (`chips`, `chip`, `chipSelecionado`, `chipTexto`, `chipTextoSelecionado`).
 * - Rótulos, inputs, seletores, listas suspensas e áreas de texto (`label`, `input`, `selectInput`, `optionsList`, `textArea`).
 * - Dicas contextuais e mensagens de erro (`localOptionCidade`, `fieldHint`, `mediaError`).
 */

/** Estilos visuais padronizados para cards, campos, chips e listas dos formulários de evidência e lembrete. */
export const styles = StyleSheet.create({
  // --- Estrutura geral e cabeçalho da tela ---
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
  },

  // --- Linha de chips informativos (GPS e data/hora ou contexto do lembrete) ---
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 12,
  },

  // --- Área rolável e cards de seções (`CardFicha`) ---
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 20,
    flexGrow: 1,
  },
  // Espaço entre os cards do formulário
  cards: {
    gap: 12,
  },
  formCard: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    borderRadius: 14,
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  cardTitulo: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  cardDica: {
    color: colors.textSecondary,
    fontSize: 12,
  },

  // --- Chips de escolha única ou múltipla (`OpcoesChips`) ---
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    // Fundo escuro: o texto claro da opção precisa se destacar (no fundo claro dos
    // inputs ele sumia)
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  chipSelecionado: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipTexto: {
    color: colors.textPrimary,
    fontSize: 14,
  },
  chipTextoSelecionado: {
    color: colors.onAccent,
    fontWeight: '600',
  },

  // --- Rótulos e campos de texto ---
  label: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: 8,
    marginTop: 16,
  },
  // Rótulo do primeiro campo de um card (sem margem superior extra)
  labelFirst: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.inputBackground,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 48,
    fontSize: 14,
    color: colors.inputText,
  },

  // --- Seletor dropdown e lista de sugestões (locais da expedição) ---
  selectInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectPlaceholder: {
    color: colors.placeholder,
    fontSize: 14,
  },
  selectValue: {
    color: colors.inputText,
    fontSize: 14,
  },
  optionsList: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    marginTop: 6,
    overflow: 'hidden',
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderAlt,
  },
  optionText: {
    color: colors.textPrimary,
    fontSize: 14,
  },
  emptyOption: {
    color: colors.textSecondary,
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },

  // --- Campos multilinha (observações, diário e descrição) ---
  textArea: {
    backgroundColor: colors.inputBackground,
    borderRadius: 10,
    padding: 12,
    minHeight: 110,
    fontSize: 14,
    color: colors.inputText,
    textAlignVertical: 'top',
  },
  // Altura ampliada quando a tela está no modo Diário
  diaryTextArea: {
    minHeight: 230,
  },

  // --- Textos auxiliares e mensagens de feedback em linha ---
  localOptionCidade: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  fieldHint: {
    color: colors.bell,
    fontSize: 12,
    marginTop: 6,
  },
  mediaError: {
    color: colors.danger,
    fontSize: 12,
    marginBottom: 12,
  },
});
