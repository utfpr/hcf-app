import React, { useState } from 'react'
import { Text, TextInput, TouchableOpacity, View } from 'react-native'

import {
  buscarLocaisColeta,
  type CidadeEstado,
  digitarLocal,
  escolherLocalColeta,
  type FichaValues,
  type OpcaoLocalColeta,
  precisaCidadeEstado,
} from '@/features/evento/fichaCampos'
import { colors } from '@/theme/colors'

import { styles } from './styles'

/**
 * Campo inteligente de "Local da coleta" usado na ficha de coleta (`evidenceForm.tsx`).
 *
 * Como funciona na prática:
 * 1. Ao digitar ou focar no campo, exibe sugestões filtradas a partir dos locais cadastrados
 *    nas rotas da expedição (`buscarLocaisColeta`).
 * 2. Se o usuário tocar em uma sugestão, `escolherLocalColeta` preenche `referencia_local`,
 *    `municipio` e `estado` automaticamente.
 * 3. Se o usuário digitar um local livre (fora da lista da expedição), `precisaCidadeEstado`
 *    passa a ser verdadeiro e os campos "Município" e "Estado" aparecem logo abaixo (podendo vir
 *    pré-preenchidos caso a expedição passe por uma `cidadeUnica`).
 */

/** Propriedades aceitas pelo componente `<LocalColetaInput>`. */
interface LocalColetaInputProps {
  /** Valores atuais da ficha de coleta (usado para ler/atualizar local, município e estado). */
  ficha: FichaValues
  /** Locais das rotas da expedição disponíveis para sugestão. */
  locais: OpcaoLocalColeta[]
  /** Atualiza o objeto completo `FichaValues` no formulário pai. */
  onChange: (ficha: FichaValues) => void
  /** Cidade da rota quando a expedição passa por uma só: sugerida para local digitado. */
  cidadeUnica?: CidadeEstado | null
}

/**
 * Local da coleta com sugestões dos locais da expedição, como o campo de família.
 * O valor é sempre o texto do campo: um local fora da expedição é salvo como foi
 * digitado. Escolher uma sugestão também preenche a cidade e o estado, por trás;
 * só um local digitado à mão mostra os campos Município e Estado.
 */
export function LocalColetaInput({ ficha, locais, onChange, cidadeUnica = null }: LocalColetaInputProps) {
  // Controla se a lista suspensa de sugestões deve permanecer aberta
  const [aberto, setAberto] = useState(false)
  // Filtra os locais da expedição conforme o texto atualmente digitado em `referencia_local`
  const sugestoes = buscarLocaisColeta(locais, ficha.referencia_local)

  /** Atualiza a ficha ao digitar um local manualmente e reabre as sugestões. */
  function handleChangeText(text: string) {
    // `digitarLocal` limpa/ajusta município e estado e reaproveita `cidadeUnica` quando aplicável
    onChange(digitarLocal(ficha, text, locais, cidadeUnica))
    setAberto(true)
  }

  /** Aplica o local escolhido na lista (preenchendo cidade e estado) e fecha o dropdown. */
  function handleSelect(local: OpcaoLocalColeta) {
    onChange(escolherLocalColeta(ficha, local))
    setAberto(false)
  }

  /** Decide o conteúdo da caixa de sugestões (aviso de lista vazia ou botões clicáveis). */
  function renderSugestoes() {
    if (!locais.length) {
      return (
        <Text style={styles.emptyOption}>
          Esta expedição não tem locais cadastrados. O local digitado será salvo assim mesmo.
        </Text>
      )
    }

    if (!sugestoes.length) {
      return (
        <Text style={styles.emptyOption}>
          Nenhum local da expedição encontrado. O local digitado será salvo assim mesmo.
        </Text>
      )
    }

    return sugestoes.map(local => (
      <TouchableOpacity key={local.id} style={styles.option} onPress={() => handleSelect(local)}>
        <Text style={styles.optionText}>{local.descricao}</Text>
        {/* Exibe "Município – Estado" omitindo partes vazias */}
        <Text style={styles.localOptionCidade}>{[local.municipio, local.estado].filter(Boolean).join(' – ')}</Text>
      </TouchableOpacity>
    ))
  }

  // Com o campo vazio, a lista só aparece se houver locais para sugerir
  const mostrarLista = aberto && (ficha.referencia_local.trim().length > 0 || locais.length > 0)

  return (
    <>
      {/* Campo principal do local da coleta */}
      <TextInput
        style={styles.input}
        value={ficha.referencia_local}
        onChangeText={handleChangeText}
        onFocus={() => setAberto(true)}
        onBlur={() => setAberto(false)}
        placeholder={locais.length ? 'Digite para buscar os locais da expedição' : 'Ex.: Trilha da cachoeira'}
        placeholderTextColor={colors.placeholder}
        autoCorrect={false}
      />
      {/* Lista suspensa com os locais sugeridos ou avisos informativos */}
      {mostrarLista ? <View style={styles.optionsList}>{renderSugestoes()}</View> : null}

      {/* Município e Estado só ficam visíveis quando o local foi digitado fora da lista da expedição */}
      {precisaCidadeEstado(ficha, locais) ? (
        <>
          <Text style={styles.label}>Município</Text>
          <TextInput
            style={styles.input}
            value={ficha.municipio}
            onChangeText={municipio => onChange({ ...ficha, municipio })}
            placeholder="Ex.: Campo Mourão"
            placeholderTextColor={colors.placeholder}
          />
          <Text style={styles.label}>Estado</Text>
          <TextInput
            style={styles.input}
            value={ficha.estado}
            onChangeText={estado => onChange({ ...ficha, estado })}
            placeholder="Ex.: Paraná"
            placeholderTextColor={colors.placeholder}
          />
        </>
      ) : null}
    </>
  )
}
