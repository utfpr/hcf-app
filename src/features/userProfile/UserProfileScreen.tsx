import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { User, Mail, Shield, ChevronLeft } from 'lucide-react-native';

import { useAuth } from '@/contexts/Auth/useAuth';
import { useFeedback } from '@/components/feedback/FeedbackContext';
import { useOffline } from '@/features/offline/OfflineContext';
import { useConexao } from '@/libraries/network/conexao';
import { TipoUsuario } from '@/types/usuario';
import { colors } from '@/theme/colors';
import { Button } from '@/components/forms/Button';

/**
 * Tela de perfil do usuário autenticado (`UserProfileScreen`).
 *
 * Como funciona na prática:
 * 1. Exibe os dados do usuário vindos do `AuthContext` (nome, e-mail e cargo traduzido de `tipo_usuario_id`).
 * 2. Permite encerrar a sessão (`logOut`), mas aplica uma trava de segurança offline:
 *    só libera o logout quando há Wi-Fi e nenhuma pendência/sincronização em andamento,
 *    evitando perda de dados coletados em campo que ainda não foram enviados ao servidor.
 * 3. Conecta-se com `AuthContext`, `OfflineContext`, `useConexao` e `FeedbackContext` (diálogo de confirmação).
 */

/** Converte o código numérico de `TipoUsuario` no rótulo legível exibido na interface. */
function getRoleName(tipo?: TipoUsuario) {
  // A API manda tipo_usuario_id como string ("4").
  switch (Number(tipo)) {
    case TipoUsuario.Curador:
      return 'Curador';
    case TipoUsuario.Operador:
      return 'Operador';
    case TipoUsuario.Identificador:
      return 'Identificador';
    case TipoUsuario.Expedicionario:
      return 'Expedicionário';
    default:
      return 'Usuário';
  }
}

/**
 * Tela que mostra informações da conta do pesquisador e a ação protegida de logout.
 */
export function UserProfileScreen() {
  const navigation = useNavigation();
  // Serviço de diálogos modais padronizados do app
  const { dialogo } = useFeedback();
  // Respeita as áreas seguras (barra de status no topo e botões/gestos do sistema embaixo)
  const insets = useSafeAreaInsets();
  // logOut() encerra a sessão e apaga os dados do aparelho; a navegação volta sozinha para o login
  const { user, logOut } = useAuth();
  // Quantidade de alterações locais ainda não enviadas e flag de sincronização ativa
  const { pendentes, sincronizando } = useOffline();
  // Verifica se o aparelho está conectado via Wi-Fi antes de permitir apagar o cache local no logout
  const { wifi } = useConexao();
  // Indica que a limpeza de sessão/cache após confirmação está em execução
  const [saindo, setSaindo] = useState(false);

  // Só sai com Wi-Fi e com tudo enviado (app → API); senão o que está no aparelho se perderia.
  // Dados que só vêm da API (taxonomia, expedições) não bloqueiam: basta baixar de novo.
  let motivoBloqueio: string | null = null;
  if (sincronizando) motivoBloqueio = 'Aguarde a sincronização terminar.';
  else if (pendentes > 0) motivoBloqueio = `Sincronize ${pendentes} item(ns) pendente(s) antes de sair.`;
  else if (!wifi) motivoBloqueio = 'Conecte-se a uma rede Wi-Fi para sair.';

  /** Abre confirmação destrutiva e executa o logout quando não houver bloqueios. */
  function handleLogout() {
    if (motivoBloqueio) return;
    dialogo({
      titulo: 'Sair do app',
      mensagem: 'Tem certeza que deseja sair? Os dados baixados serão apagados deste aparelho.',
      acoes: [
        {
          texto: 'Sair',
          estilo: 'destrutivo',
          aoPressionar: async () => {
            setSaindo(true);
            await logOut();
          },
        },
        { texto: 'Cancelar', estilo: 'cancelar' },
      ],
    });
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* CABEÇALHO */}
      <View style={styles.header}>
        {/* Botão de voltar para a tela anterior na pilha */}
        <Pressable
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={10}
        >
          <ChevronLeft color={colors.textPrimary} size={28} />
        </Pressable>

        <Text style={styles.headerTitle}>Perfil do Usuário</Text>

        {/* Placeholder para balancear o layout (ícone da esquerda) */}
        <View style={styles.headerRight} />
      </View>

      {/* O fim da rolagem (botão de sair) não pode ficar sob os botões de navegação */}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
        {/* AVATAR E NOME */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <User color={colors.onAccent} size={48} />
          </View>
          <Text style={styles.userName}>{user?.nome || 'Nome não disponível'}</Text>
        </View>

        {/* INFORMAÇÕES */}
        <View style={styles.infoSection}>
          <View style={styles.infoCard}>
            {/* Linha com o e-mail cadastrado do usuário */}
            <View style={styles.infoRow}>
              <Mail color={colors.textSecondary} size={20} />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>E-mail</Text>
                <Text style={styles.infoValue}>{user?.email || 'N/A'}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Linha com o cargo/nível de permissão traduzido de `tipo_usuario_id` */}
            <View style={styles.infoRow}>
              <Shield color={colors.textSecondary} size={20} />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Cargo / Permissão</Text>
                <Text style={styles.infoValue}>{getRoleName(user?.tipo_usuario_id)}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* BOTÃO DE LOGOUT */}
        <View style={styles.actionSection}>
          {/* Desabilitado sempre que houver pendência, sincronização em curso ou ausência de Wi-Fi */}
          <Button
            title="Sair / Logout"
            variant="secondary"
            icon="logout" // MaterialDesignIcons
            onPress={handleLogout}
            disabled={motivoBloqueio !== null}
            loading={saindo}
          />
          {/* Explica abaixo do botão o motivo pelo qual o logout está temporariamente bloqueado */}
          {motivoBloqueio ? <Text style={styles.logoutBloqueado}>{motivoBloqueio}</Text> : null}
        </View>
      </ScrollView>
    </View>
  );
}

/** Estilos da tela de perfil: cabeçalho fixo, avatar circular, card de informações e área de logout. */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  /* CABEÇALHO */
  header: {
    height: 72,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  headerRight: {
    width: 40,
  },

  /* CONTEÚDO */
  content: {
    padding: 24,
  },

  /* AVATAR SECTION */
  profileHeader: {
    alignItems: 'center',
    marginBottom: 40,
  },
  avatarContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  userName: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },

  /* INFO SECTION */
  infoSection: {
    marginBottom: 40,
  },
  infoCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 16,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    marginBottom: 4,
  },
  infoValue: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderAlt,
    marginLeft: 52, // alinha com o texto, pulando o ícone
  },

  /* ACTIONS */
  actionSection: {
    marginTop: 'auto',
  },
  logoutBloqueado: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
  },
});
