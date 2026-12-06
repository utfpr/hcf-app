# Tela de Formulário de Lembrete

**Arquivo:** `src/features/reminderForm/reminderForm.tsx` (componente `LembreteForm`, rota `Reminders`)

## O que a tela faz

Cria um **Lembrete de Coleta**: marca uma planta que deve ser coletada numa próxima expedição, quando estiver pronta (floração, frutificação...). O lembrete guarda o local, a data para voltar, os dados da planta, coordenadas opcionais e fotos.

Como os outros formulários, salva no aparelho: o lembrete entra na fila e sobe para a API na próxima sincronização.

## Como usar

1. Abra uma expedição, toque no botão **+** e escolha **Lembrete**.
2. Preencha a **Família** (com sugestões) e o **Nome científico**, se souber.
3. Escolha o **Local da coleta \*** na lista de locais das rotas da expedição.
4. Escreva uma **Descrição**, se quiser (ex.: "Voltar na floração, 300 m após a ponte").
5. Toque em **Registrar coordenadas atuais** para gravar a posição do GPS no lembrete.
6. Informe a **Data para voltar \***, digitando `DD/MM/AAAA` ou escolhendo no calendário.
7. Se quiser, preencha o card **Detalhes da planta** e anexe fotos (câmera ou galeria).
8. Toque em **Salvar Lembrete**.

Depois de salvar, aparece o aviso "Lembrete salvo" ("Vamos lembrar de voltar em DD/MM/AAAA...") e o app volta ao detalhe da expedição.

## Componentes da tela

| Componente | Função |
| --- | --- |
| Cabeçalho "Lembrete de Coleta" | Seta para voltar; com algo não salvo, pede confirmação. |
| `OfflineBanner` | Avisa que o aparelho está sem internet. |
| "Para uma próxima expedição" + `LocalizacaoChip` | Contexto do lembrete e estado do GPS. |
| `RascunhoBanner` | "Rascunho recuperado", com a opção **Descartar**. |
| `FamiliaInput` | Família com sugestões (ver [taxonomia.md](./taxonomia.md)). |
| Seletor de local | Lista os locais de coleta das rotas da expedição. |
| Botão de coordenadas | Grava a posição atual; o texto muda para "Coordenadas: ... (toque para atualizar)", "Obtendo posição…" ou "Sem GPS — toque para tentar". |
| `CampoData` | Data com máscara e calendário nativo; não permite datas passadas no calendário. |
| `CardFicha` "Detalhes da planta" | Demais campos da ficha botânica (os mesmos da coleta, menos o nome científico). |
| `CardMidiasAssociadas` | "Fotos associadas (n)" para revisar as fotos antes de salvar. |
| `RodapeAcoes` | Botões de foto e galeria, mensagem de erro e **Salvar Lembrete**. |

## Validações e mensagens

| Situação | Mensagem |
| --- | --- |
| Local vazio | Selecione o local da coleta. |
| Data incompleta ou inexistente (ex.: 30/02) | Informe uma data válida no formato DD/MM/AAAA. |
| Data no passado | A data para voltar não pode estar no passado. |
| Lista de locais não carregou | Não foi possível carregar os locais da expedição. |
| Expedição sem locais nas rotas | Nenhum local vinculado às rotas desta expedição. |
| Falha ao gravar | Mensagem do erro ou "Não foi possível salvar o lembrete. Tente novamente." |

## Comportamentos importantes

- **Só fotos:** lembretes não aceitam vídeo nem áudio. A galeria abre apenas imagens.
- **Rascunho automático:** o que foi preenchido (inclusive as fotos) é salvo no aparelho enquanto se digita e volta ao reabrir o formulário. Rascunhos antigos com vídeo ou áudio perdem esses anexos ao serem restaurados.
- **Confirmação ao sair:** com algo preenchido, voltar abre o diálogo "Sair sem salvar?" (ver [offline-e-sincronizacao.md](./offline-e-sincronizacao.md#rascunhos-e-confirmação-ao-sair)).
- **Expedição vinculada:** o lembrete leva o `expedicao_id` de onde foi aberto, por isso aparece na aba **Lembretes** daquela expedição.
- **Modo avulso:** o componente também aceita ser aberto sem expedição; nesse caso o local vira um campo de texto livre ("Informe o local da coleta."). Hoje nenhuma tela abre o formulário dessa forma.
- O botão **Salvar** fica indisponível enquanto salva ou enquanto uma foto está sendo capturada ou processada.

## Arquivos de apoio

- **`src/features/reminderForm/styles.ts`:** estilos próprios do lembrete.
- **`src/features/lembrete/hooks/useCriarLembrete.ts`:** grava o lembrete e as fotos na fila do aparelho e atualiza as listas de lembretes.
- **`src/features/lembrete/utils.ts`:** conversão de `DD/MM/AAAA` para `YYYY-MM-DD` e data de hoje.
- **`src/features/evento/fichaCampos.ts`:** campos da ficha botânica e conversão para o formato da API.
- **`src/features/offline/useRascunho.ts`** e **`useConfirmarSaida.ts`:** rascunho e confirmação ao sair.
- **`src/navigation/AppNavigator.tsx` (`RemindersScreen`):** passa ao formulário o id da expedição de onde ele foi aberto.
