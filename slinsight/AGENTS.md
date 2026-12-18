# API SL Insight

O SL Insight permite registrar e acompanhar ocorrências urbanas em São Luís, São José de Ribamar, Paço do Lumiar e Raposa, no Maranhão. O backend também oferece uma consulta regional agregada para o mapa.

O código está em `E:\estudoSpring\slinsight\slinsight`. A pasta `C:\Users\fcgam\Documents\ChatGPT\API SL Insight` é a pasta do chat no Codex e guarda arquivos de apoio. Para verificar o estado atual, consulte o código e os testes na raiz real do projeto.

## Estrutura e convenções

- Backend com Java 21, Spring Boot 4.1.2, Maven Wrapper, Spring Security, JPA, PostgreSQL e Flyway.
- Pacote base `io.github.joaogclima30.slinsight`. Os domínios são `usuario`, `categoria`, `localizacao`, `ocorrencia` e `historico`. Preserve a separação entre controllers, serviços, DTOs, modelos e repositórios. `config`, `exception` e `common.dto` concentram componentes compartilhados. Geocodificação e contornos ficam em `localizacao.geocodificacao` e `localizacao.geo`. A agregação do mapa fica em `ocorrencia.mapa`.
- Frontend React, TypeScript, Vite e Leaflet. A pasta `E:\estudoSpring\slinsight\slinsight\frontend\src` separa `components` de `services`. Em desenvolvimento, o Vite encaminha `/api` ao backend.
- Siga os nomes em português usados pelo domínio. Preserve contratos de API, validações e respostas de erro existentes. Evolua o banco por novas migrations do Flyway e mantenha a validação do esquema pelo Hibernate.
- O usuário prefere instruções em português, uma etapa por vez, com o caminho do arquivo, o trecho a substituir e o comando de verificação. Edite arquivos diretamente quando o usuário pedir isso para a etapa atual.

## Regras de negócio

- O cadastro cria cidadãos. O frontend usa sessão e CSRF. As permissões administrativas devem refletir o perfil atual do usuário no banco, inclusive após promoção ou rebaixamento durante uma sessão. Administradores podem localizar uma conta pelo e-mail e promover cidadãos ativos. A promoção exige autenticação administrativa e CSRF.
- A localização detalhada e os dados pessoais do autor ficam restritos ao autor e a administradores. A consulta regional exige perfil de administrador e agrega ocorrências em células de aproximadamente 500 m, por categoria e status.
- As transições seguem `ABERTA → EM_ANALISE → EM_ANDAMENTO → RESOLVIDA`. O cancelamento é permitido a partir dos três estados abertos. `RESOLVIDA` e `CANCELADA` são finais. A alteração de status é administrativa e gera histórico.
- Repetir o cadastro de um endereço é permitido. Para repetir a mesma criação de ocorrência, reutilize a `Idempotency-Key`. A mesma chave para o mesmo usuário e conteúdo devolve a ocorrência existente. Conteúdo diferente com a mesma chave gera conflito.
- A paginação de ocorrências e histórico exige página a partir de zero e tamanho entre 1 e 100. As categorias aprovadas foram incluídas pela migration V5.

## Busca de endereço e mapa

- O formulário consulta o CEP no ViaCEP e preenche rua, bairro e município. CEP, rua, bairro e município são exigidos no fluxo de busca detalhada. O número é opcional.
- O ViaCEP valida o endereço postal. O Nominatim fornece candidatos com coordenadas. Na busca detalhada, confira rua e bairro e valide o ponto no contorno do município em `AreaAtendimento`, usando a malha do IBGE de 2024. O retângulo enviado ao provedor ajuda a limitar a busca, e o contorno valida o ponto.
- `NomeLogradouro.normalizar` gera a forma usada para comparação. `NomeLogradouro.paraBusca` converte nomes inteiramente numéricos quando reconhecidos, como `Rua Mil e Novecentos` em `Rua 1900`. A consulta preserva nomes como `Rua Vinte e Cinco de Março`.
- O CEP exibido vem da validação pelo ViaCEP. A consulta ao Nominatim omite o filtro `postalcode`, pois o CEP do mapa pode divergir. Preserve a validação postal, a comparação de endereço e o filtro territorial.
- `numeroLocalizado` indica se o número solicitado corresponde ao `house_number` retornado. Com `false`, o ponto pode representar a rua. A interface deve comunicar essa diferença antes da confirmação.
- Preserve o cache e o limitador do Nominatim. A busca é acionada pelo usuário. A integração evita autocomplete e rajadas e usa um intervalo de 1,1 s por instância do backend. A implantação com múltiplas instâncias precisa coordenar o limite entre elas. A busca detalhada usa a chave `cep-v3:` para separar resultados das regras anteriores.

## Verificação

