import { useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

/**
 * Componente visual da tela de login ("Diário de Campo").
 *
 * Contém apenas a estrutura de interface e o estado local para exibir/ocultar
 * a senha digitada, sem integração com formulário ou chamadas de API
 * (a tela conectada ao fluxo real fica em `src/features/login/LoginScreen.tsx`).
 */
export function Login() {
  // Controla se os caracteres da senha ficam ocultos (`false`) ou visíveis (`true`)
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  return (
    <View style={styles.container}>
      {/* Cabeçalho com a logo circular do herbário */}
      <View style={styles.logoContainer}>
        <Image
          source={require('../../assets/images/logoherbario.png')}
          style={styles.logo}
        />
      </View>

      <Text style={styles.title}>Diário de Campo</Text>

      {/* Bloco principal do formulário de acesso */}
      <View style={styles.form}>
        <Text style={styles.label}>E-mail</Text>

        <TextInput
          style={styles.input}
          placeholder="pesquisador@utfpr.edu.br"
          placeholderTextColor="#7A7A7A"
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Senha</Text>

        {/* Container relativo para posicionar o botão "Mostrar/Ocultar" sobre a direita do campo */}
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            placeholder="Digite sua senha"
            placeholderTextColor="#7A7A7A"
            secureTextEntry={!isPasswordVisible}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TouchableOpacity
            style={styles.passwordToggle}
            // Alterna o booleano usando a forma funcional para sempre ler o valor mais recente
            onPress={() => setIsPasswordVisible(visible => !visible)}
            accessibilityRole="button"
            accessibilityLabel={
              isPasswordVisible ? 'Ocultar senha' : 'Mostrar senha'
            }
            activeOpacity={0.7}>
            <Text style={styles.passwordToggleText}>
              {isPasswordVisible ? 'Ocultar' : 'Mostrar'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.button}>
          <Text style={styles.buttonText}>Entrar</Text>
        </TouchableOpacity>

        {/* Aviso informativo sobre o funcionamento offline do aplicativo */}
        <Text style={styles.offlineText}>
          Modo offline — os dados serão sincronizados quando houver conexão
        </Text>
      </View>
    </View>
  );
}

/** Estilos visuais da tela seguindo a paleta verde-escura institucional do app. */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#032a1f',
    paddingHorizontal: 24,
  },

  logoContainer: {
    width: 122,
    height: 122,
    borderRadius: 61, // Metade da largura/altura para formar um círculo perfeito
    backgroundColor: '#E8F1ED',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 70,
    overflow: 'hidden',
  },

  logo: {
    width: 108,
    height: 108,
    resizeMode: 'contain',
    borderRadius: 54,
  },

  title: {
    color: '#94A59E',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 35,
  },

  form: {
    width: '100%',
  },

  label: {
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 8,
    marginTop: 12,
  },

  input: {
    backgroundColor: '#F2F2F2',
    borderRadius: 6,
    height: 48,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#222222',
  },

  passwordContainer: {
    width: '100%',
  },

  passwordInput: {
    // Espaço extra à direita para o texto digitado não ficar embaixo do botão "Mostrar/Ocultar"
    paddingRight: 86,
  },

  passwordToggle: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },

  passwordToggleText: {
    color: '#0F7A3D',
    fontSize: 13,
    fontWeight: '600',
  },

  button: {
    backgroundColor: '#13b236',
    borderRadius: 6,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  offlineText: {
    color: '#AAB7B1',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 18,
    paddingHorizontal: 20,
  },
});