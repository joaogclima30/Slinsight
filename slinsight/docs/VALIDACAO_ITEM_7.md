# Validação integrada do item 7

Data: 14/12/2026. Resultado: aprovado nos cenários abaixo, após duas correções no frontend.

## Ambiente e escopo

A interface compilada foi usada no Chrome com uma instância real do Spring Boot na porta 8081, via proxy local na porta 5179. O PostgreSQL 17 foi criado exclusivamente para esta validação, com banco slinsight_test, migrations reais e dados fictícios. A API e o banco de desenvolvimento não foram alterados.

ViaCEP e Nominatim foram simulados em um servidor local. As requisições de cadastro, autenticação, localização, ocorrência, categoria, status, histórico e indicadores passaram pela API real. As contas fictícias foram cadastradas pela API; o administrador inicial e as alterações de perfil para simular promoção/rebaixamento foram preparados somente no banco descartável.

A revisão conjunta conferiu os contratos dos serviços do frontend, a atualização de sessão, privacidade, CSRF, regras de status, categorias, idempotência e o tratamento de falhas. A suíte HTTP existente complementou o percurso pelo navegador. Os documentos antigos de validação continuam sendo registros históricos.

## Percurso e cenários

| Cenário | Resultado observado |
|---|---|
| Cadastro e login do cidadão | Cadastro público criou cidadão; sessão e CSRF funcionaram. |
| Registro de ocorrência | Endereço foi confirmado no mapa; ocorrência #1 começou aberta com histórico inicial. |
| Atendimento administrativo | #1 percorreu ABERTA → EM_ANALISE → EM_ANDAMENTO → RESOLVIDA; observações foram gravadas. |
| Acompanhamento pelo cidadão | O autor viu o estado resolvido e os quatro eventos do histórico. |
| Indicadores | A consulta exibiu uma ocorrência resolvida após o atendimento. |
| Categoria desativada | Saiu das opções de novo registro; a ocorrência existente continuou legível. |
| Categoria desativada durante o preenchimento | Após o 409, o formulário passou a remover a categoria rejeitada, liberar a escolha e preservar os dados. O envio com outra categoria criou #2. |
| Mudança de perfil na mesma sessão | Promoção mostrou o menu administrativo sem novo login; rebaixamento removeu as telas administrativas e voltou à lista pessoal. |
| Sessão encerrada em outra aba | A aba anterior retornou ao login com mensagem de sessão expirada. |
| Endereço sem resultado | A interface apresentou a ausência de rua e não selecionou ponto. |
| Número não localizado | A interface mostrou o aviso antes da confirmação do resultado. |
| Reenvio após perda da resposta | A primeira resposta de criação foi descartada depois de HTTP 201 da API. O reenvio recebeu o mesmo ID 3, com a mesma chave de idempotência e SHA-256 do corpo. Houve somente uma ocorrência com esse título no banco. |
| Percurso após as correções | Em largura de 390 px, o administrador colocou #3 em análise e o cidadão viu a observação no histórico, sem rolagem horizontal. |

A conferência final no banco descartável encontrou três ocorrências: #1 resolvida com quatro eventos, #2 aberta com um evento e #3 em análise com dois eventos. As rejeições e o reenvio não criaram ocorrências duplicadas.

## Privacidade e regras por HTTP

Foram executadas outras 13 verificações na API isolada:

- Outro cidadão recebeu 403 para detalhe, histórico, localização, cadastro do autor e listagem filtrada pelo autor alheio.
- Cidadão recebeu 403 para os dois mapas administrativos e para alteração de status.
- Administrador sem CSRF recebeu 403 ao tentar alterar status.
- Reabertura de ocorrência resolvida recebeu 409 e preservou os quatro registros de histórico.
- Consulta anônima de detalhe recebeu 401; página negativa recebeu 400.

## Geolocalização imprecisa

Uma página temporária compilou o componente real MapaLocalizacao com navigator.geolocation simulado, sem acessar o GPS do computador. Após o período real de observação de 15 segundos, uma precisão de 5.000 metros apareceu como estimativa e não acionou seleção automática. O ponto só foi escolhido após a ação manual de selecionar o centro.

O formulário atual usa busca postal e geocodificação, com geolocalização desabilitada nessa tela. Este cenário avaliou o componente isoladamente e não representa teste com GPS físico.

## Correções aplicadas

1. O frontend agora revalida o cadastro autenticado após respostas de operações protegidas e ao voltar à aba. As consultas são agrupadas; o próprio endpoint de cadastro atual não dispara outra revalidação. Mudança de perfil limpa a tela anterior e ajusta o menu. Sessão encerrada retorna ao login. Falhas de rede nessa conferência não repetem escritas.
2. O conflito específico de categoria inativa libera o formulário e atualiza as opções. Falhas de conexão ou respostas de resultado incerto continuam preservando a operação e sua chave de idempotência, como confirmado pelo reenvio real.

Nenhuma alteração nas regras, migrations ou permissões do backend foi necessária nesta etapa.

## Verificações do projeto

- Na raiz da aplicação: .\mvnw.cmd verify — 442 testes, zero falhas, erros ou ignorados.
- No frontend: npm run lint — aprovado.
- No frontend: npm run build — aprovado.
- git diff --check — aprovado nos arquivos revisados.

A validação usou dados fictícios, provedores de endereço simulados e emulação de largura no Chrome. Não incluiu aparelho físico, leitor de tela, produção, HTTPS ou domínios públicos. A automação persistente dos fluxos da interface continua sendo o item 8.

As abas e serviços temporários foram encerrados ao concluir a validação; o PostgreSQL descartável foi removido. Os comandos da revisão e artefatos temporários não foram adicionados como funcionalidade da aplicação.
