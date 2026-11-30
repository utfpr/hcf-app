import { type ReactNode } from 'react'
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { Bell, Compass, House, RefreshCw, UserRound } from 'lucide-react-native'

import { useOfflineOpcional } from '@/features/offline/OfflineContext'
import { RootNavigationProp, RootStackParamList } from '@/navigation/types'
import { colors } from '@/theme/colors'

/**
 * Menu global de navegação lateral/suspenso acessível pelas telas principais do app.
 *
 * Como funciona na prática:
 * - É aberto pelo botão "hambúrguer" no cabeçalho das telas (ex.: `HomeScreen`, `ExpeditionListScreen`).
 * - Renderiza um `<Modal>` transparente posicionado exatamente abaixo do cabeçalho (`insets.top + headerHeight + 6`).
 * - Consulta `useOfflineOpcional()` para exibir um badge com a quantidade de itens pendentes de
 *   sincronização ao lado do item "Sincronização".
 */

/** Rotas que podem aparecer no menu de navegação */
type MenuRoute = Extract<
  keyof RootStackParamList,
  'Home' | 'ExpeditionList' | 'Synchronization' | 'LembreteList' | 'UserProfile'
>

/** Estrutura de cada opção listada no menu. */
interface MenuItem {
  /** Nome da rota no `RootStackParamList` para onde o item navega. */
  route: MenuRoute
  /** Texto exibido para o usuário. */
  label: string
  /** Ícone vetorial exibido à esquerda do rótulo. */
  icon: ReactNode
}

/** Itens do menu, na ordem em que aparecem */
const ITEMS: MenuItem[] = [
  { route: 'Home', label: 'Início', icon: <House size={24} color={colors.accent} /> },
  { route: 'ExpeditionList', label: 'Expedições', icon: <Compass size={24} color={colors.accent} /> },
  { route: 'Synchronization', label: 'Sincronização', icon: <RefreshCw size={24} color={colors.accent} /> },
  { route: 'LembreteList', label: 'Todos Lembretes', icon: <Bell size={24} color={colors.accent} /> },
  { route: 'UserProfile', label: 'Perfil do Usuário', icon: <UserRound size={24} color={colors.accent} /> },
]

/** Propriedades aceitas pelo componente `<NavigationMenu>`. */
interface NavigationMenuProps {
  /** Controla se o modal do menu está visível. */
  visible: boolean
  /** Função chamada ao fechar o menu (toque fora, botão voltar do Android ou escolha de rota). */
  onClose: () => void
  // Rota da tela que abriu o menu, destacada na lista
  /** Rota da tela atual, usada para destacar o item ativo e evitar navegação redundante. */
  current: MenuRoute
  // Altura do cabeçalho da tela, para o menu abrir logo abaixo dele
  /** Altura do cabeçalho da tela chamadora para alinhar verticalmente o painel do menu. */
  headerHeight: number
}

/**
 * Menu de navegação aberto pelo botão de menu do cabeçalho das telas.
 *
 * Abre como um Modal logo abaixo do cabeçalho, destaca a tela atual e mostra,
 * no item "Sincronização", quantas alterações ainda estão pendentes de envio.
 * Tocar fora do menu (ou no botão voltar do Android) fecha o menu.
 */
export function NavigationMenu({ visible, onClose, current, headerHeight }: NavigationMenuProps) {
  const navigation = useNavigation<RootNavigationProp>()
  const insets = useSafeAreaInsets()
  // Usa o hook opcional para não quebrar caso o menu seja renderizado em testes sem OfflineProvider
  const pendentes = useOfflineOpcional()?.pendentes ?? 0

  /** Fecha o menu e navega para a rota escolhida (se não for a tela atual) */
  function handlePress(route: MenuRoute) {
    onClose()
    if (route !== current) {
      navigation.navigate(route)
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      {/* Fundo semitransparente que fecha o menu quando tocado */}
      <Pressable style={styles.backdrop} onPress={onClose} />
      {/* Painel flutuante posicionado logo abaixo do cabeçalho da tela */}
      <View style={[styles.menu, { top: insets.top + headerHeight + 6 }]}>
        <View style={styles.menuHeader}>
          <Text style={styles.menuTitle}>Navegação</Text>
        </View>
        {/* Lista de rotas disponíveis no menu */}
        {ITEMS.map(item => (
          <TouchableOpacity
            key={item.route}
            style={[styles.menuItem, item.route === current && styles.menuItemActive]}
            onPress={() => handlePress(item.route)}
          >
            <View style={styles.menuIcon}>{item.icon}</View>
            <Text style={styles.menuItemText}>{item.label}</Text>
            {/* Badge de pendências offline exibido apenas na opção de Sincronização */}
            {item.route === 'Synchronization' && pendentes > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{pendentes > 99 ? '99+' : pendentes}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        ))}
      </View>
    </Modal>
  )
}

/** Estilos do overlay escuro, caixa flutuante do menu, destaque do item ativo e badge de pendências. */
const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  menu: {
    position: 'absolute',
    left: 16,
    width: 310,
    paddingVertical: 8,
    backgroundColor: colors.cardBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderAlt,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  menuHeader: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderAlt,
  },
  menuTitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    marginHorizontal: 6,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderAlt,
    gap: 12,
  },
  menuItemActive: {
    marginLeft: 6,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    backgroundColor: colors.surfaceAlt,
  },
  menuIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.9,
  },
  menuItemText: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '400',
  },
  badge: {
    marginLeft: 'auto',
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: colors.bell,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: colors.background,
    fontSize: 11,
    fontWeight: '700',
  },
})
