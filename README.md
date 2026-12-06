# HCF-APP — Diário de Campo

Aplicativo Android usado nas expedições do Herbário HCF (UTFPR) para registrar o trabalho de campo: coletas botânicas, diário, fotos, vídeos, áudios e lembretes de coleta. Ele funciona **sem internet**: tudo fica salvo no aparelho e sobe para a API (`hcf-api`) quando o pesquisador sincroniza no Wi-Fi.

Feito com React Native 0.84 (Nova Arquitetura + Hermes) e TypeScript. **Só Android é suportado.** A pasta `ios/` veio do template do React Native, mas o app nunca foi compilado nem testado no iOS.

## Sumário

- [Funcionalidades](#funcionalidades)
- [Documentação](#documentação)
- [Montar o ambiente de desenvolvimento](#montar-o-ambiente-de-desenvolvimento)
- [Rodar o app em desenvolvimento](#rodar-o-app-em-desenvolvimento)
- [Testes e lint](#testes-e-lint)
- [Compilar os APKs](#compilar-os-apks)
- [Problemas comuns](#problemas-comuns)

## Funcionalidades

- **Login** com sessão salva no aparelho e renovação automática do token.
- **Expedições** do usuário separadas em ativas, futuras e histórico, com busca e filtro por status.
- **Detalhe da expedição** com equipe, registros, lembretes e sincronização só daquela expedição.
- **Registro de coleta e de diário** com ficha botânica, GPS, rascunho automático e mídias.
- **Mídias:** foto, vídeo (até 1 min), gravação de áudio e upload de arquivos.
- **Lembretes de coleta** para voltar a uma planta numa próxima expedição.
- **Offline-first:** fila de envio, mesclagem com os dados da API e sincronização manual no Wi-Fi.
- **Famílias botânicas** baixadas para o aparelho, para sugestões sem internet.
- **Perfil** com logout protegido (não deixa sair com dados não enviados).

## Documentação

Detalhes de cada tela e funcionalidade estão em [`docs/`](./docs):

| Documento | Conteúdo |
| --- | --- |
| [arquitetura.md](./docs/arquitetura.md) | Estrutura de pastas, provedores, HTTP/sessão, componentes compartilhados e testes |
| [navegacao.md](./docs/navegacao.md) | Rotas, pilhas e menu de navegação |
| [login.md](./docs/login.md) | Tela de login |
| [inicio.md](./docs/inicio.md) | Tela Início |
| [lista-expedicoes.md](./docs/lista-expedicoes.md) | Lista de expedições |
| [detalhe-expedicao.md](./docs/detalhe-expedicao.md) | Detalhe da expedição, registros, player de áudio e permissões |
| [formulario-evidencias.md](./docs/formulario-evidencias.md) | Formulário de coleta e diário |
| [lista-lembretes.md](./docs/lista-lembretes.md) | Lista de lembretes |
| [formulario-lembrete.md](./docs/formulario-lembrete.md) | Formulário de lembrete |
| [sincronizacao.md](./docs/sincronizacao.md) | Tela de sincronização |
| [perfil-usuario.md](./docs/perfil-usuario.md) | Perfil e logout |
| [offline-e-sincronizacao.md](./docs/offline-e-sincronizacao.md) | Fila, cache, mesclagem, rascunhos e sessão expirada |
| [midias.md](./docs/midias.md) | Captura, gravação e exibição de mídias |
| [taxonomia.md](./docs/taxonomia.md) | Famílias botânicas e autocompletar |

## Montar o ambiente de desenvolvimento

O passo a passo abaixo é para **Linux**, com comandos para Ubuntu/Debian e Arch. No Windows ou no macOS, siga o guia oficial [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) (alvo **Android**) com as versões da tabela e continue a partir do passo 6.

### Versões usadas

| Ferramenta | Versão |
| --- | --- |
| Node.js | 22.11 ou mais nova (`engines` do `package.json`) |
| Yarn | **1.22.22** (fixado no `packageManager` do `package.json`) |
| JDK | 17 |
| Gradle | 9.0 (baixado sozinho pelo `gradlew`) |
| Android SDK Platform | 36 (`compileSdk` e `targetSdk`; `minSdk` 24) |
| Android Build-Tools | 36.0.0 |
| Android NDK | 27.1.12297006 |
| CMake (do SDK) | 3.22.1 |

### 1. Pacotes do sistema

```sh
# Ubuntu / Debian
sudo apt update
sudo apt install -y git curl unzip openjdk-17-jdk

# Arch
sudo pacman -S --needed git curl unzip jdk17-openjdk
sudo archlinux-java set java-17-openjdk
```

Confira com `java -version`: a saída precisa ser a 17. Se houver mais de um JDK instalado, aponte o `JAVA_HOME` para o 17 (passo 4).

### 2. Node.js (via nvm)

```sh
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
# feche e abra o terminal
nvm install 22
nvm alias default 22
node -v   # v22.x ou mais nova
```

### 3. Yarn 1 (via Corepack)

O `yarn.lock` está no formato do Yarn 1. O Corepack lê o campo `packageManager` do `package.json` e usa o Yarn 1.22.22 dentro do projeto, mesmo que haja um Yarn 4 global na máquina.

```sh
corepack --version || npm install -g corepack   # o Node 25+ não traz mais o Corepack
corepack enable
```

Dentro da pasta do projeto (passo 6), `yarn -v` deve mostrar `1.22.22`.

### 4. Android SDK

**Opção A, Android Studio (mais simples):** instale o [Android Studio](https://developer.android.com/studio) e, em **More Actions → SDK Manager**:

- aba **SDK Platforms**: marque **Android 16 (API 36)**;
- aba **SDK Tools**: marque **Show Package Details** e escolha **Android SDK Build-Tools 36.0.0**, **NDK (Side by side) 27.1.12297006**, **CMake 3.22.1**, **Android SDK Platform-Tools** e **Android Emulator**.

**Opção B, só linha de comando:** baixe as *Command line tools only* na [página do Android Studio](https://developer.android.com/studio#command-line-tools-only), extraia em `~/Android/Sdk/cmdline-tools/latest/` e rode:

```sh
sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0" \
           "ndk;27.1.12297006" "cmake;3.22.1"
```

Nas duas opções, adicione ao `~/.bashrc` ou `~/.zshrc` e abra um novo terminal:

```sh
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$PATH:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin"
# só se `java -version` não mostrar a 17:
# export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64   # Ubuntu/Debian
# export JAVA_HOME=/usr/lib/jvm/java-17-openjdk         # Arch
```

### 5. Aparelho ou emulador

- **Celular Android:** ative as *Opções do desenvolvedor* (toque 7 vezes em *Número da versão*) e a *Depuração USB*, ligue no cabo e aceite a chave RSA. O `adb devices` deve listar o aparelho como `device`.
- **Emulador:** no Android Studio, **Device Manager → Create Virtual Device** (uma imagem x86_64 com API 36). Para usar o emulador no Linux, o usuário precisa ter acesso a `/dev/kvm` (grupo `kvm`).

### 6. Clonar e instalar as dependências

```sh
git clone git@github.com:utfpr/hcf-app.git
cd hcf-app
yarn install
```

O `postinstall` aplica o patch de `patches/` com o `patch-package` e ajusta o plugin Gradle do React Native para o Gradle 9 (ver [arquitetura.md](./docs/arquitetura.md#detalhes-do-postinstall)).

### 7. Configurar a API (`.env`)

O app lê a URL da API de um arquivo `.env`, que fica fora do git:

```sh
cp .env.example .env
```

Preencha o `API_BASE_URL` com uma destas opções:

| API | `API_BASE_URL` |
| --- | --- |
| Dev da UTFPR | `https://api.dev.hcf.cm.utfpr.edu.br` (sem `/api`: o servidor já prefixa) |
| `hcf-api` no PC, com o emulador | `http://10.0.2.2:3010/api` |
| `hcf-api` no PC, com o celular no cabo | `http://localhost:3010/api` + `adb reverse tcp:3010 tcp:3010` |

Em modo de desenvolvimento (debug), o app aceita HTTP sem TLS em qualquer endereço. O APK de release é mais restrito (ver [Compilar os APKs](#compilar-os-apks)).

## Rodar o app em desenvolvimento

Em um terminal, suba o Metro (o servidor do JavaScript):

```sh
yarn start
```

Em outro, compile e instale o app de debug no aparelho ou emulador conectado:

```sh
yarn android
```

A primeira compilação demora vários minutos. Depois disso, as alterações no código aparecem na hora (Fast Refresh). Para recarregar à força, aperte <kbd>R</kbd> duas vezes ou abra o menu de desenvolvimento com <kbd>Ctrl</kbd> + <kbd>M</kbd>.

**Trocou o `.env`?** O valor é gravado no bundle JS, então reinicie o Metro limpando o cache: `yarn start --reset-cache`.

## Testes e lint

```sh
yarn test    # Jest (os testes não precisam de .env: usam o .env.example)
yarn lint    # ESLint
```

## Compilar os APKs

### Qual arquivo de ambiente usar

O APK de release leva a URL da API fixa dentro dele. Cada destino tem o seu arquivo (todos fora do git):

| Para quem é o APK | Arquivo | `API_BASE_URL` |
| --- | --- | --- |
| Testes com a API de dev da UTFPR | `.env.dev` | `https://api.dev.hcf.cm.utfpr.edu.br` |
| Uso real, API de produção da UTFPR | `.env.prod` | `https://api.hcf.cm.utfpr.edu.br` |
| Back no PC, celular no cabo USB | `.env` | `http://localhost:3010/api` |
| Back no PC, celulares no hotspot do PC | `.env.release` | `http://10.42.0.1:3010/api` |

As APIs da UTFPR usam HTTPS e funcionam em qualquer rede. O APK de release **só aceita HTTP sem TLS** para `localhost`, `127.0.0.1`, `10.0.2.2` e `10.42.0.1` (`android/app/src/release/res/xml/network_security_config.xml`). Para outro endereço sem HTTPS, inclua o IP nesse arquivo.

### Assinatura (uma vez por máquina)

Sem configuração, o APK de release sai assinado com a **chave de debug** e o Gradle avisa `HCF_RELEASE_* não definidas`. Serve para testes, mas, para distribuir, use sempre a mesma chave de release. Um APK assinado com outra chave não instala por cima do anterior: é preciso desinstalar o app e os dados não enviados se perdem.

1. Gere a chave (guarde o arquivo e as senhas em lugar seguro; `*.keystore` está no `.gitignore`):

   ```sh
   keytool -genkeypair -v -storetype PKCS12 -keystore ~/hcf-release.keystore \
           -alias hcf-release -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Informe o caminho e as senhas em `~/.gradle/gradle.properties`, **fora do repositório**:

   ```properties
   HCF_RELEASE_STORE_FILE=/home/<seu-usuario>/hcf-release.keystore
   HCF_RELEASE_STORE_PASSWORD=<senha da keystore>
   HCF_RELEASE_KEY_ALIAS=hcf-release
   HCF_RELEASE_KEY_PASSWORD=<senha da chave>
   ```

   Use caminho absoluto: um caminho relativo seria resolvido a partir de `android/app/`.

A equipe deve compartilhar **uma** keystore oficial por um canal seguro, nunca pelo git.

### Gerar o APK

Exemplo com a API de produção. Para os outros destinos, troque o `ENVFILE`:

```sh
rm -rf /tmp/metro-*
cd android
ENVFILE=.env.prod ./gradlew --no-daemon :app:createBundleReleaseJsAndAssets --rerun \
  assembleRelease -PreactNativeArchitectures=arm64-v8a
```

- **`rm -rf /tmp/metro-*` e `--rerun`:** o Gradle não percebe a troca de `ENVFILE` e o cache do Metro guarda a URL antiga. Sem os dois, o APK pode sair com a URL do build anterior.
- **`--no-daemon`:** um daemon do Gradle aberto antes pode não enxergar o `node` do nvm e falhar com ``A problem occurred starting process 'command 'node''``.
- **`-PreactNativeArchitectures=arm64-v8a`:** compila só para celulares ARM 64 bits (praticamente todos os atuais). Sem ele, compila para 4 arquiteturas, o que demora bem mais e ocupa vários GB.

O APK sai em `android/app/build/outputs/apk/release/app-release.apk`. Cada build sobrescreve o anterior, então copie com um nome que diga o destino:

```sh
cp app/build/outputs/apk/release/app-release.apk ~/hcf-app-prod.apk
```

### Conferir a URL dentro do APK

```sh
unzip -p ~/hcf-app-prod.apk assets/index.android.bundle \
  | grep -aoE "https?://(api[a-z.]*\.utfpr\.edu\.br|[0-9.]+:[0-9]+/api|localhost:[0-9]+/api)" | sort -u
```

A saída deve ser só a URL esperada (por exemplo, `https://api.hcf.cm.utfpr.edu.br`).

### Instalar no celular

```sh
adb install -r ~/hcf-app-prod.apk
```

Também dá para enviar o arquivo ao celular e abri-lo por lá, permitindo a instalação de fontes desconhecidas.

### Variante: back no PC com o celular no cabo USB

1. Gere o APK com o `.env` contendo `API_BASE_URL=http://localhost:3010/api` (no comando acima, sem o `ENVFILE=`).
2. Suba o `hcf-api` no PC na porta `3010`.
3. Com o celular no cabo e a depuração USB ligada:

   ```sh
   adb reverse tcp:3010 tcp:3010
   adb install -r android/app/build/outputs/apk/release/app-release.apk
   ```

   O `adb reverse` precisa ser refeito sempre que o cabo for desconectado.

### Variante: back no PC por hotspot, sem cabo

Para quem não vai ligar o celular no PC: o PC cria um hotspot Wi-Fi e fica sempre em `10.42.0.1`, endereço que o APK de release libera para HTTP.

1. Gere o APK com `ENVFILE=.env.release`, contendo `API_BASE_URL=http://10.42.0.1:3010/api`.
2. Descubra os nomes das interfaces de rede do PC com `nmcli device status`: a Wi-Fi costuma ser `wlo1`/`wlan0` e a cabeada `enp…`/`eth0`.
3. Com o cabo de rede conectado (a internet dos celulares sai por ele), suba o `hcf-api` e crie o hotspot:

   ```sh
   nmcli device wifi hotspot ifname <interface-wifi> ssid hcf-dev password '<senha com 8+ caracteres>'
   ```

4. Com o `ufw` ativo, libere a entrada e o repasse do hotspot. Sem isso, o celular fica sem internet, o Android manda o tráfego pelos dados móveis e o app não alcança o back:

   ```sh
   sudo ufw allow in on <interface-wifi>
   sudo ufw route allow in on <interface-wifi> out on <interface-cabo>
   ```

5. Nos celulares: conecte ao Wi-Fi `hcf-dev` e instale o APK.

## Problemas comuns

| Sintoma | Causa e solução |
| --- | --- |
| `yarn install` falha com *This package doesn't seem to be present in your lockfile* | Está rodando o Yarn 4. Rode `corepack enable` dentro do projeto e confira se `yarn -v` mostra `1.22.22`. |
| ``A problem occurred starting process 'command 'node''`` no Gradle | Daemon antigo sem o `node` do nvm no `PATH`. Rode com `--no-daemon` ou `./gradlew --stop`. |
| APK aponta para a URL antiga | Faltou limpar `/tmp/metro-*` ou o `--rerun`. Confira com o comando [Conferir a URL](#conferir-a-url-dentro-do-apk). |
| No modo debug, o app continua com a URL antiga | `yarn start --reset-cache`. |
| Login funciona, mas a lista de expedições dá 404 | A `hcf-api` publicada não tem as rotas `/v1/expedicoes`, `/v1/eventos` e `/v1/lembretes` que o app usa. Publique a versão da API que as contém. |
| APK de release não alcança o back no PC (HTTP) | Endereço fora da lista do `network_security_config.xml` de release. Use um dos IPs liberados ou inclua o novo. |
| APK novo não instala por cima do antigo | Chaves de assinatura diferentes (debug × release). Desinstale o app antigo, depois de sincronizar tudo. |
| Build Android sem SDK ou NDK | Confira o `ANDROID_HOME` e os pacotes do [passo 4](#4-android-sdk). Com as licenças aceitas, o Gradle baixa sozinho o que faltar. |

## Licença

Distribuído sob a licença GNU AGPL v3. Veja o arquivo [LICENSE](./LICENSE).
