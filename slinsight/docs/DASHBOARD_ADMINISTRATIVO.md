# Dashboard administrativo — item 11

O menu **Indicadores e pontos** reúne os cartões, os gráficos e o mapa exato. O acesso continua restrito a administradores, tanto na interface quanto na API.

## Consulta e filtros

Escolha as datas de registro e clique em **Consultar período**. O primeiro e o último dia são incluídos, no horário de Brasília. Categoria, status e município filtram o mesmo conjunto de dados em todos os cartões, gráficos, pontos e lista do mapa. A paginação da fila administrativa não limita esses totais.

Editar as datas não altera os resultados até confirmar a consulta. O painel mantém visível o período efetivamente consultado. Ao voltar do detalhe, preserva os filtros e a câmera do mapa; uma alteração de status atualiza os pontos e recalcula os gráficos.

## Cartões

| Cartão | Cálculo |
| --- | --- |
| Total de ocorrências | Todos os registros do período e filtros selecionados |
| Pendentes | Abertas + em análise + em andamento |
| Resolvidas | Registros com status Resolvida |
| Taxa de resolução | Resolvidas ÷ total filtrado × 100, incluindo canceladas no denominador |

Sem resultados, os cartões mostram zero e a taxa mostra 0%, sem divisão por zero.

## Gráficos

- **Distribuição por status:** gráfico de rosca com legenda, quantidades e percentuais para os cinco status, inclusive os que estão zerados.
- **Ocorrências por categoria:** barras ordenadas pela quantidade; empates seguem o nome em português. Os valores estão visíveis em texto. O comprimento é proporcional ao maior valor da lista.
- **Evolução dos registros:** novas ocorrências pela data de criação, não a quantidade de mudanças de status nem a data de resolução. Os intervalos vazios têm valor zero.
- **Ocorrências por município:** barras com os mesmos critérios de contagem e ordenação das categorias.

O gráfico temporal se adapta ao período para manter a leitura: até 31 dias, agrupa por dia; até 180 dias, por semanas de sete dias a partir do início consultado; até 1.096 dias, por mês; depois, por ano ou blocos de anos. Há no máximo 36 grupos. O primeiro e o último intervalo são limitados às datas consultadas.

**Ver dados da evolução em tabela** disponibiliza os intervalos exatos e seus totais para teclado, leitores de tela e conferência. A legenda e os valores dos demais gráficos são listas de texto, sem depender da cor. O layout organiza os cartões em duas colunas no celular e empilha os gráficos.

Se uma resposta não trouxer datas válidas, a tela informa que não consegue montar a evolução, em vez de apresentar uma série incorreta com zero. A API deve ser reiniciada/recompilada após esta atualização para fornecer o novo campo.

## Integração

A consulta existente `GET /ocorrencias/administracao/pontos?inicio=...&fim=...` passou a incluir `criadoEm` (Instant ISO 8601), junto aos campos já existentes. O DTO, a projeção JPQL, o tipo TypeScript e o adaptador da demonstração foram atualizados juntos. Não foi criada migration nem consulta adicional por ocorrência.

Os cálculos estão em `frontend/src/utils/indicadores.ts`; a apresentação, em `frontend/src/components/ResumoIndicadores.tsx`. Não foi acrescentada dependência de biblioteca de gráficos: a rosca e a série usam SVG e as barras usam CSS. A consulta continua carregando todos os pontos do período em memória, como antes.

## Conferência na demonstração

Com o conjunto inicial reiniciado, consulte o mês atual e o anterior. O esperado é **20 ocorrências, 12 pendentes, quatro resolvidas e taxa de 20%**. Há quatro ocorrências em cada status e cinco em cada município. No mês atual são 12 registros; os oito restantes foram criados no mês anterior.

Para abrir a versão estática, em `frontend`:

```powershell
npm run build:demo
npm run preview
```

## Verificação

```powershell
npm run test:indicadores
npm run test:demo:unit
npm run test:e2e:check
npm run lint
npm run test:demo
npm run test:e2e
```

A suíte de cálculos verifica totais, filtros, cancelamentos no denominador, intervalos vazios, limites de dia em Brasília e períodos longos. Os testes da demonstração verificam cartões, distribuições, soma da tabela temporal, consultas vazias, retorno após alteração de status e ausência de rolagem horizontal em desktop/celular. O cenário gera uma captura `dashboard.png` por viewport e a anexa ao relatório Playwright.

A regressão com API/PostgreSQL reais descartáveis confere também os cartões contra o atendimento concluído na interface. O backend verifica a serialização de `criadoEm`, limites inclusivos de datas, acesso administrativo e todos os registros além da primeira página. Na raiz, execute também `.\mvnw.cmd verify`.
