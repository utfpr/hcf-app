# Arquitetura do HCF-APP

Guia técnico para quem vai programar no app. O funcionamento de cada tela está nos outros documentos de [`docs/`](../README.md#documentação).

## Tecnologias

| Área | Biblioteca |
| --- | --- |
| Base | React Native 0.84 (Nova Arquitetura + Hermes), React 19, TypeScript |
| Navegação | `@react-navigation/native-stack` |
| Dados e cache de telas | `swr` (encapsulado em `useQuery` / `useMutation`) |
| HTTP | `axios` (encapsulado em `HttpClient`) |
| Formulários | `react-hook-form` + `zod` |
| Arquivos no aparelho | `@dr.pogodin/react-native-fs` |
| Sessão | `@react-native-async-storage/async-storage` |
| Mídia | `react-native-image-picker`, `@react-native-documents/picker`, `react-native-audio-recorder-player`, `react-native-video` |
| Rede e GPS | `@react-native-community/netinfo`, `@react-native-community/geolocation` |
| Ícones | `lucide-react-native` e `@react-native-vector-icons/material-design-icons` |
| Variáveis de ambiente | `react-native-dotenv` |

## Estrutura de pastas

```
src/
├── App.tsx              # árvore de provedores
├── assets/              # ícones e logos (PNG)
├── components/          # componentes compartilhados (forms, feedback, busca, data, chips, banner offline)
├── contexts/            # Auth (sessão) e Container (injeção de dependências)
├── features/            # uma pasta por funcionalidade: telas, hooks, serviços e tipos
├── hooks/               # hooks genéricos (query, debounce, teclado)
├── libraries/           # infraestrutura: http, sessão, armazenamento, rede, GPS, texto
├── navigation/          # pilhas de navegação e tipos das rotas
├── theme/colors.ts      # paleta de cores
└── types/               # tipos globais (usuário, @env, PNG)
```

Cada pasta em `features/` concentra uma área do app:

| Pasta | Conteúdo | Documento |
| --- | --- | --- |
| `login/` | Tela de login | [login.md](./login.md) |
| `home/` | Tela Início | [inicio.md](./inicio.md) |
| `expeditionList/` | Lista de expedições | [lista-expedicoes.md](./lista-expedicoes.md) |
| `expedition/` | Serviço, hooks, tipos e permissões de expedição | [detalhe-expedicao.md](./detalhe-expedicao.md) |
| `expeditionDetail/` | Tela de detalhe e seus componentes | [detalhe-expedicao.md](./detalhe-expedicao.md) |
| `evento/` | Registros (coleta/diário), ficha botânica e mídia | [midias.md](./midias.md) |
| `evidenceForm/` | Formulário de evidências | [formulario-evidencias.md](./formulario-evidencias.md) |
| `lembrete/` | Lista, card, serviços e hooks de lembretes | [lista-lembretes.md](./lista-lembretes.md) |
| `reminderForm/` | Formulário de lembrete | [formulario-lembrete.md](./formulario-lembrete.md) |
| `sync/` | Tela e motor de sincronização | [sincronizacao.md](./sincronizacao.md) |
| `offline/` | Fila, cache, mesclagem, rascunhos | [offline-e-sincronizacao.md](./offline-e-sincronizacao.md) |
| `taxonomia/` | Famílias botânicas | [taxonomia.md](./taxonomia.md) |
| `navigation/` | Menu de navegação | [navegacao.md](./navegacao.md) |
| `userProfile/` | Perfil e logout | [perfil-usuario.md](./perfil-usuario.md) |

## Árvore de provedores

```tsx
<SafeAreaProvider>
  <FeedbackProvider>                         // toast e diálogos
    <ContainerProvider baseUrl={API_BASE_URL}> // HttpClient + token em memória
      <AuthProvider>                         // sessão, refresh e logout
        <Navigation />                       // Login  ou  <OfflineProvider><AppNavigator/></OfflineProvider>
```

A ordem importa: o `AuthProvider` registra no `HttpClient` o token e a função de renovação, por isso fica dentro do `ContainerProvider`. Auth e Offline disparam avisos, por isso ficam dentro do `FeedbackProvider`. O `OfflineProvider` só existe com o usuário logado, porque a pasta de dados é por usuário.

## Alias `@/` e variáveis de ambiente

- **`@/`** aponta para `src/` (configurado no `babel.config.js` com `babel-plugin-module-resolver`, no `tsconfig.json` e no `jest.config.js`). Use `import { colors } from '@/theme/colors'` em vez de caminhos relativos longos.
- **`@env`** é gerado pelo `react-native-dotenv` a partir de um arquivo `.env`. A única variável é **`API_BASE_URL`** (tipada em `src/types/env.d.ts`).
  - Por padrão o arquivo lido é o `.env`; a variável de ambiente `ENVFILE` escolhe outro (`ENVFILE=.env.prod`).
  - Nos testes (`NODE_ENV=test`) é lido o `.env.example`, que está no git.
  - O valor fica **fixo dentro do bundle JS**. Trocar o arquivo exige limpar o cache do Metro (ver o [README](../README.md#compilar-os-apks)).

## HTTP e sessão

- **`HttpClient`** (`src/libraries/http/HttpClient.ts`): instância do axios com `baseURL = API_BASE_URL`, JSON e tempo limite de 15 s (2 min para upload `multipart`). Coloca `Authorization: Bearer <token>` em todo pedido.
  - Num **401** de um pedido que levava token, chama a renovação (refresh) e repete o pedido. Vários 401 ao mesmo tempo esperam a **mesma** renovação. As rotas `/auth/*` ficam de fora, para não entrar em laço.
  - A renovação devolve `renewed`, `expired` (o servidor recusou: sessão acabou) ou `failed` (ex.: sem rede; não desloga).
- **`httpError.ts`:** `isNetworkError`, `getHttpStatus`, `getHttpErrorMessage` e `getUserFacingHttpError`, que transformam erros do axios em mensagens para o usuário.
- **`MemoryAccessTokenSource`:** guarda o token em memória para o `HttpClient`.
- **`AsyncStorageSession`:** grava e lê a sessão (tokens e usuário) no `AsyncStorage`.
- **`AuthProvider`** (`src/contexts/Auth/AuthProvider.tsx`): `logIn`, `logOut`, `reautenticar(senha)` e a renovação de tokens. Ao abrir o app, restaura a sessão salva **sem ir à rede**. Sessão expirada com pendências não desloga (ver [offline-e-sincronizacao.md](./offline-e-sincronizacao.md#sessão-expirada)).
- **`ContainerProvider` / `useContainer()`:** entrega o `httpClient` e o `accessTokenSource` às telas e serviços.

Os serviços de domínio (`ExpedicaoService`, `EventoService`, `LembreteService`, `LembreteListService`, `FamiliaService`) recebem o `HttpClient` no construtor, o que facilita os testes.

## Leitura e escrita de dados nas telas

- **`useQuery(fetcher, chave)`** (`src/hooks/query/useQuery.ts`): envolve o `useSWR`. Devolve `data`, `loading`, `error` e `refresh`. As telas leem **do aparelho** (`OfflineStore`), não da API.
- **`useMutation(fn, chaveParaRevalidar)`** (`src/hooks/query/useMutation.ts`): envolve o `useSWRMutation`. Devolve `trigger` e `loading` e, ao terminar, revalida as queries cujas chaves começam com o prefixo informado.
- Quando a `OfflineStore` grava algo (sem `silencioso`), o `OfflineProvider` revalida todas as queries e cada tela relê o JSON.

## Componentes compartilhados

| Componente | Arquivo | Uso |
| --- | --- | --- |
| `Form`, `FormField`, `useFormSubmit` | `components/forms/Form.tsx` | Formulário com `react-hook-form` + Zod (usado no login). |
| `TextInput`, `PasswordInput`, `Button` | `components/forms/` | Campo com rótulo e erro, campo de senha com botão de mostrar e botão com ícone, variante e carregamento. |
| `FeedbackProvider`, `useFeedback()` | `components/feedback/` | `toast({ tipo, titulo, mensagem })` (sucesso, erro, info) e `dialogo({ titulo, mensagem, acoes })` com botões `padrao`, `cancelar` e `destrutivo`. Substitui o `Alert.alert` nativo. |
| `OfflineBanner` | `components/OfflineBanner.tsx` | Faixa "Sem internet — tudo fica salvo no aparelho". |
| `CampoBusca` | `components/CampoBusca.tsx` | Campo de busca controlado, com lupa e botão de limpar. |
| `CampoData` | `components/CampoData.tsx` | Data `DD/MM/AAAA` com máscara e calendário nativo (`minimumDate` opcional). |
| `FiltroChips` | `components/FiltroChips.tsx` | Chips de filtro com uma opção selecionada e rolagem horizontal. |
| `LocalizacaoChip` | `features/evento/components/LocalizacaoChip.tsx` | Mostra a posição do GPS; tocar lê de novo. |
| `CardFicha` | `features/evidenceForm/CardFicha.tsx` | Card com título que agrupa seções dos formulários. |
| `RascunhoBanner` | `features/offline/RascunhoBanner.tsx` | "Rascunho recuperado" + **Descartar**. |
| `SyncStatusIndicator`, `SeloNaFila` | `features/sync/components/` | Estado de sincronização e selo "Na fila". |

Hooks e utilitários genéricos:

- **`useDebouncedValue(valor, ms)`:** devolve o valor depois de ficar `ms` sem mudar.
- **`useTeclado()`:** diz se o teclado está aberto e a altura dele.
- **`useLocalizacao()`** (`libraries/location`): lê o GPS ao montar a tela (funciona sem internet), com `atualizar()` e `formatarCoordenadas()`.
- **`normalizar` / `contemTermo`** (`libraries/text/normalizar.ts`): comparação sem acentos e sem diferenciar maiúsculas, usada nas buscas.
- **`uuid()`** (`libraries/storage/uuid.ts`): ids locais (`client_uuid`, nomes de arquivos de mídia).

## Navegação

As rotas e os parâmetros de cada uma estão em `src/navigation/types.ts`; o funcionamento, em [navegacao.md](./navegacao.md). Nenhuma tela usa o cabeçalho padrão: cada uma desenha o seu.

## Tema

As cores ficam em `src/theme/colors.ts` (fundo escuro, verde de destaque `accent`, amarelo `bell` para pendências e lembretes, azul `diary` para diários, vermelho `danger`). Use as constantes em vez de cores soltas.

## Testes

- **Jest** com o preset `react-native` (`jest.config.js`). O `jest.setup.js` simula as bibliotecas nativas (AsyncStorage, câmera, seletor, gravador, vídeo, sistema de arquivos, NetInfo, GPS, calendário) e o `@env`.
- Os testes ficam ao lado do código (`*.test.ts(x)`) e em `__tests__/` (cards, Home e o App).
- Rodar: `yarn test`. Lint: `yarn lint` (ESLint com `@react-native/eslint-config`).

## Detalhes do `postinstall`

O `yarn install` roda automaticamente:

1. **`patch-package`**, que aplica `patches/react-native-audio-recorder-player+3.5.3.patch`.
2. Um ajuste no `@react-native/gradle-plugin` que troca o `foojay-resolver-convention` de `0.5.0` para `1.0.0`, versão compatível com o Gradle 9.

Se a gravação de áudio ou o build Gradle falharem num clone novo, confira se o `postinstall` rodou.
