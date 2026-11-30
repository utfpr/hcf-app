import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Bell, CalendarDays, Crosshair, MapPin } from 'lucide-react-native'

import { urlDoArquivo } from '@/features/evento/utils'
import { SyncStatusIndicator } from '@/features/sync/components/SyncStatusIndicator'
import { colors } from '@/theme/colors'

import type { Lembrete } from '../types'

/**
 * Componente visual de cartão (`LembreteCard`) para exibir um lembrete de coleta.
 *
 * Como funciona na prática:
 * - Utilizado na aba de lembretes da expedição e na tela `LembreteListScreen`.
 * - Mostra o identificador (ou indica que ainda está salvo apenas no aparelho),
 *   o indicador de sincronização (`SyncStatusIndicator`), espécie/família,
 *   data prevista de retorno, descrição, local, coordenadas GPS e galeria
 *   horizontal de fotos anexadas.
 */

/** Propriedades aceitas por `<LembreteCard>`. */
interface LembreteCardProps {
  /** Dados do lembrete (remoto ou pendente offline) a ser renderizado. */
  lembrete: Lembrete
}

/**
 * Converte uma data ISO (`YYYY-MM-DD` ou timestamp ISO) para exibição em `DD/MM/AAAA`.
 */
function formatarData(dataIso: string): string {
  // Pega apenas os 10 primeiros caracteres (`YYYY-MM-DD`) antes de inverter a ordem
  const [ano, mes, dia] = dataIso.slice(0, 10).split('-')
  return `${dia}/${mes}/${ano}`
}

/**
 * Formata latitude e longitude com 5 casas decimais para leitura rápida em campo.
 */
function formatarCoordenadas(latitude: number, longitude: number): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
}

/**
 * Card de lembrete usado na aba da expedição e na tela de todos os lembretes:
 * exibe data, descrição, local de coleta, coordenadas e fotos anexadas.
 */
export function LembreteCard({ lembrete }: LembreteCardProps) {
  // Prioriza o nome científico como título; se não houver, usa a família botânica
  const titulo = lembrete.nome_cientifico ?? lembrete.familia
  // Verifica `!= null` para aceitar coordenadas válidas iguais a `0`
  const temCoordenadas = lembrete.latitude != null && lembrete.longitude != null
  const fotos = lembrete.evidencias ?? []

  return (
    <View style={styles.card}>
      {/* Cabeçalho do card: selo identificador à esquerda e status de sincronização à direita */}
      <View style={styles.header}>
        <View style={styles.badge}>
          <Bell size={12} color={colors.bell} />
          <Text style={styles.badgeText}>
            {/* IDs positivos já vieram da API; IDs <= 0 são temporários da fila offline */}
            {lembrete.id > 0 ? `Lembrete #${lembrete.id}` : 'Lembrete (no aparelho)'}
          </Text>
        </View>
        <SyncStatusIndicator status={lembrete.syncStatus ?? 'synced'} />
      </View>

      {/* Título taxonômico opcional (nome científico ou família) */}
      {titulo ? <Text style={styles.title}>{titulo}</Text> : null}

      {/* Data prevista para retornar ao ponto e realizar a coleta */}
      <View style={styles.row}>
        <CalendarDays size={15} color={colors.accent} />
        <Text style={[styles.info, styles.infoDestaque]}>
          Voltar em: {formatarData(lembrete.data_coleta)}
        </Text>
      </View>

      {/* Descrição livre / anotações de campo, exibida apenas quando preenchida */}
      {lembrete.descricao ? (
        <Text style={styles.descricao}>{lembrete.descricao}</Text>
      ) : null}

      {/* Local textual da coleta */}
      <View style={styles.row}>
        <MapPin size={15} color={colors.textSecondary} />
        <Text style={styles.info}>{lembrete.local_coleta}</Text>
      </View>

      {/* Coordenadas GPS exibidas somente se latitude e longitude estiverem disponíveis */}
      {temCoordenadas ? (
        <View style={styles.row}>
          <Crosshair size={15} color={colors.textSecondary} />
          <Text style={styles.info}>
            {formatarCoordenadas(lembrete.latitude as number, lembrete.longitude as number)}
          </Text>
        </View>
      ) : null}

      {/* Carrossel horizontal de miniaturas das fotos anexadas ao lembrete */}
      {fotos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.fotos}>
          {fotos.map(foto => (
            // `urlDoArquivo` resolve tanto URLs relativas do servidor quanto URIs locais do aparelho
            <Image key={foto.id} source={{ uri: urlDoArquivo(foto.url) }} style={styles.foto} />
          ))}
        </ScrollView>
      ) : null}
    </View>
  )
}

// Estilos visuais do cartão de lembrete (container, cabeçalho, linhas de metadados e galeria)
const styles = StyleSheet.create({
  // Container principal do card com fundo elevado e cantos arredondados
  card: {
    backgroundColor: colors.surfaceAlt,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  // Linha superior que alinha o selo do lembrete e o indicador de sincronização
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  // Selo com ícone de sino e número/origem do lembrete
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badgeText: { color: colors.bell, fontSize: 12, fontWeight: '600' },
  // Título com nome científico ou família botânica
  title: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  // Linha padrão ícone + texto informativo (data, local, coordenadas)
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  info: { flexShrink: 1, color: colors.textSecondary, fontSize: 14 },
  infoDestaque: { color: colors.accent },
  // Bloco de texto para observações do lembrete
  descricao: {
    color: colors.textPrimary,
    fontSize: 14,
    marginBottom: 8,
  },
  // Faixa horizontal de miniaturas das evidências fotográficas
  fotos: { marginTop: 8 },
  foto: {
    width: 84,
    height: 84,
    borderRadius: 8,
    marginRight: 8,
    backgroundColor: colors.borderAlt,
  },
})