- Na raiz do projeto, execute `.\mvnw.cmd verify`. Os testes de integração usam PostgreSQL 17 descartável, banco `slinsight_test`, via Testcontainers. Para essa suíte, deixe o Docker Desktop disponível e confirme o acesso ao servidor com `docker info`. Preserve o isolamento do banco e as asserções dos testes.
- Para a regressão do endereço, execute `.\mvnw.cmd "-Dtest=BuscaEnderecoDetalhadoRequestTests" test`. Para o frontend, execute `npm run lint` e `npm run build` em `E:\estudoSpring\slinsight\slinsight\frontend`.
- Para os testes de navegador, consulte frontend/e2e/README.md. Em frontend, execute npm run test:e2e:check e npm run test:e2e. A suíte exige Docker, Java 21, Node 24 e Chromium instalado por npx playwright install chromium; ela prepara API e PostgreSQL descartáveis automaticamente.
- Para a demonstração, consulte docs/MODO_DEMONSTRACAO.md. Em frontend, npm run build:demo gera a vitrine sem API e npm run preview permite abri-la. npm run test:demo:unit executa 11 testes locais; npm run test:demo compila a vitrine e executa 16 testes Chromium, sem Java/Docker.
- Para os cartões e gráficos, consulte docs/DASHBOARD_ADMINISTRATIVO.md. Em frontend, npm run test:indicadores executa cinco testes de cálculos. A resposta administrativa de pontos inclui criadoEm para a evolução dos registros.
- Para a busca pessoal por título/protocolo e status, consulte docs/BUSCA_MINHAS_OCORRENCIAS.md. A consulta GET /ocorrencias/listar aceita busca opcional, aplicada antes da paginação e combinada com a restrição do autor.
- Os documentos antigos de validação registram o estado da época. Use o código, os testes e os relatórios recentes para identificar pendências atuais.

## Lista de afazeres para concluir a aplicação

Concluir os itens abaixo antes da etapa de publicação, na ordem combinada com o usuário.

1. **Concluir os indicadores administrativos — concluído em 14/12/2026.** Conferir no navegador os pontos exatos, os filtros combinados, os limites de datas e os totais com dados conhecidos. Mostrar claramente consultas vazias. Conferir que os totais consideram todos os registros filtrados, inclusive quando a fila é paginada.
2. **Corrigir o retorno do detalhe ao mapa — concluído em 14/12/2026.** Preservar período, filtros e posição do mapa ao voltar de uma ocorrência. Atualizar os dados quando houver mudança de status.
3. **Fechar o teste de reenvio — concluído em 14/12/2026.** Simular a perda da resposta depois que o backend salva a ocorrência. Confirmar a mesma Idempotency-Key, o mesmo ID e apenas uma ocorrência. Registrar o resultado da validação no navegador.
4. **Completar a recuperação de erros — concluído em 14/12/2026.** Padronizar mensagens de conexão, sessão expirada e permissão negada. Permitir tentar carregar novamente o detalhe e o histórico.
5. **Revisar a navegação administrativa — concluído em 14/12/2026.** Organizar as ações em um menu com indicação da tela atual e conferir o retorno entre lista, detalhe e mapa.
6. **Revisar celular e acessibilidade — concluído em 14/12/2026.** Testar formulários, mapas, paginação, navegação por teclado, foco e legibilidade em telas pequenas.
7. **Testar o percurso completo dos dois perfis — concluído em 14/12/2026.** Cidadão registra, administrador altera o status e cidadão acompanha a atualização. Incluir categorias desativadas, mudança de perfil durante a sessão, endereço sem resultado e geolocalização imprecisa. Aplicar a revisão conjunta do backend e frontend e executar as verificações do projeto.
8. **Automatizar os principais fluxos da interface — concluído em 14/12/2026.** Acrescentar testes de navegador para cadastro e login, registro, acompanhamento e administração.
9. **Criar o modo demonstração — concluído em 14/12/2026.** Permitir entrada direta como cidadão ou administrador para explorar os dois perfis sem cadastro. Usar dados fictícios e oferecer uma opção de reiniciar a experiência.
10. **Preparar os dados fictícios da demonstração — concluído em 14/12/2026.** Incluir ocorrências nos quatro municípios atendidos, categorias variadas, históricos completos e situações resolvidas.
11. **Adicionar gráficos e cartões ao dashboard — concluído em 14/12/2026.** Mostrar o total de ocorrências, a distribuição por status e categoria e a evolução dos registros no período.
12. **Adicionar busca e filtros em “Minhas ocorrências” — concluído em 14/12/2026.** Permitir localizar registros pelo título ou protocolo e filtrar por status.
13. **Apresentar o projeto na página inicial e no README — concluído em 14/12/2026.** Explicar o problema e as funcionalidades, disponibilizar o link do código e complementar o README com imagens, arquitetura e instruções.

