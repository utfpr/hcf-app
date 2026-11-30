import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button } from '@/components/forms/Button'
import { Form, FormField, useFormSubmit } from '@/components/forms/Form'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { TextInput } from '@/components/forms/TextInput'
import { colors } from '@/theme/colors'

import logo from '@/assets/images/logo_branca.png'
import { LoginFormValues, useLoginScreen } from './hooks/useLoginScreen'

/**
 * Tela de autenticação do aplicativo ("Diário de Campo").
 *
 * Como funciona na prática:
 * 1. Usa o hook `useLoginScreen` para obter o esquema de validação Zod, valores iniciais,
 *    estado de carregamento, mensagens de erro e a função `submit`.
 * 2. Monta o formulário com `<Form>` e `<FormField>` (infraestrutura `react-hook-form` + Zod),
 *    validando e-mail e senha no modo `onTouched`.
 * 3. Após o `submit` bem-sucedido, o `AuthContext` salva os tokens e o navegador troca
 *    automaticamente da pilha pública para a pilha autenticada (`Home`).
 */

/**
 * Renderiza a tela de login com ajuste automático para teclado (`KeyboardAvoidingView`),
 * áreas seguras do sistema e formulário validado de e-mail e senha.
 */
export function LoginScreen() {
  // Hook que concentra validação, chamada à API `/auth/login` e tratamento de erros
  const login = useLoginScreen()
  // A tela desenha atrás das barras do sistema (Android 15+): o conteúdo começa e termina fora delas
  const insets = useSafeAreaInsets()

  return (
    // Ajusta a altura/padding da tela quando o teclado virtual abre para não cobrir os inputs
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="light-content" backgroundColor={colors.background} />
      {/* `keyboardShouldPersistTaps="handled"` permite tocar no botão Entrar mesmo com o teclado aberto */}
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: 48 + insets.top, paddingBottom: 48 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {/* Logotipo do herbário e título do aplicativo */}
        <View style={styles.logoContainer}>
          <Image source={logo} style={styles.logo} resizeMode="contain" />
          <Text style={styles.title}>Diário de Campo</Text>
        </View>

        {/* Formulário validado com Zod; `mode="onTouched"` valida ao sair do campo e depois ao digitar */}
        <View style={styles.form}>
          <Form
            schema={login.schema}
            defaultValues={login.defaultValues}
            onSubmit={login.submit}
            mode="onTouched">
            {/* Campo de e-mail conectado ao react-hook-form */}
            <FormField<LoginFormValues> name="email">
              {({ value, onChange, onBlur, error }) => (
                <TextInput
                  label="E-mail"
                  placeholder="pesquisador@utfpr.edu.br"
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={error}
                />
              )}
            </FormField>

            {/* Campo de senha com opção de exibir/ocultar caracteres */}
            <FormField<LoginFormValues> name="senha">
              {({ value, onChange, onBlur, error }) => (
                <PasswordInput
                  label="Senha"
                  placeholder="••••••••••"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={error}
                />
              )}
            </FormField>

            {/* Erro retornado pela requisição de login (rede, 401, 429 ou erro genérico) */}
            {login.error ? (
              <Text style={styles.requestError}>{login.error}</Text>
            ) : null}

            {/* Botão que dispara a validação e o envio via `useFormSubmit` */}
            <View style={styles.button}>
              <LoginSubmitButton loading={login.loading} />
            </View>
          </Form>
        </View>

        {/* Aviso informativo sobre o suporte ao trabalho de campo sem internet após o login */}
        <Text style={styles.offlineNote}>
          Modo offline — dados serão sincronizados quando houver conexão.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/**
 * Botão de envio desacoplado para poder consumir `useFormSubmit()` dentro do `<Form>`.
 */
function LoginSubmitButton({ loading }: { loading: boolean }) {
  // Recupera a função de validação + submit fornecida pelo `<Form>` pai
  const submit = useFormSubmit()

  return (
    <Button title="Entrar" icon="login" loading={loading} onPress={submit} />
  )
}

/** Estilos da tela de login: centralização vertical do formulário e espaçamento da marca. */
const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 48,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    width: 120,
    height: 120,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '400',
    marginTop: 14,
    letterSpacing: 0.2,
  },
  form: {
    width: '100%',
  },
  button: {
    marginTop: 8,
  },
  requestError: {
    color: colors.danger,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
  },
  offlineNote: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 32,
    lineHeight: 18,
    paddingHorizontal: 16,
  },
})