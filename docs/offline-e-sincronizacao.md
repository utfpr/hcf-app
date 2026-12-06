# Offline e Sincronização

O HCF-APP foi feito para o trabalho de campo, onde quase nunca há internet. **Tudo o que o pesquisador registra fica salvo no aparelho** e só sobe para a API quando ele pede para sincronizar. As telas sempre leem do aparelho; a rede serve apenas para enviar e baixar.

Este documento explica a camada que faz isso funcionar. A tela que o usuário vê está em [sincronizacao.md](./sincronizacao.md).

## Visão geral

```
 Formulários ──► fila (pendencias.json) ──► enviar() ──► API
                                                           │
 Telas ◄── mesclagem ◄── cache (cache/*.json) ◄── baixar() ◄┘
```

- **Fila de pendências:** o que foi criado no aparelho e ainda não subiu (eventos, lembretes e mídias).
- **Cache:** o que veio da API (expedições, detalhes, registros e lembretes).
- **Mesclagem:** as telas mostram cache + fila, sem duplicar o que já subiu e voltou.

## Onde os dados ficam

Tudo fica em arquivos JSON dentro da pasta de documentos do app (`<documentos>/hcf/`), gravados por `JsonFileStore` (`src/libraries/storage/JsonFileStore.ts`):

| Caminho | Conteúdo | Apagado no logout? |
| --- | --- | --- |
| `usuarios/<id>/pendencias.json` | Fila de envio | Sim |
| `usuarios/<id>/cache/*.json` | Expedições, detalhes, registros e lembretes baixados | Sim |
| `usuarios/<id>/midia/` | Cópias das fotos, vídeos e áudios da fila | Sim |
| `usuarios/<id>/rascunhos/*.json` | Rascunhos dos formulários | Sim |
| `taxonomia/familias.json` | Famílias para o autocompletar | Não (é igual para todos) |

Cada arquivo tem a sua fila de operações (duas gravações seguidas não se atropelam), e a gravação é atômica: escreve num `.tmp` e renomeia. Se o app morrer no meio, a leitura recupera o `.tmp`.

A sessão de login (tokens e usuário) fica à parte, no `AsyncStorage`.

## Fila de pendências

Arquivo: `src/features/offline/OfflineStore.ts`

- **Ao salvar** uma coleta, diário, lembrete ou evidência, o app primeiro **copia os arquivos de mídia** para a pasta do app (câmera, gravador e seletor entregam arquivos temporários que o sistema pode apagar) e depois grava o item na fila.
- Cada item ganha um `local_id`, um `client_uuid` e um número `seq`. Até receber o id da API, aparece nas telas com **id negativo** (`-seq`).
- Mídias apontam para o pai pelo `local_id` (`evento_local_id` ou `lembrete_local_id`) até ele ganhar o `remote_id`.
- Status de cada item: `pending` (esperando), `sent` (subiu, esperando voltar na baixa) e `error` (a API recusou).
- **Pendentes** = itens `pending` + `error`. É esse número que aparece no menu e que bloqueia o logout.

## Envio (aparelho → API)

Arquivo: `src/features/sync/SyncService.ts` (`enviar`)

A ordem importa, porque as mídias precisam do id que a API devolve para o pai:

1. **Eventos** (coletas e diários).
2. **Lembretes.**
3. **Mídias**, só quando o pai já tem id na API; senão esperam a próxima vez.

Regras:

- Todo envio leva o `client_uuid`: **reenviar não duplica** no servidor.
- **Recusa da API** (ex.: 400, 403) marca só aquele item como `error`, com a mensagem, e o envio continua. Ele é tentado de novo a cada sincronização.
- **Queda de rede ou sessão vencida** interrompem o lote (`EnvioInterrompidoError`); o que faltou continua `pending`.
- Antes de subir uma mídia, o app confere se o arquivo ainda existe no aparelho.
- O progresso ("Enviando 3 de 12…") é contado no início e atualizado item a item.
- Com filtro de expedição, só sobem os itens daquela expedição (inclusive lembretes criados nela).

## Baixa (API → aparelho)

Arquivo: `src/features/sync/SyncService.ts` (`baixar`)

- Busca **todas as páginas** de expedições e descobre de quais o usuário participa.
- Baixa detalhe e registros das expedições do usuário, das que têm pendência local e das que já tinham detalhe salvo.
- Uma expedição apagada no web **continua visível** se ainda houver algo dela na fila (o envio vai mostrar o erro). Sem pendências, o cache dela é removido.
- Baixa a lista de lembretes.
- Depois de uma baixa bem-sucedida, `limparEnviados()` tira da fila o que já voltou no cache e apaga as cópias locais das mídias enviadas. Um pai `sent` com mídia ainda pendente fica na fila, porque o próximo envio precisa do `remote_id` dele.

## Quando cada coisa acontece