## Publicação após a conclusão da aplicação

- Preparar o repositório e executar o workflow de testes, lint e build no GitHub, mantendo senhas e configurações de produção fora do repositório.
- Publicar a demonstração do frontend no GitHub Pages por workflow, com a base do Vite ajustada ao endereço do repositório. O objetivo é disponibilizar um link para o currículo e o GitHub que qualquer pessoa consiga explorar.
- Definir a execução pública da API Spring Boot e do PostgreSQL caso o site publicado utilize os serviços reais. Configurar HTTPS, variáveis de ambiente, migrations, backup, CORS, cookies de sessão e CSRF conforme os domínios escolhidos.
- Validar o link publicado e o percurso completo da demonstração nos dois perfis. Para a integração com a API real, validar também cadastro, login, registro, alteração de status e histórico.

### Preparação local do GitHub Pages

- `.github/workflows/pages.yml` define a publicação manual pela `main`. Ele obtém o subcaminho do Pages e usa `SLINSIGHT_DEMO_BASE` para compilar, testar e publicar o mesmo `dist` da demonstração.
- O roteiro está em `docs/PUBLICACAO.md`. Os 16 testes de demonstração passaram em `/Slinsight/`. A publicação exige envio da versão local, verificação da CI remota e ativação da fonte GitHub Actions nas configurações do Pages.

## Estado em 14 de dezembro de 2026

- A fila, o detalhe e o histórico administrativos, gestão de categorias e promoção de cidadãos estão implementados.
- O painel “Indicadores e pontos” consulta todas as ocorrências do período, considerando a data de registro no horário de Brasília, e mostra pontos exatos e totais por status, categoria e município. Filtros adicionais são aplicados ao conjunto completo retornado, independente da paginação da fila. O volume em memória cresce com a quantidade de registros do período.
- O Git está em E:\estudoSpring\slinsight. O diretório da aplicação é a subpasta slinsight. O workflow de verificação fica em .github/workflows/verify.yml na raiz Git.
- Os indicadores foram conferidos no navegador com respostas fictícias conhecidas. As datas e permissões foram verificadas separadamente na API com PostgreSQL descartável. A revisão conjunta e o percurso integrado dos dois perfis foram concluídos no item 7. Os itens 1 a 13 estão concluídos; a próxima fase é preparar e validar a publicação da demonstração. O retorno ao mapa e o reenvio após resposta perdida foram validados nas etapas 2 e 3.

## Validação do item 1 em 14 de dezembro de 2026

- A interface aplica categoria, status e município ao mesmo conjunto completo do período. Foram conferidos 14 registros, 11 com a combinação selecionada, zero com combinação vazia e restauração dos 14 ao limpar os filtros.
- Datas invertidas bloqueiam a consulta na tela. A API valida anos de 1 a 9998 e inclui o primeiro e o último dia no horário de Brasília. Testes verificam o instante anterior ao início, o início exato, o final do dia e a meia-noite seguinte.
- Ocorrências na mesma coordenada compartilham um marcador com acesso a cada registro. O mapa enquadra os pontos filtrados. Consultas vazias apresentam mensagens e status zerados.
- Passaram 442 testes em .\mvnw.cmd verify, npm run lint e npm run build. A validação visual usou servidor local temporário e dados fictícios. As verificações da API usaram banco descartável.

## Validação do item 2 em 14 de dezembro de 2026

- O painel e a instância Leaflet ficam montados enquanto o detalhe está aberto. Ao voltar, o período, os três filtros, o zoom e o deslocamento são preservados.
- Após uma alteração ou resultado incerto do status no detalhe, os pontos são consultados novamente para o mesmo período aplicado, preservando as opções selecionadas. A atualização mantém a câmera do mapa. Em caso de falha, há indicação de dados anteriores e opção de tentar atualizar novamente.
- A conferência no navegador usou dados fictícios em servidor temporário. Foram validados retorno sem alteração, redução de 11 para 10 ocorrências após mudança de status e redução de um resultado para zero sem limpar os filtros. Passaram npm run lint e npm run build.

## Validação do item 3 em 14 de dezembro de 2026

- Teste realizado pelo formulário no navegador contra a API local real. Um proxy temporário em localhost:5175 encaminhou as chamadas à API na porta 8080 e descartou a primeira resposta de criação somente depois de receber HTTP 201 do backend.
- O formulário apresentou “Não foi possível confirmar o envio. Tente novamente.” e habilitou “Tentar novamente”. O reenvio manteve a Idempotency-Key e o conteúdo completo da requisição, verificado por SHA-256 dos dois corpos.
- As duas respostas do backend tiveram HTTP 201 e ID 785. A lista mostrou uma única ocorrência com o título “[TESTE] Reenvio resposta perdida 14-12-2026”. Esse registro fictício foi criado na conta já autenticada do ambiente local durante a validação.
- Passaram os 29 testes de OcorrenciaCriacaoRequestTests, incluindo idempotência sequencial, concorrência e preservação do histórico, em PostgreSQL descartável.
- O proxy foi encerrado após a validação. O reenvio foi validado com o mesmo formulário aberto, sem recarregar a página.

