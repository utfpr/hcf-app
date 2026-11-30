import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { BookOpen, Clock, FileText, Leaf, MapPin, Play, Plus, Video } from 'lucide-react-native'


import type { Evidencia, RegistroExpedicao } from '@/features/evento/types'
import { arquivoUrl, tipoEvidencia } from '@/features/evento/utils'
import { colors } from '@/theme/colors'

import { AudioPlayer } from './AudioPlayer'
import { SeloNaFila } from '@/features/sync/components/SeloNaFila'
import { SyncStatusIndicator } from '@/features/sync/components/SyncStatusIndicator'

/**
 * Card que apresenta um registro de campo (`COLETA` ou `DIARIO`) na aba Registros
 * da `ExpeditionDetailScreen`.
 *
 * Como funciona na prática:
 * - Mostra o selo do tipo (`Coleta` com número ou `Diário`) e o indicador de sincronização.
 * - Exibe dados botânicos (nome científico e família, quando coleta) e observações.
 * - Separa as evidências por formato: miniaturas clicáveis para imagens, `AudioPlayer`
 *   embutido para áudios e linhas clicáveis para vídeos/outros arquivos.
 * - Disponibiliza o botão "Adicionar evidência" (desabilitado quando o usuário não tem permissão)
 *   e o rodapé com data/hora de captura e coordenadas GPS.
 */