| Gatilho | O que faz | Conexão exigida |
| --- | --- | --- |
| Abrir o app ou voltar a ele | Baixa tudo, inclusive famílias (no máximo a cada 5 minutos) | Wi-Fi |
| Primeiro uso sem Wi-Fi | Baixa o mínimo para não começar vazio | Qualquer |
| Puxar para atualizar (listas) | Baixa; sem conexão, só relê o aparelho | Qualquer |
| **Sincronizar tudo** | Envia tudo, baixa tudo e atualiza famílias | Wi-Fi |
| **Sincronizar expedição** | Envia e baixa só aquela expedição | Wi-Fi |
| **Enviar tudo para o servidor** | Só envia; o que subiu fica `sent` até a próxima baixa | Wi-Fi |
| **Atualizar expedições** | Só baixa | Qualquer |

O app **nunca envia sozinho**: subir dados é sempre uma ação do usuário, e só no Wi-Fi, para não gastar dados móveis com fotos e vídeos. Duas sincronizações não rodam ao mesmo tempo ("Já existe uma sincronização em andamento.").

A orquestração do ciclo enviar → baixar → limpar → taxonomia fica em `src/features/offline/sincronizacao.ts` (`executarSincronizacao`). Todas as gravações do ciclo são silenciosas, e as telas recebem **um único aviso no fim**, inclusive se der erro no meio. Isso evita que a tela pisque a cada item enviado.

## Mesclagem

Arquivo: `src/features/offline/mesclagem.ts` (funções puras, com testes)

- **`mesclarRegistros`:** registros do cache mais os eventos da fila. O que já subiu e voltou (mesmo `client_uuid`) aparece uma vez só. Mídias locais ainda não enviadas são anexadas ao registro certo.
- **Coletas com o mesmo número** são a mesma coleta física, registrada por várias pessoas, e viram **um card só**, como a API faz ao sincronizar. A base é a que já está na API; as evidências de todas ficam juntas, em ordem de captura, e vale a data de captura mais antiga.
- **`proximoNumeroColeta`:** sugere o próximo número da expedição (o maior inteiro já usado + 1; números como "12A" não entram na conta).
- **`mesclarLembretes`:** o mesmo, para lembretes.
- **`piorStatus` / `statusDaExpedicao`:** o card mostra o pior status entre os itens (`error` > `pending` > `synced`).

## Rascunhos e confirmação ao sair

- **`useRascunho`** (`src/features/offline/useRascunho.ts`): salva o formulário no aparelho 500 ms depois da última alteração. Se a tela fechar antes disso, grava na hora. Se o app fechar no meio (bateria, sistema), o preenchimento volta ao reabrir. É apagado ao salvar ou ao tocar em **Descartar**.
- **`RascunhoBanner`:** faixa "Rascunho recuperado" com o link **Descartar**.
- **`useConfirmarSaida`** (`src/features/offline/useConfirmarSaida.ts`): com algo preenchido, voltar (botão, gesto ou botão do Android) abre o diálogo **Sair sem salvar?**, com **Sair** e **Continuar editando**. A mensagem explica que o rascunho fica guardado, mas os anexos só entram na fila depois de salvar. Depois de salvar, a tela sai sem perguntar.

## Sessão expirada

- O `HttpClient` renova o *access token* sozinho com o *refresh token* quando recebe 401.
- Se o servidor recusar a renovação:
  - **sem pendências**, o app volta ao login ("Sessão expirada — Faça login novamente para continuar.");
  - **com pendências**, o usuário **continua logado** para não perder dados. Ao sincronizar, abre o **`ReautenticarModal`** ("Sessão expirada"), com o e-mail travado e só a senha. Ao tocar em **Entrar e sincronizar**, a sincronização interrompida continua de onde parou.
- Sem conexão, a falha na renovação não desloga ninguém.

## Conexão

Arquivo: `src/libraries/network/conexao.ts`

- `useConexao()` devolve `{ online, wifi }` e re-renderiza quando a conexão muda.
- `temInternet()` e `estaNoWifi()` são as versões pontuais, usadas antes de baixar ou enviar.
- Enquanto o Android ainda testa se há internet de verdade, o app considera "online", para não bloquear tudo logo ao abrir.

## Arquivos de apoio

- **`src/features/offline/OfflineContext.tsx`:** `OfflineProvider` e `useOffline()`, com `store`, `pendencias`, `pendentes`, `sincronizando`, `progresso`, `baixando`, `sincronizar()` e `baixar()`.
- **`src/features/offline/types.ts`:** formatos da fila e do cache.
- **`src/features/sync/types.ts`:** `SyncStatus` e `SyncResult`.
- Testes: `mesclagem.test.ts`, `sincronizacao.test.ts`, `useConfirmarSaida.test.tsx`, `SyncService.enviar.test.ts`, `SyncService.baixar.test.ts`.