## Validação do item 4 em 14 de dezembro de 2026

- Os serviços compartilham ErroApi para padronizar sessão expirada (401) e permissão negada (403), inclusive quando a falha ocorre ao buscar o token CSRF. As leituras apresentam uma mensagem comum para falhas de conexão. As alterações com resultado incerto preservam suas mensagens específicas.
- O detalhe e o histórico permitem tentar novamente após falhas de conexão, limite de requisições ou erros do servidor. A nova tentativa do histórico mantém a página solicitada. Respostas 401 oferecem retorno ao login; 403 e 404 não exibem o botão de repetir a consulta do detalhe/histórico.
- O detalhe reúne ocorrência, categoria, localização e autor em um resultado vinculado à consulta atual. Uma falha parcial permite recuperar os dados complementares; 401 e 403 nesses dados ocultam o detalhe e as ações administrativas. A fila pode recarregar categorias e o mapa regional pode repetir a consulta sem reiniciar o mapa.
- A validação no navegador usou servidor temporário na porta 5176 e dados fictícios, sem chamar a API real ou alterar o banco. Foram conferidos detalhe 503 seguido de sucesso, localização indisponível seguida de sucesso, histórico da segunda página com 503 seguido de recuperação na mesma página, queda de conexão seguida de recuperação, detalhe/histórico com 401 e 403, prioridade de 401 sobre falha parcial 503 e retorno ao login.
- Também foram conferidas a recuperação das categorias da fila e a sessão expirada ao buscar o CSRF antes de alterar o status. Nenhuma alteração de status foi enviada nessa falha. Passaram npm run lint e npm run build. O servidor temporário e a aba de validação foram encerrados.

## Validação do item 5 em 14 de dezembro de 2026

- A navegação administrativa tem seis destinos com nomes fixos: Minhas ocorrências, Fila administrativa, Indicadores e pontos, Mapa regional, Categorias e Administradores. A seção atual recebe destaque visual, indicação “Atual” e aria-current="page". Selecionar novamente a seção atual não alterna para outra tela nem reinicia a consulta.
- Nova ocorrência e Sair da conta ficam separados do menu. O formulário retorna à seção de origem pelo botão “Voltar à tela anterior”; concluir um registro continua levando a Minhas ocorrências. O menu administrativo continua restrito ao perfil ADMIN na interface.
- O detalhe identifica a origem e oferece retornos explícitos: “Voltar à fila”, “Voltar a minhas ocorrências” ou “Voltar ao mapa de pontos”. O menu mantém o destaque na seção de origem durante a consulta do detalhe.
- A validação no navegador usou servidor temporário na porta 5177 com dados fictícios, sem acessar a API real ou alterar o banco. Foram conferidas as seis seções, a indicação atual, o retorno à segunda página da fila com categoria e status preservados, e o retorno ao mapa com período, três filtros e zoom mantidos.
- Também foram conferidos o retorno do formulário às seções Categorias e Administradores, o detalhe e retorno de Minhas ocorrências no perfil cidadão, a ausência do menu administrativo nesse perfil e a saída para o login. Passaram npm run lint e npm run build. A aba e o servidor temporário foram encerrados.

## Validação do item 6 em 14 de dezembro de 2026

