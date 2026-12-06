# Taxonomia (famílias botânicas)

O app ajuda a preencher a **família** da planta com sugestões vindas da base do herbário. As famílias são baixadas para o aparelho, então as sugestões funcionam sem internet.

## Onde aparece

- Campo **Família** do [formulário de evidências](./formulario-evidencias.md) (coleta).
- Campo **Família** do [formulário de lembrete](./formulario-lembrete.md).
- Botão **Sincronizar dados taxonômicos** e a contagem de famílias na tela de [Sincronização](./sincronizacao.md).

## Como o campo funciona (`FamiliaInput`)

Arquivo: `src/features/taxonomia/components/FamiliaInput.tsx`

1. O usuário digita no campo "Digite o nome da família".
2. Com menos de 2 letras, a lista mostra "Digite ao menos 2 letras para buscar.".
3. A partir de 2 letras, e 300 ms depois de parar de digitar, aparecem até 10 sugestões. As que **começam** com o termo vêm primeiro. A busca ignora maiúsculas e acentos.
4. Tocar numa sugestão preenche o campo.

**O valor é sempre o texto digitado.** A sugestão só ajuda a preencher: dá para registrar uma família que não está na base, ou sem conexão, porque a ficha de campo guarda texto livre e a determinação é provisória. Quando não há sugestão, a lista mostra "Nenhuma família encontrada. O nome digitado será salvo assim mesmo." (ou, em caso de erro, "Não foi possível buscar as famílias. O nome digitado será salvo assim mesmo.").

## De onde vêm as famílias

- **Importação para o aparelho:** todas as famílias de `GET /familias` são baixadas em páginas de 500 e substituem as anteriores em `taxonomia/familias.json`.
- **Quando importa:** sozinho, ao abrir o app no Wi-Fi; em **Sincronizar tudo**; ou no botão **Sincronizar dados taxonômicos** (qualquer conexão). Sem conexão: "Sem conexão: conecte-se para importar os dados taxonômicos.".
- **Antes da primeira importação**, a busca consulta a API diretamente (filtro por trecho do nome).
- As famílias são **iguais para todos os usuários**: ficam fora da pasta do usuário, **não são apagadas no logout** e não bloqueiam a saída.
- Uma falha ao importar famílias não derruba o resto da sincronização.

## Arquivos

- **`src/features/taxonomia/FamiliaService.ts`:** chamadas à API (`buscar` para sugestões, `baixarTodas` para importar).
- **`src/features/taxonomia/TaxonomiaStore.ts`:** leitura e gravação das famílias no aparelho e `buscarFamilias` (busca local com o mesmo critério da API, ignorando acentos).
- **`src/features/taxonomia/hooks/useBuscaFamilias.ts`:** busca com espera de digitação; usa o aparelho e, sem importação, a API.
- **`src/features/taxonomia/hooks/useTaxonomia.ts`:** total de famílias, data da última importação e a ação `importar()`.
- **`src/features/taxonomia/types.ts`:** formato da rota legada `/familias` (`metadados`/`resultado`).
