# Tela Início

**Arquivo:** `src/features/home/HomeScreen.tsx`

## O que a tela faz

É a primeira tela depois do login. Mostra as expedições de que o usuário participa, separadas em três grupos:

- **Expedições Ativas:** acontecendo hoje (a data de hoje está entre o início e o fim).
- **Expedições Futuras:** ainda não começaram.
- **Histórico de Expedições:** já terminaram.

Os dados vêm do que está salvo no aparelho, então a tela funciona sem internet. Se o app ficar aberto de um dia para o outro, uma expedição que terminou ontem passa sozinha para o histórico.

## Como usar

1. Toque em uma expedição para abrir os detalhes.
2. Toque em **Ver todas** para abrir a lista completa, com busca e filtros (ver [lista-expedicoes.md](./lista-expedicoes.md)).
3. Toque em **Expedições Futuras** ou **Histórico de Expedições** para abrir ou fechar a seção.
4. Puxe a tela para baixo para buscar novidades no servidor.
5. Use o botão de menu (três barras, no canto superior esquerdo) para ir a outras telas.

## Componentes da tela

- **Botão de menu e nome do usuário:** cabeçalho; o botão abre o `NavigationMenu` (ver [navegacao.md](./navegacao.md)).
- **Aviso de sem internet (`OfflineBanner`):** faixa amarela que aparece só quando o aparelho está offline.
- **`ActiveExpeditionsList`:** grade de duas colunas com as expedições ativas.
- **`CollapsibleExpeditionSection`:** seção que abre e fecha (começa fechada), usada para futuras e histórico.
- **`ExpeditionCard`:** card com nome (até 2 linhas), data de início, "Cidade – UF", selo de status (**Em andamento**, **Planejada** ou **Finalizada**, cada um com sua cor) e o indicador de sincronização (`SyncStatusIndicator`), que mostra se a expedição tem algo ainda não enviado.

## Ordem das expedições

- **Ativas:** da que começou primeiro para a mais recente.
- **Futuras:** da mais próxima para a mais distante.
- **Histórico:** da que terminou mais recentemente para a mais antiga.

Sem descrição cadastrada, o card mostra "Expedição #id". Sem cidade, mostra "Local não informado".

## O que aparece em cada situação

- **Carregando pela primeira vez:** indicador de carregamento no lugar da grade.
- **Nenhuma ativa:** "Nenhuma expedição ativa no momento."
- **Seção aberta e vazia:** "Nenhuma expedição planejada." ou "Nenhuma expedição finalizada."
- **Erro ao carregar:** caixa com "Sem conexão com o servidor. Verifique sua internet." (falha de rede) ou "Não foi possível carregar as expedições.", e o link **Tentar novamente**.

## Como a atualização funciona

- **Puxar para baixo:** se houver conexão, baixa as novidades da API; sem conexão, só relê o que está no aparelho.
- **Voltar ao app** (de segundo plano): relê o aparelho.
- **Download automático:** ao abrir o app no Wi-Fi, o `OfflineProvider` baixa os dados sozinho (ver [offline-e-sincronizacao.md](./offline-e-sincronizacao.md)).

## Arquivos de apoio

- **`src/features/home/hooks/useHomeExpeditions.ts`:** lê as expedições do aparelho, filtra as do usuário, separa nos três grupos e controla o puxar para atualizar. Também é usado pela tela de Sincronização.
- **`src/features/home/mapExpeditions.ts`:** funções puras que formatam datas e local e decidem o status de cada expedição. As datas são comparadas como texto `YYYY-MM-DD`, sem fuso horário.
- **`src/features/home/types.ts`:** formato do card (`Expedition`) e dos status.
- **`src/features/offline/mesclagem.ts` (`statusDaExpedicao`):** calcula o indicador de sincronização de cada card.