- A página declara pt-BR e usa o título SL Insight. O layout pode encolher em telas pequenas e em larguras intermediárias; cabeçalhos e paginação quebram em linhas, os campos usam fonte de 16 px, as datas têm texto maior e as bordas dos campos têm contraste reforçado. Controles de zoom e fechamento do mapa oferecem áreas de 44 × 44 px.
- Há um link para pular ao conteúdo. Os títulos recebem foco quando uma tela ou detalhe é aberto, inclusive ao voltar do detalhe ao mapa. A paginação da lista e do histórico direciona o foco ao título correspondente e anuncia a página. Os botões de detalhe identificam o protocolo e o título da ocorrência.
- Erros de CEP, período invertido e confirmação de senha estão associados aos respectivos campos. A confirmação de senha divergente recebe foco. Cancelar a edição de categoria devolve o foco ao campo Nome; abrir a confirmação de promoção foca o grupo e cancelar devolve o foco ao botão de origem.
- Os mapas têm nomes e instruções para teclado, controles em português e saída normal por Tab. Os desenhos não criam paradas de foco sem nome. O seletor permite mover o mapa com as setas e selecionar seu centro por botão; o ajuste mantém a exigência de confirmar o local antes de enviar. Os indicadores oferecem os mesmos registros filtrados em uma lista com abertura do detalhe. O mapa regional oferece os totais em texto, preservando a localização aproximada.
- A validação usou servidor temporário na porta 5178 e dados fictícios. Foram conferidas larguras de 320, 390, 768 e 1024 px, sem rolagem horizontal nos cenários avaliados; formulário de ocorrência, CEP com erro e sucesso, endereço com aviso de número não localizado, ajuste e confirmação do mapa, detalhe, segunda página da fila e do histórico, indicadores, categorias, administradores, login e cadastro.
- Foram usados Tab, Enter, Espaço e setas para conferir campos, navegação, rádio de categoria, paginação, saída dos mapas, seleção do centro, abertura do detalhe pela lista de pontos, retorno, acesso rápido ao conteúdo e cancelamentos. O zoom mediu 44 × 44 px e o console não apresentou erros nas verificações finais.
- Passaram npm run lint e npm run build. A aba e o servidor temporário foram encerrados e as dimensões do navegador foram restauradas. Não houve chamadas à API real, criação de registros ou promoção de contas. A conferência foi por emulação no Chrome, sem aparelho físico ou leitor de tela; o percurso completo dos perfis e as verificações gerais continuam no item 7.

## Validação do item 7 em 14 de dezembro de 2026

- Relatório detalhado em docs/VALIDACAO_ITEM_7.md. O percurso passou pela interface compilada, API Spring Boot real e PostgreSQL descartável, com contas fictícias. ViaCEP e Nominatim foram simulados localmente; o banco de desenvolvimento permaneceu intacto.
- O cidadão cadastrou uma ocorrência; o administrador realizou as três transições até resolvida; o autor conferiu os quatro eventos e observações no histórico. Foram conferidos os indicadores, categoria inativa, endereço sem resultado, mudança de perfil, sessão invalidada em outra aba e o percurso em largura de 390 px.
- Foram corrigidos dois bugs do frontend: perfil desatualizado durante a sessão e formulário bloqueado quando a categoria era desativada durante o preenchimento. As consultas protegidas e o retorno à aba revalidam o perfil; o conflito específico de categoria inativa permite escolher outra opção preservando os campos.
- A regressão de perda de resposta passou após as correções: duas requisições HTTP 201, mesma chave de idempotência, mesmo SHA-256 do corpo, mesmo ID 3 e apenas uma ocorrência persistida para esse envio.
- Outras 13 verificações HTTP passaram para privacidade, mapas restritos ao administrador, CSRF, sessão, paginação e preservação do histórico após transição rejeitada.
- O componente real de geolocalização foi conferido em página temporária com precisão simulada de 5.000 m: exibiu estimativa sem selecionar ponto automaticamente. O formulário atual usa busca de endereço e mantém GPS desabilitado nessa tela. Não foi usado GPS físico.
- Passaram .\mvnw.cmd verify (442 testes, zero falhas, erros ou ignorados), npm run lint, npm run build e git diff --check. O backend não precisou de alteração. As abas e serviços de teste foram encerrados, as dimensões do navegador restauradas e o banco descartável removido. A automação permanente da interface segue no item 8.

## Validação do item 8 em 14 de dezembro de 2026

- Suíte Playwright 1.66.0 em frontend/e2e, configurada para Chromium desktop (1366 × 900) e celular emulado (390 × 844). São sete cenários por projeto, totalizando 14 testes. Comandos, cobertura e isolamento estão em frontend/e2e/README.md.
- Os testes cobrem cadastro, confirmação de senha, login inválido e válido, logout, registro, atendimento até resolução e acompanhamento do histórico; indicadores e retorno do detalhe com filtros; privacidade entre autores; gestão de categorias; promoção e rebaixamento na sessão; categoria desativada durante o formulário; reenvio após perda da resposta; endereço sem resultado e número opcional; recuperação do detalhe/histórico e sessão invalidada.
- A fixture cria PostgreSQL 17 com banco slinsight_e2e, nome/rótulo e credencial exclusivos, portas aleatórias, migrations reais e contas fictícias por cenário. A API real recebe explicitamente essa conexão. O proxy serve o frontend compilado e simula somente ViaCEP/Nominatim. Imagens do OpenStreetMap são locais. O intervalo real de 1,1 s da geocodificação continua ativo.
- Cada teste é independente, com sua própria categoria e contas. As asserções conferem dados da tela e persistência no banco. O reenvio compara chave, corpo, status e ID, além de contar uma ocorrência e um histórico inicial. O SQL é restrito ao container criado pela fixture e confirma o nome do banco.
- O comando npm run test:e2e compila frontend e API e inicia a suíte. Há comandos para execução visível, seleção de projeto, conferência TypeScript e relatório HTML. Capturas e traces são preservados nas falhas; logs e relatórios ficam fora do Git. A limpeza de API, proxy e banco foi conferida tanto na rodada com falha quanto nas rodadas aprovadas.
- O workflow .github/workflows/verify.yml ganhou o job e2e, após backend/frontend, com instalação do Chromium e upload dos relatórios por sete dias. A configuração foi revisada localmente; a execução no GitHub ainda depende do envio do repositório.
- Passaram os 14 testes E2E na rodada final, incluindo a verificação de largura útil sem rolagem horizontal; .\mvnw.cmd verify (442 testes, zero falhas, erros ou ignorados), npm run test:e2e:check, npm run lint, npm run build e git diff --check. Foram aplicadas atualizações compatíveis no lockfile de desenvolvimento; npm audit terminou sem vulnerabilidades.
- A automação usa Chromium e celular emulado, com provedores externos simulados; não representa teste com aparelho físico, leitor de tela ou serviços públicos. Nenhuma regra ou funcionalidade de produção foi alterada nesta etapa. O modo demonstração foi concluído na etapa 9, registrada abaixo.

