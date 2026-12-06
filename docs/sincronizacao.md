# Tela de Sincronização

**Arquivo:** `src/features/sync/SyncScreen.tsx` (rota `Synchronization`)

## O que a tela faz

Centraliza o envio para o servidor de tudo o que foi registrado no aparelho e a baixa do que mudou na API. Mostra quando foi a última sincronização, se há Wi-Fi, quantos itens esperam envio e quais itens a API recusou.

Para entender a fila, o rascunho e as regras de Wi-Fi por trás desta tela, veja [offline-e-sincronizacao.md](./offline-e-sincronizacao.md).

## Como usar

1. Abra o menu de navegação e toque em **Sincronização**. O item do menu mostra quantas alterações ainda não foram enviadas.
2. Confira o estado da conexão e os itens pendentes.
3. Escolha uma das ações:
   - **Sincronizar tudo** (botão fixo no rodapé): envia tudo e baixa tudo de novo, inclusive as famílias.
   - **Sincronizar expedição:** envia e baixa só a expedição escolhida no cartão **Expedição a sincronizar**.
   - **Enviar tudo para o servidor:** só envia, sem baixar.
   - **Atualizar expedições:** só baixa expedições, registros e lembretes.
   - **Sincronizar dados taxonômicos:** baixa a lista de famílias para o autocompletar.
4. Ao terminar, um aviso no topo informa o resultado.

## Componentes da tela

| Componente | Função |
| --- | --- |
| Cabeçalho | Botão **X** para fechar e o nome do usuário. |
| Título e explicação | "Sincronize seus dados", com um resumo de como o app guarda e envia os dados. |
| Última sincronização | Data e hora da última sincronização completa (`dd/mm/aaaa às hh:mm`), ou "Nunca". |
| Estado do Wi-Fi | "Conectado ao Wi-Fi" ou "Sem Wi-Fi: conecte-se para sincronizar". |
| Pendências | "Nada pendente: ...", "n item(ns) aguardando envio." ou, durante o envio, "Enviando 3 de 12…". |
| Quadro de erros | "Itens recusados pela API (n)", com o nome e o motivo de cada item. Eles são tentados de novo a cada sincronização. |
| Cartão **Expedição a sincronizar** | Mostra a expedição alvo e abre o modal **Escolha a expedição**. Sem escolha, usa a primeira em andamento ou a próxima planejada. |
| Modal **Escolha a expedição** | Lista as expedições do aparelho em **Em andamento**, **Planejadas** e **Finalizadas**, com um visto na selecionada. |
| Informação de taxonomia | "n famílias no aparelho (atualizado em ...)" ou "Dados taxonômicos ainda não importados". |

### `SyncStatusIndicator`

Arquivo: `src/features/sync/components/SyncStatusIndicator.tsx`

Pílula com ícone usada nos cards de expedição, registro e lembrete:

| Status | Rótulo | Cor |
| --- | --- | --- |
| `synced` | Sincronizado (check duplo) | Verde |
| `pending` | Pendente | Amarelo |
| `syncing` | Sincronizando | Azul |
| `error` | Erro | Vermelho |

Por padrão mostra só o ícone; com `showLabel`, também o texto. O rótulo é lido por leitores de tela ("Status de sincronização: ...").

### `SeloNaFila`

Arquivo: `src/features/sync/components/SeloNaFila.tsx`

Selo amarelo com relógio para arquivos que estão só no aparelho: "Na fila · enviado ao sincronizar" ou, na versão compacta (miniaturas), apenas "Na fila".

## Quando cada botão fica disponível

| Ação | Exige | Observação |
| --- | --- | --- |
| Sincronizar tudo | Wi-Fi | |
| Sincronizar expedição | Wi-Fi e uma expedição escolhida | |
| Enviar tudo para o servidor | Wi-Fi e ao menos 1 pendência | |
| Atualizar expedições | Qualquer conexão | |
| Sincronizar dados taxonômicos | Qualquer conexão | |

Enquanto uma ação roda, todas as outras ficam desabilitadas.

## Mensagens de resultado

- Sucesso: "Todos os dados foram sincronizados com sucesso.", "Os registros da expedição foram sincronizados.", "Tudo o que estava no aparelho foi enviado para o servidor.", "Expedições, registros e lembretes atualizados no aparelho." ou "Famílias atualizadas no aparelho.".
- Falha: o motivo devolvido pela sincronização, por exemplo "Conecte-se a uma rede Wi-Fi para sincronizar.", "n item(ns) não foram aceitos pela API. Veja os erros na tela de Sincronização." ou "Já existe uma sincronização em andamento.".
- Sessão expirada: abre o modal **Sessão expirada** pedindo a senha (ver [offline-e-sincronizacao.md](./offline-e-sincronizacao.md#sessão-expirada)).

## Arquivos de apoio

- **`src/features/sync/hooks/useSync.ts`:** formata a última sincronização e o texto de progresso.
- **`src/features/sync/SyncService.ts`:** envio, baixa e limpeza da fila.
- **`src/features/offline/OfflineContext.tsx`:** `sincronizar`, `baixar`, pendências e regras de Wi-Fi.
- **`src/features/home/hooks/useHomeExpeditions.ts`:** lista as expedições do modal de escolha.
- **`src/features/taxonomia/hooks/useTaxonomia.ts`:** importação das famílias.