/** Formata o timestamp ISO de captura para data e hora (`dd/mm/aaaa hh:mm`). */
function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return `${date.toLocaleDateString('pt-BR')} ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

// Ainda no aparelho: sobe no próximo "Sincronizar"
/** Identifica evidências recém-anexadas offline que ainda aguardam envio ao servidor. */
const naFila = (evidencia: Evidencia) => evidencia.syncStatus === 'pending'

/** Escolhe o ícone de vídeo ou arquivo genérico para evidências listadas em linha. */
function EvidenciaIcon({ evidencia }: { evidencia: Evidencia }) {
  const tipo = tipoEvidencia(evidencia)
  if (tipo === 'video') return <Video size={14} color={colors.textSecondary} />
  return <FileText size={14} color={colors.textSecondary} />
}

/** Propriedades esperadas pelo componente `RegistroCard`. */
interface RegistroCardProps {
  /** Dados completos do registro (coleta/diário) e suas evidências anexadas. */
  registro: RegistroExpedicao
  /** Abre o visualizador em tela cheia para uma imagem, vídeo ou documento. */
  onOpenEvidencia: (evidencia: Evidencia) => void
  /** Abre o modal para anexar novas mídias a este registro. */
  onAddEvidencia: (registro: RegistroExpedicao) => void
  /** ID da evidência de áudio que está tocando no momento (ou `null`). */
  audioAtivoId: number | null
  /** Informa ao componente pai qual áudio passou a estar ativo. */
  onActivateAudio: (evidenciaId: number) => void
  // Falso para o expedicionário fora da equipe: o botão fica desabilitado
  /** Controla se o botão de adicionar evidência fica habilitado para o usuário atual. */
  podeAdicionarEvidencia?: boolean
}

/**
 * Renderiza o cartão completo de um registro de coleta ou diário de expedição.
 */
export function RegistroCard({
  registro,
  onOpenEvidencia,
  onAddEvidencia,
  audioAtivoId,
  onActivateAudio,
  podeAdicionarEvidencia = true,
}: RegistroCardProps) {
  const isColeta = registro.tipo === 'COLETA'
  // Agrupa as evidências por categoria visual para renderizar cada tipo adequadamente
  const imagens = registro.evidencias.filter(e => tipoEvidencia(e) === 'imagem')
  const audios = registro.evidencias.filter(e => tipoEvidencia(e) === 'audio')
  const outros = registro.evidencias.filter(e => !['imagem', 'audio'].includes(tipoEvidencia(e)))

  return (
    <View style={styles.card}>
      {/* Linha superior: badge do tipo de registro + status de sincronização */}
      <View style={styles.header}>
        <View style={[styles.tipoBadge, !isColeta && styles.tipoBadgeDiary]}>
          {isColeta
            ? <Leaf size={12} color={colors.accent} />
            : <BookOpen size={12} color={colors.diary} />}
          <Text style={[styles.tipoText, isColeta ? styles.tipoTextColeta : styles.tipoTextDiario]}>
            {isColeta ? (registro.numero_coleta ? `Coleta Nº ${registro.numero_coleta}` : 'Coleta') : 'Diário'}
          </Text>
        </View>

        <SyncStatusIndicator
          status={registro.syncStatus ?? 'synced'}
          size={12}
          testID={`registro-sync-${registro.id}`}
        />
      </View>

      {/* Identificação botânica exibida apenas em registros do tipo COLETA */}
      {isColeta && registro.coleta ? (
        <View style={styles.coleta}>
          {registro.coleta.nome_cientifico ? (
            <Text style={styles.nomeCientifico}>{registro.coleta.nome_cientifico}</Text>
          ) : null}
          {registro.coleta.familia ? (
            <Text style={styles.familia}>{registro.coleta.familia}</Text>
          ) : null}
        </View>
      ) : null}

      {/* Texto livre de observações de campo */}
      {registro.observacoes ? (
        <Text style={styles.observacoes}>{registro.observacoes}</Text>
      ) : null}

      {/* Grade de miniaturas das fotos; `client_uuid` evita perda de chave após sincronizar */}
      {imagens.length > 0 ? (
        <View style={styles.imagens}>
          {imagens.map(imagem => (
            <TouchableOpacity key={imagem.client_uuid ?? imagem.id} onPress={() => onOpenEvidencia(imagem)} activeOpacity={0.8}>
              <Image source={{ uri: arquivoUrl(imagem) }} style={styles.imagem} />
              {naFila(imagem) ? <SeloNaFila compacto style={styles.seloImagem} /> : null}
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {/* Players de áudio integrados diretamente no card */}
      {audios.map(audio => (
        <View key={audio.client_uuid ?? audio.id}>
          <AudioPlayer
            evidencia={audio}
            ativo={audioAtivoId === audio.id}
            onActivate={() => onActivateAudio(audio.id)}
          />
          {naFila(audio) ? <SeloNaFila compacto style={styles.seloAudio} /> : null}
        </View>
      ))}

      {/* Vídeos e demais arquivos abertos via visualizador em tela cheia */}
      {outros.map(evidencia => (
        <TouchableOpacity
          key={evidencia.client_uuid ?? evidencia.id}
          style={styles.arquivo}
          onPress={() => onOpenEvidencia(evidencia)}
          activeOpacity={0.8}
        >
          <EvidenciaIcon evidencia={evidencia} />
          <Text style={styles.arquivoNome} numberOfLines={1}>{evidencia.nome}</Text>
          {naFila(evidencia) ? <SeloNaFila compacto /> : null}
          <Play size={14} color={colors.accent} />
        </TouchableOpacity>
      ))}

      {/* Ação para anexar mais mídias diretamente a este registro */}
      <TouchableOpacity
        style={[styles.addEvidencia, !podeAdicionarEvidencia && styles.addEvidenciaDisabled]}
        onPress={() => onAddEvidencia(registro)}
        disabled={!podeAdicionarEvidencia}
        activeOpacity={0.8}
      >
        <Plus size={14} color={colors.accent} />
        <Text style={styles.addEvidenciaText}>Adicionar evidência</Text>
      </TouchableOpacity>

      {/* Rodapé com data/hora da captura e coordenadas geográficas (quando disponíveis) */}
      <View style={styles.footer}>
        <View style={styles.metaItem}>
          <Clock size={12} color={colors.textSecondary} />
          <Text style={styles.metaText}>{formatDateTime(registro.data_captura)}</Text>
        </View>
        {registro.latitude !== null && registro.longitude !== null ? (
          <View style={styles.metaItem}>
            <MapPin size={12} color={colors.textSecondary} />
            <Text style={styles.metaText}>
              {registro.latitude.toFixed(4)}, {registro.longitude.toFixed(4)}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  )
}

/** Estilos visuais do card de registro e suas seções de mídia e metadados. */
const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    padding: 12,
    marginBottom: 12,
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tipoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.backgroundAccent,
    borderRadius: 9999,
    paddingVertical: 3,
    paddingHorizontal: 7,
  },
  tipoBadgeDiary: {
    backgroundColor: colors.backgroundDiary,
  },
  tipoText: {
    fontSize: 11,
  },
  tipoTextColeta: {
    color: colors.accent,
  },
  tipoTextDiario: {
    color: colors.diary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 10,
  },
  coleta: {
    gap: 2,
  },
  nomeCientifico: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    fontStyle: 'italic',
  },
  familia: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  observacoes: {
    color: colors.textPrimary,
    fontSize: 13,
  },
  imagens: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  /** Posiciona o selo "na fila" sobre o canto inferior esquerdo da miniatura. */
  seloImagem: { position: 'absolute', bottom: 4, left: 4 },
  seloAudio: { marginTop: -4, marginBottom: 8 },
  imagem: {
    width: 72,
    height: 72,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
  },
  arquivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  arquivoNome: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 12,
  },
    addEvidencia: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  addEvidenciaDisabled: { opacity: 0.4 },
  addEvidenciaText: {
    color: colors.accent,
    fontSize: 12,
  },
})