## Validação do item 9 em 14 de dezembro de 2026

- Entrada direta pelos perfis cidadão e administrador, sem cadastro ou senha, com banner permanente de dados fictícios, troca de perfil, reinício com confirmação e saída da demonstração. O fluxo de login/cadastro real continua disponível no build normal.
- O adaptador local em frontend/src/demo reutiliza as telas e contratos de serviços. Ele simula ocorrências, histórico, categorias, promoção, endereço, mapas e pontos; preserva o acesso do cidadão aos próprios registros, as transições de status e a idempotência dos envios locais. Nenhuma permissão, conta, migration ou configuração de segurança do backend foi alterada nesta etapa.
- sessionStorage mantém a experiência na sessão da aba, com fallback em memória. Trocar de perfil, sair da conta e recarregar preservam os dados locais; reiniciar e sair da demonstração descartam as alterações. Consultas locais não caem na API ao trocar ou encerrar o modo. Abas evoluem separadamente após sua abertura.
- O build npm run build:demo usa a configuração pública VITE_DEMO_ONLY=true de .env.demo. Essa vitrine oferece os dois perfis desde a abertura e não chama a API, inclusive na verificação inicial de sessão. O fundo dos mapas continua dependendo das imagens do OpenStreetMap. Nenhuma publicação foi realizada.
- O conjunto inicial permite testar o item 9: três pessoas, três categorias e três ocorrências em São Luís, incluindo uma resolvida com histórico. O CEP de exemplo é 65000-001, com o número 15. A ampliação dos dados aos quatro municípios permanece no item 10.
- Passaram sete testes unitários e oito testes da demonstração em desktop/celular. Os testes de navegador verificam registro, atendimento, histórico, persistência ao recarregar, isolamento entre abas, reinício/cancelamento, saída, categorias, promoção, indicadores, mapas e número opcional. A fixture falha se qualquer chamada /api/** alcançar a rede e não inicia Java nem banco.
- Passaram também os 14 testes de regressão com API e PostgreSQL descartáveis, .\mvnw.cmd verify (442 testes sem falhas, erros ou ignorados), npm run test:e2e:check, npm run lint, npm run build, npm run build:demo e git diff --check. Foi corrigida a sincronização do teste de sessão expirada: a revalidação podia voltar corretamente ao login antes de o teste clicar em Atualizar; o cenário agora simula retorno à aba e verifica o login e a mensagem de sessão expirada.
- O workflow de verificação inclui os testes locais e de navegador da demonstração e seus relatórios. Foi validado localmente; a execução no GitHub depende do envio do repositório. Os comandos e limites estão em docs/MODO_DEMONSTRACAO.md. Não houve testes em aparelho físico nem publicação no Pages.

## Validação do item 10 em 14 de dezembro de 2026

- O conjunto inicial agora contém 20 ocorrências, cinco por município atendido: São Luís, São José de Ribamar, Paço do Lumiar e Raposa. Há seis categorias, três pessoas fictícias e um registro de cada status por município, incluindo quatro resolvidos e quatro cancelados com justificativa.
- Os 52 eventos de histórico seguem as transições permitidas, identificam autor/admin, incluem observações e têm datas coerentes com a criação e a última atualização das ocorrências. As datas são geradas para o mês atual (12 registros) e o anterior (oito), sem eventos futuros. Foram testadas a virada do ano, o início do mês e o ano bissexto.
- Ana tem 12 registros e Marina tem oito. A lista do cidadão e a fila administrativa exercitam duas páginas; os indicadores e o mapa consideram todos os resultados do filtro. A consulta inicial de indicadores do mês atual mostra três registros por município; consultar os dois meses mostra cinco por município e 20 no total.
- O formulário apresenta uma lista expansível com os CEPs fictícios: São Luís 65000-001, São José de Ribamar 65110-001, Paço do Lumiar 65130-001 e Raposa 65138-001. O número 15 corresponde ao exemplo principal de cada cidade e continua opcional. Os 20 pontos foram conferidos contra os contornos municipais IBGE 2024 existentes no projeto. Endereços, pessoas e ocorrências são fictícios.
- O formato de armazenamento permanece compatível. Sessões já abertas preservam suas alterações; o visitante deve confirmar Reiniciar demonstração para substituir os exemplos antigos pelo novo conjunto. Nenhuma migration, conta ou ocorrência foi criada no banco real.
- Passaram dez testes unitários, dez testes de navegador da demonstração em desktop/celular, os 14 testes E2E com API e PostgreSQL descartáveis, npm run test:e2e:check, npm run lint, npm run build, npm run build:demo, .\mvnw.cmd verify (442 testes sem falhas, erros ou ignorados) e git diff --check. As verificações da demonstração continuam garantindo zero chamadas /api/** à rede.
- Documentação atualizada em docs/MODO_DEMONSTRACAO.md. O próximo item é adicionar gráficos e cartões ao dashboard. Não houve publicação no GitHub Pages nesta etapa.

## Validação do item 11 em 14 de dezembro de 2026

- O painel Indicadores e pontos ganhou cartões de total, pendentes (abertas/em análise/em andamento), resolvidas e taxa de resolução. A taxa divide resolvidas pelo total filtrado, incluindo canceladas, e apresenta 0% sem resultados.
- Gráficos de rosca por status, barras por categoria e município e evolução de novas ocorrências no período. Os valores permanecem disponíveis em texto; a série temporal tem tabela acessível por teclado. O layout se adapta ao celular e amplia a área de leitura no desktop, mantendo o mapa e a lista de pontos.
- Todos os cartões/gráficos usam os mesmos pontos filtrados por período, categoria, status e município. A paginação da fila não limita os totais. O retorno do detalhe preserva filtros/câmera e recalcula os gráficos após alterar status. Alterar datas sem consultar mantém a identificação do período aplicado.
- A resposta de GET /ocorrencias/administracao/pontos inclui criadoEm (Instant). DTO, projeção JPQL, tipo TypeScript e adaptador local foram atualizados juntos. O backend mantém a exigência de ADMIN e a consulta completa do período. Não houve migration, dependência de biblioteca de gráficos ou consulta adicional por ocorrência.
- A evolução considera a data de criação em Brasília e inclui dias vazios. Agrupa por dia (até 31 dias), semana (até 180), mês (até 1.096), ano ou blocos de anos, com no máximo 36 intervalos. Datas ausentes/inválidas geram mensagem explícita e não uma série falsa zerada.
- Com a demonstração reiniciada e os dois meses consultados, foram conferidos 20 registros, 12 pendentes, quatro resolvidas, taxa de 20%, quatro em cada status e cinco por município. Foram verificadas combinações vazias, taxa de 100% ao selecionar apenas resolvidas, tabela temporal somando 20 e atualização de quatro para três abertas ao retornar do detalhe.
- Passaram cinco testes de cálculos, dez testes locais da demonstração, 12 testes Playwright da demonstração em desktop/celular e os 14 testes E2E com API/PostgreSQL descartáveis. Passaram também .\mvnw.cmd verify (442 testes sem falhas, erros ou ignorados), npm run test:e2e:check, npm run lint, npm run build, npm run build:demo e git diff --check. O teste da API confere o novo timestamp e os limites de dia em Brasília.
- Capturas reais da interface são geradas pelo cenário do dashboard e anexadas ao relatório Playwright. A captura desktop foi disponibilizada ao usuário na pasta do chat como dashboard-sl-insight.png. Os mapas externos continuam simulados nos testes; o print mostra os cartões e gráficos com dados fictícios.
- Documentação em docs/DASHBOARD_ADMINISTRATIVO.md e docs/MODO_DEMONSTRACAO.md. O workflow inclui npm run test:indicadores; ainda depende de execução no GitHub após envio do repositório. O próximo item é busca e filtros em Minhas ocorrências. Nenhuma publicação foi realizada.

## Validação do item 12 em 14 de dezembro de 2026

- Minhas ocorrências ganhou campo Título ou protocolo, seleção de Status, Buscar e Limpar filtros, tanto para cidadãos quanto para a lista pessoal do administrador. Os filtros aplicados ficam identificados abaixo da contagem; alterações de rascunho só entram em vigor após Buscar/Enter.
- O parâmetro opcional busca é processado pela API antes da paginação. Título parcial ignora maiúsculas e acentos comuns do português, incluindo títulos em Unicode decomposto. Protocolo é comparado por igualdade, com ou sem #; termos numéricos também podem corresponder ao título. Caracteres de LIKE são escapados e tratados como texto literal. A busca tem limite de 200 caracteres e números grandes não geram erro de conversão.
- O predicado título OU protocolo fica dentro das restrições de autor, categoria e status. Cidadãos continuam vendo somente os próprios registros e não descobrem ocorrências de outros autores por título ou número. A demonstração aplica a mesma regra antes de paginar, sem chamadas à API real. Não foi necessária migration ou extensão do PostgreSQL.
- Buscar/limpar reiniciam a página. Retornar do detalhe mantém termo, status e página. Atualizar repete os filtros aplicados; quando alterações de status reduzem a quantidade de páginas, a lista ajusta automaticamente para a última página válida. Consultas vazias são diferenciadas de uma conta sem registros.
- Passaram os 24 testes focados de OcorrenciaConsultaRequestTests, incluindo seis novos cenários de busca. A suíte geral .\mvnw.cmd verify passou com 448 testes sem falhas, erros ou ignorados. Passaram também os 16 testes E2E com API/PostgreSQL descartáveis, 14 testes da demonstração em desktop/celular, 11 testes locais da demonstração, cinco testes de indicadores, npm run test:e2e:check, npm run lint, npm run build, npm run build:demo e git diff --check.
- A regressão integrada criou 12 ocorrências de um cidadão e uma de outro autor no banco descartável. Foram conferidos busca sem acentos, consulta de registros da segunda página, protocolo, privacidade, retorno à página anterior e redução automática de duas páginas para uma após duas mudanças de status. O banco de desenvolvimento não foi alterado.
- Capturas da busca PODA com status Resolvida foram geradas pela interface real em desktop/celular e anexadas ao relatório Playwright. O print desktop foi entregue na pasta do chat em minhas-ocorrencias-sl-insight.png, com dados fictícios. A documentação está em docs/BUSCA_MINHAS_OCORRENCIAS.md.
- O próximo item é a apresentação na página inicial e no README. Nenhuma publicação foi realizada nesta etapa. Para usar a nova busca com a API real, reinicie/recompile o backend atualizado.

## Validação do item 13 em 14 de dezembro de 2026

- A página pública apresenta o problema, cobertura dos quatro municípios, perfis, funcionalidades e as etapas de registro/acompanhamento. O layout mantém a entrada direta na demonstração e o acesso normal da versão integrada. As telas autenticadas preservam sua navegação existente.
- O link Ver código no GitHub aponta a https://github.com/joaogclima30/Slinsight, identificado no remote origin. A abertura usa nova aba com noopener/noreferrer. O endereço foi conferido contra o Git; sua disponibilidade externa não foi confirmada pela ferramenta web. A etapa de publicação deverá validar o repositório e a URL pública sem autenticação.
- A entrada da demonstração passou a explicar os dois perfis. A opção rolarAoFocar de TituloPagina evita deslocar a abertura pública para o meio da página; o comportamento padrão de foco/rolagem das telas existentes foi preservado. Há descrição e cor de tema no HTML.
- O README principal foi reescrito com o estado atual, funcionalidades, capturas reais, diagrama Mermaid da arquitetura, decisões de segurança/dados, comandos da demonstração e da integração, variáveis, testes e próximos passos de publicação. Foram removidas descrições antigas de recursos pendentes e instruções que indicavam uso do banco de desenvolvimento nos testes. O README do frontend substitui o template Vite por instruções do SL Insight.
- Imagens reais de demonstração em docs/imagens/inicio.png, dashboard.png e minhas-ocorrencias.png, geradas pelo Playwright, com dados fictícios. Links de arquivos e imagens dos dois READMEs foram conferidos no sistema de arquivos. O print inicial foi disponibilizado na pasta do chat como inicio-sl-insight.png.
- Passaram os 16 testes da demonstração em desktop/celular, incluindo novo cenário para apresentação pública, link do código, navegação por funcionalidades, abertura sem rolagem inicial indevida e entrada por teclado. Passaram também os 16 testes E2E com API/PostgreSQL descartáveis, 11 testes locais da demonstração, cinco de indicadores, npm run test:e2e:check, npm run lint, npm run build, npm run build:demo, .\mvnw.cmd verify (448 testes sem falhas, erros ou ignorados) e git diff --check.
- Não houve mudança de regra do backend, migration, cadastro no banco real ou publicação. Os 13 itens da aplicação estão concluídos. Permanecem a organização/envio do repositório, execução remota do CI, configuração da base do Vite e workflow do Pages, publicação e validação do link público, como descrito na seção de publicação.
