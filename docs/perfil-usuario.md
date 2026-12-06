# Tela de Perfil do Usuário

**Arquivo:** `src/features/userProfile/UserProfileScreen.tsx`

## O que a tela faz

Mostra os dados de quem está logado (nome, e-mail e cargo) e permite sair da conta. Sair apaga do aparelho tudo o que é do usuário, por isso o app só libera a saída quando nada pode se perder.

## Como usar

1. Abra o menu de navegação e toque em **Perfil do Usuário**.
2. Confira nome, e-mail e cargo.
3. Para sair, toque em **Sair / Logout** e confirme no diálogo **Sair do app**.

## Componentes da tela

- **Cabeçalho "Perfil do Usuário":** seta para voltar.
- **Avatar e nome:** ícone de usuário e o nome (ou "Nome não disponível").
- **Cartão de informações:** **E-mail** e **Cargo / Permissão**.
- **Botão Sair / Logout:** desabilitado quando há bloqueio; o motivo aparece logo abaixo.
- **Diálogo de confirmação:** "Tem certeza que deseja sair? Os dados baixados serão apagados deste aparelho.", com **Sair** e **Cancelar**.

## Cargos

O cargo vem do `tipo_usuario_id` da API:

| Valor | Exibido como |
| --- | --- |
| `TipoUsuario.Curador` | Curador |
| `TipoUsuario.Operador` | Operador |
| `TipoUsuario.Identificador` | Identificador |
| `TipoUsuario.Expedicionario` | Expedicionário |
| Outro | Usuário |

Os códigos numéricos estão em `src/types/usuario.ts`. O **Expedicionário** tem uma regra a mais: só registra nas expedições de que participa (ver [detalhe-expedicao.md](./detalhe-expedicao.md#regras-de-permissão-e-status)).

## Quando o logout fica bloqueado

O logout apaga as pendências, o cache e as mídias do usuário. Para não perder trabalho de campo, ele só é liberado quando:

| Situação | Mensagem abaixo do botão |
| --- | --- |
| Sincronização em andamento | Aguarde a sincronização terminar. |
| Há itens não enviados | Sincronize n item(ns) pendente(s) antes de sair. |
| Sem Wi-Fi | Conecte-se a uma rede Wi-Fi para sair. |

O que só vem da API (expedições, famílias) não bloqueia, porque basta baixar de novo. As famílias ficam fora da pasta do usuário e não são apagadas.

## O que acontece ao sair

1. O app tenta encerrar a sessão no servidor (se o servidor não responder, a sessão vence sozinha).
2. Apaga a sessão do `AsyncStorage` e a pasta do usuário no aparelho.
3. A navegação volta sozinha para a tela de **Login**.

## Arquivos de apoio

- **`src/contexts/Auth/AuthProvider.tsx` (`logOut`):** encerra a sessão e limpa os dados locais.
- **`src/features/offline/OfflineContext.tsx`:** fornece `pendentes` e `sincronizando`.
- **`src/libraries/network/conexao.ts` (`useConexao`):** informa se o aparelho está no Wi-Fi.
- **`src/components/feedback/FeedbackContext.ts` (`dialogo`):** diálogo de confirmação.
