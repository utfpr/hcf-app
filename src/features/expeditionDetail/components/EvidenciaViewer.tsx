import { useState } from 'react'
import { ActivityIndicator, Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { X } from 'lucide-react-native'
import Video from 'react-native-video'

import type { Evidencia } from '@/features/evento/types'
import { arquivoUrl, tipoEvidencia } from '@/features/evento/utils'
import { colors } from '@/theme/colors'

/**
 * Modal em tela cheia para visualização de evidências visuais (imagens e vídeos).
 *
 * Como funciona na prática:
 * - Recebe a `evidencia` selecionada na `ExpeditionDetailScreen` (via clique na miniatura
 *   ou item de vídeo no `RegistroCard`).
 * - Identifica o tipo de mídia com `tipoEvidencia` e monta a URL local ou remota com `arquivoUrl`.
 * - Exibe `<Image>` para fotos, `<Video controls>` para vídeos ou uma mensagem informativa
 *   quando o MIME type não possui visualização integrada (ex.: PDFs/documentos).
 */

/** Propriedades aceitas pelo `EvidenciaViewer`. */
interface EvidenciaViewerProps {
  /** Evidência aberta no momento (`null` mantém o modal fechado). */
  evidencia: Evidencia | null
  /** Função chamada ao fechar o visualizador (botão X ou botão voltar do sistema). */
  onClose: () => void
}

// Visualizador em tela cheia de imagens e vídeos (o áudio toca direto no card do registro)
/**
 * Modal que envolve a mídia selecionada com barra de título e botão de fechar.
 */
export function EvidenciaViewer({ evidencia, onClose }: EvidenciaViewerProps) {
  return (
    <Modal visible={!!evidencia} animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Cabeçalho com nome do arquivo e botão de fechamento */}
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>{evidencia?.nome}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <X size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* key força remontar o player ao trocar de evidência */}
        {evidencia ? <Conteudo key={evidencia.id} evidencia={evidencia} /> : null}
      </SafeAreaView>
    </Modal>
  )
}

/**
 * Renderiza o conteúdo adequado (imagem, vídeo ou fallback de erro/tipo não suportado)
 * gerenciando os estados locais de carregamento e falha de abertura.
 */
function Conteudo({ evidencia }: { evidencia: Evidencia }) {
  // Controla o spinner sobreposto enquanto a mídia ainda está sendo carregada
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  // Resolve caminho local (quando pendente/em cache) ou URL da API
  const uri = arquivoUrl(evidencia)
  const tipo = tipoEvidencia(evidencia)

  // Falha de rede, arquivo removido ou formato inválido ao carregar a mídia
  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Não foi possível abrir este arquivo.</Text>
      </View>
    )
  }

  // Exibição de imagem ajustada proporcionalmente à tela
  if (tipo === 'imagem') {
    return (
      <View style={styles.media}>
        <Image
          source={{ uri }}
          style={styles.fill}
          resizeMode="contain"
          onLoadEnd={() => setLoading(false)}
          onError={() => setError(true)}
        />
        {loading ? <ActivityIndicator style={styles.loading} color={colors.accent} size="large" /> : null}
      </View>
    )
  }

  // Reprodução de vídeo com controles nativos (play, pause, barra de tempo)
  if (tipo === 'video') {
    return (
      <View style={styles.media}>
        <Video
          source={{ uri }}
          style={styles.fill}
          resizeMode="contain"
          controls
          onLoad={() => setLoading(false)}
          onError={() => setError(true)}
        />
        {loading ? <ActivityIndicator style={styles.loading} color={colors.accent} size="large" /> : null}
      </View>
    )
  }

  // Fallback para tipos de arquivo sem pré-visualização no app (ex.: documentos genéricos)
  return (
    <View style={styles.centered}>
      <Text style={styles.errorText}>Tipo de arquivo sem visualização ({evidencia.mime_type}).</Text>
    </View>
  )
}

/** Estilos visuais do modal visualizador de evidências. */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderAlt,
  },
  title: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
  },
  media: {
    flex: 1,
    justifyContent: 'center',
  },
  fill: {
    flex: 1,
  },
  /** Posiciona o indicador de carregamento centralizado por cima da mídia. */
  loading: {
    ...StyleSheet.absoluteFillObject,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
})
