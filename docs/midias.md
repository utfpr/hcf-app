# Mídias (fotos, vídeos, áudios e arquivos)

As evidências de campo podem ter fotos, vídeos, gravações de áudio e outros arquivos. A mesma peça de mídia é usada em três lugares:

| Onde | Tipos aceitos |
| --- | --- |
| [Formulário de evidências](./formulario-evidencias.md) (coleta e diário) | Foto, vídeo, áudio e arquivo |
| Modal **Adicionar evidência** do [detalhe da expedição](./detalhe-expedicao.md) | Foto, vídeo, áudio e arquivo |
| [Formulário de lembrete](./formulario-lembrete.md) | Só fotos (câmera e galeria) |

## Como usar

- **Foto:** abre a câmera para tirar uma foto.
- **Vídeo:** abre a câmera para gravar um vídeo de no máximo **1 minuto**.
- **Áudio:** começa a gravar pelo microfone. Aparece a faixa vermelha **Gravando áudio...** com cronômetro e o botão **Parar**; o próprio botão vira **Parar**.
- **Arquivo** (ou **Galeria**, no lembrete): abre o seletor do sistema e permite escolher vários arquivos de uma vez.

Cada anexo entra numa lista de revisão (`CardMidiasAssociadas` nos formulários) com miniatura, nome e detalhe ("Foto · 1.2 MB", "Áudio · 00:42"). Dá para ouvir o áudio e remover qualquer item antes de salvar. Ao anexar, um aviso confirma que o item foi adicionado à fila ("Foto adicionada à fila", "Áudio (00:42) adicionado à fila"...).

Os anexos **só entram na fila de envio quando o formulário é salvo**. Antes disso, ficam guardados no rascunho do formulário.

## Regras

- **Vídeo até 60 s.** Pela câmera, o limite é aplicado na gravação. Pelo seletor de arquivos, o app mede a duração com um player oculto (`ValidadorVideos`) antes de liberar o salvamento. Mais longo: "O vídeo pode ter no máximo 1 minuto."; sem conseguir medir: "Não foi possível verificar a duração do vídeo. Escolha outro arquivo.".
- **Salvar fica bloqueado** enquanto grava áudio, captura com a câmera ou verifica um vídeo (`busy`).
- **Áudio** é salvo em AAC num contêiner MP4 (`audio/mp4`). Toques repetidos enquanto o gravador liga ou desliga são ignorados, para não criar anexos falsos.
- **Sair da tela** no meio de uma gravação ou reprodução encerra o gravador e o player.
- Arquivos `content://` do seletor são copiados para `file://`, porque a permissão de leitura do sistema expira.

## Mensagens de erro

| Situação | Mensagem |
| --- | --- |
| Câmera negada | Permissão de câmera negada. Habilite o acesso à câmera para capturar fotos e vídeos. |
| Microfone negado | Permissão de microfone negada. Habilite o acesso ao microfone para gravar áudio. |
| Falha na captura | Não foi possível capturar a foto / o vídeo. Tente novamente. |
| Falha ao iniciar a gravação | Não foi possível iniciar a gravação. Verifique o microfone e tente novamente. |
| Falha ao salvar a gravação | Não foi possível salvar a gravação. Tente novamente. |
| Falha no seletor | Não foi possível fazer o upload. Tente novamente. |
| Arquivo ilegível | Não foi possível ler o arquivo *nome*. |

## Exibição das mídias já salvas

- **Selo "Na fila"** (`SeloNaFila`): marca as mídias que ainda estão só no aparelho.
- **Fotos e vídeos** abrem em tela cheia no `EvidenciaViewer`.
- **Áudios** tocam no `AudioPlayer` do card, um por vez.
- A URL de cada arquivo vem de `urlDoArquivo` (`src/features/evento/utils.ts`): caminhos locais (`file://`) são usados como estão; caminhos da API (`/uploads/...`) recebem a origem do servidor tirada do `API_BASE_URL`, sem o prefixo da API.
- O tipo (imagem, áudio, vídeo, outro) é deduzido do `mime_type`.

Os detalhes desses componentes estão em [detalhe-expedicao.md](./detalhe-expedicao.md).

## Envio para a API

As mídias sobem por último na sincronização, em `multipart/form-data`, com tempo limite de 2 minutos por arquivo. Uma mídia só sobe depois que o registro ou lembrete dono dela tem id na API (ver [offline-e-sincronizacao.md](./offline-e-sincronizacao.md#envio-aparelho--api)).

## Arquivos

- **`src/features/evento/hooks/useMultimidia.ts`:** estado e ações (capturar, gravar, escolher, remover, validar vídeo) e os textos de anexo. A opção `apenasFotos` restringe aos tipos do lembrete.
- **`src/features/evento/components/Multimidia.tsx`:** `BotoesMidia` (barra de botões e faixa de gravação), `ListaAnexos` (lista de revisão), `ValidadorVideos` e `Multimidia` (tudo junto, usado no modal).
- **`src/features/evento/components/RodapeAcoes.tsx`:** rodapé fixo dos formulários, com os botões de mídia compactos, a mensagem de erro e o botão salvar. Some quando o teclado abre, a não ser durante uma gravação (`useTeclado`).
- **`src/features/evidenceForm/CardMidiasAssociadas.tsx`:** card "Mídias associadas (n)" ou "Fotos associadas (n)"; some quando não há anexos.
- **`src/features/sync/components/SeloNaFila.tsx`:** selo "Na fila".
- **`patches/react-native-audio-recorder-player+3.5.3.patch`:** correção aplicada pelo `patch-package` no `postinstall` à biblioteca de gravação.
