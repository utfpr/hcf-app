import { useState } from 'react'
import { Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker'
import { Calendar } from 'lucide-react-native'

import { dataBrParaIso, maskDataBr } from '@/features/lembrete/utils'
import { colors } from '@/theme/colors'

/** Propriedades aceitas pelo componente `CampoData`. */
interface CampoDataProps {
  /** Data no formato brasileiro `DD/MM/AAAA`, do jeito que aparece no campo. */
  value: string
  /** Função chamada com a nova string `DD/MM/AAAA` ao digitar ou escolher no calendário. */
  onChange: (valor: string) => void
  /** Data mínima permitida no seletor de calendário (opcional). */
  minimumDate?: Date
}

/**
 * Converte um objeto `Date` do JavaScript para texto no formato `DD/MM/AAAA`.
 * Obs.: em JavaScript, `getMonth()` começa em 0 (0 = janeiro), por isso somamos 1.
 */
function paraDataBr(data: Date): string {
  const dia = String(data.getDate()).padStart(2, '0')
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  return `${dia}/${mes}/${data.getFullYear()}`
}

/**
 * Converte um texto `DD/MM/AAAA` em um objeto `Date` local para o calendário.
 * Retorna `null` se a data ainda estiver incompleta ou for inválida (ex.: 30/02).
 */
function deDataBr(valor: string): Date | null {
  const iso = dataBrParaIso(valor)
  if (!iso) return null
  const [ano, mes, dia] = iso.split('-').map(Number)
  // `mes - 1` porque o construtor `new Date(ano, mesIndex, dia)` também usa mês começando em 0
  return new Date(ano, mes - 1, dia)
}

/**
 * Campo de data `DD/MM/AAAA`: permite digitar manualmente (com máscara automática)
 * ou abrir o calendário nativo do sistema para escolher a data.
 */
export function CampoData({ value, onChange, minimumDate }: CampoDataProps) {
  // Controla a exibição do modal de calendário (usado apenas no iOS)
  const [calendarioAberto, setCalendarioAberto] = useState(false)
  // iOS: guarda a data selecionada temporariamente no modal; só é aplicada ao tocar em "OK"
  const [selecionada, setSelecionada] = useState(new Date())

  /** Abre o seletor de data respeitando as diferenças entre Android e iOS. */
  function abrirCalendario() {
    // Se já houver uma data válida digitada, abre nela; senão usa a data mínima ou hoje
    const inicial = deDataBr(value) ?? minimumDate ?? new Date()

    if (Platform.OS === 'android') {
      // No Android, o calendário nativo abre direto via chamada imperativa (não precisa de <Modal>)
      DateTimePickerAndroid.open({
        value: inicial,
        mode: 'date',
        minimumDate,
        onChange: (event: DateTimePickerEvent, data?: Date) => {
          // `event.type === 'set'` indica que o usuário confirmou (e não cancelou)
          if (event.type === 'set' && data) onChange(paraDataBr(data))
        },
      })
      return
    }

    // No iOS, salvamos a data inicial no estado e abrimos nosso <Modal> customizado
    setSelecionada(inicial)
    setCalendarioAberto(true)
  }

  /** Confirma a data escolhida no modal do iOS e fecha o calendário. */
  function confirmar() {
    onChange(paraDataBr(selecionada))
    setCalendarioAberto(false)
  }

  return (
    // Fragment (`<>...</>`) agrupa o campo e o Modal do iOS sem criar uma View extra na tela
    <>
      <View style={styles.container}>
        <TextInput
          style={styles.input}
          value={value}
          // `maskDataBr` insere as barras automaticamente enquanto o usuário digita os números
          onChangeText={texto => onChange(maskDataBr(texto))}
          placeholder="DD/MM/AAAA"
          placeholderTextColor={colors.placeholder}
          keyboardType="number-pad"
          maxLength={10} // Limita a 10 caracteres: 8 dígitos + 2 barras (DD/MM/AAAA)
        />
        <TouchableOpacity onPress={abrirCalendario} hitSlop={10} accessibilityLabel="Escolher data no calendário">
          <Calendar size={18} color={colors.accent} />
        </TouchableOpacity>
      </View>

      {/* Apenas no iOS renderizamos o Modal com calendário inline e botões Cancelar/OK */}
      {Platform.OS === 'ios' ? (
        <Modal visible={calendarioAberto} transparent animationType="fade" onRequestClose={() => setCalendarioAberto(false)}>
          <View style={styles.fundo}>
            <View style={styles.modal}>
              <DateTimePicker
                value={selecionada}
                mode="date"
                display="inline"
                minimumDate={minimumDate}
                locale="pt-BR"
                accentColor={colors.accent}
                onChange={(_event, data) => data && setSelecionada(data)}
              />
              <View style={styles.acoes}>
                <TouchableOpacity onPress={() => setCalendarioAberto(false)} style={styles.botao}>
                  <Text style={styles.botaoCancelar}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={confirmar} style={styles.botao}>
                  <Text style={styles.botaoOk}>OK</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: colors.inputBackground,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.inputText,
  },
  fundo: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  modal: {
    borderRadius: 12,
    padding: 12,
    backgroundColor: colors.inputBackground,
  },
  acoes: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  botao: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  botaoCancelar: {
    color: colors.placeholder,
    fontSize: 14,
    fontWeight: '600',
  },
  botaoOk: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '600',
  },
})
