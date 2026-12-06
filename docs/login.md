# Tela de Login

**Arquivo:** `src/features/login/LoginScreen.tsx`

## O que a tela faz

É a porta de entrada do app ("Diário de Campo"). O pesquisador informa e-mail e senha, o app confere os dados com a API (`POST /auth/login`) e, se estiverem certos, guarda a sessão no aparelho e abre a tela **Início**.

Depois do primeiro login, o app abre direto na área logada, mesmo sem internet: a sessão salva é lida do aparelho sem consultar o servidor (ver [navegacao.md](./navegacao.md)).

## Como usar

1. Digite o e-mail cadastrado no herbário.
2. Digite a senha. O ícone no fim do campo mostra ou esconde os caracteres.
3. Toque em **Entrar**.
4. Se algo estiver errado, a mensagem aparece abaixo do campo ou acima do botão.

## Componentes da tela

- **Logo e título "Diário de Campo":** identificação do app.
- **Campo de e-mail (`TextInput`):** teclado de e-mail e preenchimento automático do sistema.
- **Campo de senha (`PasswordInput`):** botão para exibir ou ocultar a senha.
- **Botão Entrar (`Button`):** valida o formulário e envia; enquanto espera a resposta, mostra um indicador de carregamento.
- **Aviso de rodapé:** "Modo offline — dados serão sincronizados quando houver conexão.", lembrando que o app funciona em campo depois do login.

O formulário usa a infraestrutura de `src/components/forms` (`Form`, `FormField`, `useFormSubmit`), descrita em [arquitetura.md](./arquitetura.md).

## Validações e mensagens

A validação acontece ao sair do campo e, depois disso, a cada letra digitada.

| Situação | Mensagem |
| --- | --- |
| E-mail vazio | Informe seu e-mail |
| E-mail fora do formato `nome@dominio.ext` | Formato de e-mail inválido (ex.: nome@utfpr.edu.br) |
| Senha vazia | Informe sua senha |
| Senha com menos de 6 caracteres | Senha deve ter pelo menos 6 caracteres |
| Sem conexão ou servidor fora do ar | Verifique sua internet e tente novamente. |
| E-mail ou senha errados (HTTP 401) | E-mail ou senha incorretos. |
| Muitas tentativas (HTTP 429) | Mensagem da API ou "Muitas tentativas. Aguarde um pouco e tente de novo." |
| Qualquer outro erro | Mensagem da API ou "Ocorreu um erro. Tente novamente." |

## O que acontece depois do login

- O `AuthContext` grava o *access token*, o *refresh token* e os dados do usuário no `AsyncStorage`.
- A navegação troca sozinha para a área logada (`AppNavigator`, dentro do `OfflineProvider`).
- No Wi-Fi, o app já começa a baixar expedições, registros, lembretes e famílias (ver [offline-e-sincronizacao.md](./offline-e-sincronizacao.md)).

## Arquivos de apoio

- **`src/features/login/hooks/useLoginScreen.ts`:** regras de validação (Zod), chamada a `/auth/login` e tradução dos erros para as mensagens acima.
- **`src/features/login/types.ts`:** formato do pedido e da resposta de login (`access_token`, `refresh_token`, `expires_in`, `user`).
- **`src/contexts/Auth/AuthProvider.tsx`:** guarda a sessão, renova o token vencido e faz o logout.
- **`src/navigation/AuthNavigator.tsx`:** pilha com a única tela de quem não está logado.
