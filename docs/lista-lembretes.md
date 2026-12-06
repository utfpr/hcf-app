# Tela de Lista de Lembretes

**Arquivo:** `src/features/lembrete/LembreteListScreen.tsx`

## O que a tela faz

Mostra todos os lembretes de coleta do usuário, de todas as expedições. Um lembrete marca uma planta para coletar numa próxima ida a campo, por exemplo quando ela estiver em floração.

A lista junta os lembretes que já vieram da API com os criados no aparelho que ainda não foram enviados, então funciona sem internet.

## Como usar

1. Abra o menu de navegação e toque em **Todos Lembretes**.
2. Escolha um período nos filtros do topo.
3. Role para baixo: os lembretes aparecem de 10 em 10.
4. Puxe a lista para baixo para buscar novidades no servidor.

## Filtros de período

| Filtro | O que mostra | Ordem |
| --- | --- | --- |
| **Próximos** | Data para voltar a partir de hoje | Do mais próximo ao mais distante |
| **Próximos 7 dias** | De hoje até daqui a 7 dias | Do mais próximo ao mais distante |
| **Vencidos** | Data para voltar até ontem | Do mais recente ao mais antigo |
| **Todos** (padrão) | Todos os lembretes | Por data, crescente |

## Componentes da tela

- **Cabeçalho "Todos Lembretes":** seta para voltar.
- **`OfflineBanner`:** avisa quando o aparelho está sem internet.
- **`FiltroChips`:** os quatro filtros de período.
- **`LembreteCard`:** card de cada lembrete (detalhado abaixo).

### `LembreteCard`

Arquivo: `src/features/lembrete/components/LembreteCard.tsx`. Também é usado na aba **Lembretes** do [detalhe da expedição](./detalhe-expedicao.md).

- Selo **Lembrete #id** ou **Lembrete (no aparelho)**, quando ainda não foi enviado, com o indicador de sincronização (`SyncStatusIndicator`).
- Nome científico (ou a família, se não houver nome).
- **Voltar em: DD/MM/AAAA**, em destaque.
- Descrição, local da coleta e coordenadas GPS (5 casas decimais), quando existem.
- Fotos anexadas numa faixa com rolagem horizontal.

## O que aparece em cada situação

- **Carregando pela primeira vez:** indicador e o texto "Carregando lembretes...".
- **Erro sem nada salvo:** "Não foi possível carregar os lembretes." e **Tentar novamente**.
- **Lista vazia:** mensagem de acordo com o filtro: "Nenhum lembrete a partir de hoje.", "Nenhum lembrete nos próximos 7 dias.", "Nenhum lembrete vencido." ou "Nenhum lembrete encontrado.".

## Arquivos de apoio

- **`src/features/lembrete/hooks/useLembretesInfinite.ts`:** lê os lembretes do aparelho, aplica o filtro e revela de 10 em 10 sem novas requisições. No puxar para atualizar, baixa da API (se houver conexão) ou só relê o aparelho.
- **`src/features/lembrete/hooks/useLembretes.ts`:** versão sem rolagem infinita, usada na aba da expedição.
- **`src/features/lembrete/LembreteListService.ts`** e **`LembreteService.ts`:** chamadas à API de lembretes (usadas pela sincronização).
- **`src/features/lembrete/utils.ts`:** máscara `DD/MM/AAAA`, conversão para `YYYY-MM-DD` e data de hoje.
- **`src/features/offline/mesclagem.ts` (`mesclarLembretes`):** soma o cache e a fila sem duplicar.
