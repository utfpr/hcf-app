# Tela de Detalhe da Expedição

**Arquivo:** `src/features/expeditionDetail/ExpeditionDetailScreen.tsx`

## O que a tela faz

Reúne tudo sobre uma expedição: nome, período, status, equipe, os registros de campo (coletas e diários com suas mídias) e os lembretes criados nela. É daqui que o pesquisador cria novas coletas, diários e lembretes e anexa evidências a registros que já existem.

A tela funciona sem internet: mostra o que está salvo no aparelho somado ao que ainda está na fila de envio.

## Como usar

1. Abra uma expedição pela tela **Início** ou pela lista de **Expedições**.
2. Confira período, status e equipe no topo.
3. Use as abas **Registros** e **Lembretes** para alternar o conteúdo.
4. Na aba **Registros**, filtre por **Todos**, **Coletas** ou **Diários** e busque por nome científico, família, número da coleta ou observações.
5. Toque em uma foto ou vídeo para abrir em tela cheia; áudios tocam no próprio card.
6. Toque em **Adicionar evidência** num registro para anexar mais mídias a ele.
7. Toque no botão **+** (canto inferior direito) e escolha **Coleta**, **Diário** ou **Lembrete**.
8. Toque em **Sincronizar expedição** para enviar e baixar só o que é desta expedição.
9. Puxe a tela para baixo para recarregar expedição, registros e lembretes.

## Componentes da tela

| Componente | Função |
| --- | --- |
| Cabeçalho "Detalhes da Expedição" | Seta para voltar à tela anterior. |
| `OfflineBanner` | Avisa que o aparelho está sem internet. |
| Nome, período e status | Nome da expedição (ou "Expedição #id"), datas de início e fim e status calculado pelas datas. |
| Equipe | Etiquetas com o nome de cada participante, ou "Nenhum participante cadastrado." |
| Aviso de permissão | "Somente participantes podem registrar eventos", para o expedicionário que não está na equipe. |
| Botão **Sincronizar expedição** | Envia as pendências desta expedição e baixa as novidades; durante o envio mostra o progresso ("Enviando 3 de 12…"). |
| Abas **Registros (n)** / **Lembretes (n)** | Alternam a lista exibida, com a contagem de cada uma. |
| `FiltroChips` + `CampoBusca` | Filtro por tipo e busca textual, só quando há registros. |
| `RegistroCard` | Card de uma coleta ou diário (detalhado abaixo). |
| `LembreteCard` | Card de lembrete (ver [lista-lembretes.md](./lista-lembretes.md)). |
| Botão **+** e menu flutuante | Abre o menu com **Coleta**, **Diário** e **Lembrete**. |
| `EvidenciaViewer` | Modal em tela cheia para fotos e vídeos. |
| `AdicionarEvidenciaModal` | Modal para anexar mídias a um registro existente. |

### `RegistroCard`

Arquivo: `src/features/expeditionDetail/components/RegistroCard.tsx`

- Selo do tipo: **Coleta Nº x** (ou só **Coleta**) em verde, ou **Diário** em azul, com o indicador de sincronização ao lado.
- Nas coletas: nome científico e família.
- Observações de campo.
- Fotos em miniatura (toque abre em tela cheia), áudios com player embutido e vídeos ou outros arquivos em linhas que abrem no visualizador.
- Selo **Na fila** nas mídias que ainda estão só no aparelho.
- Botão **Adicionar evidência**, desabilitado para quem não pode registrar.
- Rodapé com data e hora da captura e as coordenadas GPS, quando existem.

Coletas com o mesmo número (feitas por pessoas diferentes) aparecem como **um card só**, com as evidências de todas juntas (ver [offline-e-sincronizacao.md](./offline-e-sincronizacao.md#mesclagem)).

### `AudioPlayer`

Arquivo: `src/features/expeditionDetail/components/AudioPlayer.tsx`

Player compacto com play/pause, barra de progresso (toque na barra para pular para um ponto) e tempo `m:ss`. **Só um áudio toca por vez**: começar outro, abrir uma foto ou vídeo, abrir um formulário ou o modal de evidência para o que está tocando. Se o arquivo falhar, mostra "Não foi possível tocar o áudio.", e tocar de novo tenta recarregar.

### `EvidenciaViewer`

Arquivo: `src/features/expeditionDetail/components/EvidenciaViewer.tsx`

Mostra a foto ajustada à tela ou o vídeo com os controles nativos. Para outros tipos de arquivo, exibe "Tipo de arquivo sem visualização (mime)"; se não conseguir abrir, "Não foi possível abrir este arquivo.".

### `AdicionarEvidenciaModal`

Arquivo: `src/features/expeditionDetail/components/AdicionarEvidenciaModal.tsx`

Mostra o título "Adicionar evidência" com o nome científico da coleta (ou "Diário") e reaproveita os botões de mídia de [midias.md](./midias.md). O botão **Salvar evidências (n)** grava as mídias na fila do aparelho; elas sobem na próxima sincronização. Se a gravação falhar: "Não foi possível salvar as evidências no aparelho. Tente novamente."

## Regras de permissão e status

- **Expedição finalizada:** o botão **+** some. Os registros existentes continuam recebendo evidências, e **Sincronizar expedição** continua disponível.
- **Expedicionário fora da equipe:** só visualiza. O **+** fica desabilitado, os botões **Adicionar evidência** também, e aparece o aviso de permissão. A regra fica em `src/features/expedition/permissoes.ts` e antecipa o HTTP 403 que a API devolveria. Os demais perfis não são bloqueados.

## O que aparece em cada situação

- **Carregando sem nada salvo:** indicador de carregamento.
- **Erro sem nada salvo:** "Não foi possível carregar a expedição." e **Tentar novamente**.
- **Expedição inexistente:** "Expedição não encontrada."
- **Sem registros:** "Nenhum registro ainda. Use o botão + para adicionar uma coleta ou diário." (ou "Nenhum registro nesta expedição." se estiver finalizada ou o usuário não puder registrar).
- **Busca ou filtro sem resultado:** "Nenhum registro com esse filtro."
- **Sem lembretes:** "Nenhum lembrete criado nesta expedição. Use o botão + para criar um lembrete." (sem a segunda frase para quem não pode registrar).
- **Erro nos registros ou lembretes:** mensagem própria de cada aba e o link **Tentar novamente**.

## Arquivos de apoio

- **`src/features/expedition/hooks/useExpedition.ts`:** detalhes da expedição (equipe, rotas, locais de coleta).
- **`src/features/evento/hooks/useRegistrosExpedicao.ts`:** registros do cache somados aos da fila offline (`mesclarRegistros`).
- **`src/features/lembrete/hooks/useLembretes.ts`:** lembretes da expedição (até 100, sem paginação).
- **`src/features/evento/hooks/useAdicionarEvidencias.ts`:** grava novas evidências de um registro na fila.
- **`src/features/expedition/permissoes.ts`:** `podeRegistrarNaExpedicao` e o texto do aviso.
- **`src/features/evento/utils.ts`:** monta a URL de cada arquivo e classifica a mídia (imagem, áudio, vídeo, outro).
