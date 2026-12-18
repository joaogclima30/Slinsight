# SL Insight

**Registro, atendimento e acompanhamento de ocorrências urbanas em São Luís e região.**

O SL Insight é um projeto de portfólio que conecta o relato de um problema urbano ao acompanhamento do atendimento. O cidadão descreve a ocorrência, confirma a localização no mapa e consulta o histórico. A administração organiza a fila, atualiza o status e acompanha a distribuição das demandas por meio de mapas e indicadores.

O projeto atende quatro municípios do Maranhão: **São Luís, São José de Ribamar, Paço do Lumiar e Raposa**.

[Executar a demonstração](#executar-a-demonstração) · [Funcionalidades](#funcionalidades) · [Arquitetura](#arquitetura) · [Verificação](#verificação) · [Código no GitHub](https://github.com/joaogclima30/Slinsight)

![Página inicial e entrada na demonstração](slinsight/docs/imagens/inicio.png)

## O problema e a proposta

Como acompanhar um problema da rua depois de registrá-lo? O projeto reúne localização confirmada, protocolo, status e histórico no mesmo fluxo. Para a administração, oferece uma fila de trabalho e uma visão das demandas por região, categoria e período.

É possível conhecer os dois perfis com dados fictícios, sem cadastrar uma conta ou iniciar o backend. A aplicação integrada usa a API Spring Boot e o PostgreSQL para persistir os dados e aplicar as permissões.

## Executar a demonstração

Requisito: **Node.js 24**. Com o repositório clonado, a partir da raiz Git:

```powershell
cd slinsight/frontend
npm ci
npm run build:demo
npm run preview
```

Abra o endereço exibido no terminal, normalmente `http://localhost:4173`. Escolha **Explorar como cidadão** ou **Explorar como administrador**. O build `build:demo` gera uma vitrine estática sem depender de Java, PostgreSQL ou API desde a abertura.

- Há 20 ocorrências fictícias, seis categorias e exemplos nos quatro municípios.
- Troque de perfil para registrar uma solicitação, atendê-la e consultar seu histórico.
- **Reiniciar demonstração** restaura o conjunto inicial após confirmação.
- As alterações ficam na sessão da aba (`sessionStorage`); não alteram o banco real.
- Para testar um registro, abra os CEPs fictícios no formulário: `65000-001`, `65110-001`, `65130-001` e `65138-001`. O número é opcional; o exemplo principal usa 15.
- O fundo dos mapas usa imagens do OpenStreetMap e precisa de conexão.

Detalhes sobre perfis, armazenamento e reinício em [Modo demonstração](slinsight/docs/MODO_DEMONSTRACAO.md).

## Funcionalidades

| Perfil | O que pode fazer |
| --- | --- |
| Cidadão | Cadastrar e entrar, registrar ocorrência com categoria/endereço, confirmar o ponto no mapa, buscar suas ocorrências por título ou protocolo, filtrar por status e acompanhar detalhes/histórico |
| Administrador | Acessar a fila com filtros, consultar autor e endereço exato, alterar status com observação, gerenciar categorias e promover cidadãos ativos após busca por e-mail e confirmação |
| Administração regional | Consultar pontos exatos, mapa agregado, totais e gráficos por período, status, categoria e município; a paginação da fila não limita os indicadores |
| Visitante da demonstração | Explorar os dois perfis sem cadastro, com dados fictícios, alternância de perfil e reinício da experiência |

Os mapas com o conjunto de ocorrências são administrativos. O cidadão consulta apenas seus próprios registros. Localização detalhada e dados do autor ficam restritos ao próprio autor e a administradores.

### Indicadores administrativos

Cartões de total, pendentes, resolvidas e taxa de resolução; distribuição por status, categoria e município; evolução das novas ocorrências no período. Todos os gráficos usam os mesmos filtros do mapa. A evolução também está disponível em uma tabela acessível.

![Dashboard com dados fictícios](slinsight/docs/imagens/dashboard.png)

### Acompanhamento pessoal

Busca parcial sem diferenciar maiúsculas e acentos, protocolo exato com ou sem `#` e filtro por status. A consulta inclui todas as páginas e preserva os filtros ao voltar do detalhe.

![Busca por título e status em Minhas ocorrências](slinsight/docs/imagens/minhas-ocorrencias.png)

## Arquitetura

```mermaid
flowchart LR
    Pessoa[Visitante ou usuário] --> UI[React + TypeScript + Vite]
    UI -->|Demonstração| Demo[Adaptador local]
    Demo --> Aba[sessionStorage da aba]
    UI -->|Integração real| Proxy[Proxy /api do Vite em desenvolvimento]
    Proxy --> API[Spring Boot + Spring Security]
    API --> Servicos[Serviços de domínio + JPA]
    Servicos --> Banco[(PostgreSQL + Flyway)]
    Servicos --> CEP[ViaCEP]
    Servicos --> Geo[Nominatim + contornos IBGE]
```

O frontend separa componentes, serviços HTTP, adaptador da demonstração e cálculos dos indicadores. O backend é organizado pelos domínios `usuario`, `categoria`, `localizacao`, `ocorrencia` e `historico`, com controllers, DTOs, serviços, modelos e repositórios. As Specifications combinam os filtros antes da paginação. O dashboard calcula os gráficos sobre a consulta completa de pontos do período.

### Decisões implementadas

- **Sessão e CSRF:** o cadastro público cria cidadãos; autenticação e permissões são aplicadas no backend. O perfil atual é revalidado durante a sessão.
- **Privacidade:** as consultas por ID e por filtros respeitam autor/perfil. A busca por protocolo não revela registros de outros cidadãos.
- **Endereço confirmado:** ViaCEP preenche os dados postais; Nominatim fornece candidatos e os contornos municipais do IBGE validam o ponto. A interface distingue rua encontrada de número localizado.
- **Idempotência:** repetir a criação com a mesma chave e conteúdo devolve a ocorrência existente; trocar o conteúdo da mesma chave gera conflito.
- **Histórico consistente:** atualização de status e histórico ocorrem na mesma transação, com controle de concorrência. Fluxo: `ABERTA → EM_ANALISE → EM_ANDAMENTO → RESOLVIDA`; cancelamento é permitido nos três estados abertos. Resolvida e cancelada são finais.
- **Migrations:** Flyway versiona o esquema; Hibernate usa `ddl-auto: validate`. As cinco migrations incluem perfil, autor da localização, idempotência e catálogo de categorias.
- **Acessibilidade:** navegação por teclado, gestão de foco, mensagens de erro associadas aos campos e alternativas em texto para mapas/gráficos.

## Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Frontend | React 19, TypeScript 6, Vite 8, Leaflet e React Leaflet |
| Backend | Java 21, Spring Boot 4.1.2, Spring Security, Jakarta Validation, Spring Data JPA e Hibernate |
| Persistência | PostgreSQL 17 e Flyway |
| Testes | JUnit, Spring Boot Test, MockMvc, Testcontainers, testes Node e Playwright/Chromium |
| Automação | Maven Wrapper, npm e GitHub Actions |

## Executar com API e banco

Requisitos: **JDK 21**, **Node.js 24** e **Docker Desktop** com containers Linux. O Maven Wrapper acompanha o projeto.

No primeiro terminal, a partir da raiz Git:

```powershell
cd slinsight
docker compose up -d --wait
.\mvnw.cmd spring-boot:run
```

Em outro terminal, também a partir da raiz Git:

```powershell
cd slinsight/frontend
npm ci
npm run dev
```

Abra `http://localhost:5173`. O Vite encaminha `/api` para `http://localhost:8080`, removendo esse prefixo. O banco local usa a porta 5432, publicada somente em `127.0.0.1`, e volume persistente. Se o Vite já estiver rodando na porta 5173, reutilize essa instância ou encerre o terminal que a iniciou antes de abrir outra.

Cadastre uma conta para testar como cidadão. O primeiro administrador real deve ser provisionado pelo responsável do ambiente; administradores existentes podem promover contas ativas pela interface. A demonstração fornece personagens prontos e não provisiona contas no banco.

### Configuração

| Variável | Uso |
| --- | --- |
| `DB_URL` | URL JDBC usada pela API |
| `DB_USERNAME`, `DB_PASSWORD` | Credenciais do PostgreSQL |
| `DB_NAME`, `DB_PORT` | Nome e porta usados pelo Compose local |
| `GEOCODIFICACAO_USER_AGENT` | Identificação da aplicação ao consultar Nominatim |
| `GEOCODIFICACAO_BASE_URL`, `CEP_BASE_URL` | Endereços dos provedores; os testes usam serviços locais |
| `VITE_DEMO_ONLY` | Flag pública definida por `.env.demo` para o build de demonstração |

Os defaults de `application.yaml` e `compose.yaml` são exclusivos do desenvolvimento. O Compose lê `.env`; o Spring recebe variáveis de ambiente e não carrega esse arquivo automaticamente. Senhas e configurações de produção devem ficar fora do Git. `.env.demo` contém apenas uma flag pública, sem credenciais.

Para parar o banco preservando os dados, use `docker compose stop` em `slinsight`. Alterar as variáveis do Compose não troca a senha de um banco já inicializado no volume.

## Verificação

Com Docker disponível, a partir da raiz Git:

```powershell
cd slinsight
.\mvnw.cmd verify
cd frontend
npm run lint
npm run build
npm run test:demo:unit
npm run test:indicadores
npm run test:e2e:check
npx playwright install chromium
npm run test:e2e
npm run test:demo
```

Os testes Java usam PostgreSQL 17 descartável (`slinsight_test`), e não o banco de desenvolvimento. A suíte E2E prepara outra API e outro banco descartáveis (`slinsight_e2e`), com portas e contas próprias, e simula ViaCEP/Nominatim. O banco é identificado antes da limpeza. Os testes da demonstração não iniciam Java ou Docker e falham se uma chamada `/api/**` alcançar a rede.

Os testes de navegador cobrem cadastro, login, registro, idempotência após resposta perdida, histórico, categorias, mudança de perfil, privacidade, busca/paginação e recuperação de erros, em desktop e celular emulado. Isso não substitui testes com aparelho físico, leitor de tela ou provedores externos reais.

O workflow [Verificar SL Insight](.github/workflows/verify.yml) está configurado para pull requests, pushes na `main` e execução manual, com testes Java, lint, builds, cálculos e testes de navegador. Sua execução no GitHub depende do envio do repositório; não há resultado remoto validado nesta etapa.

## Documentação

- [Frontend e comandos npm](slinsight/frontend/README.md)
- [Testes de navegador e diagnóstico](slinsight/frontend/e2e/README.md)
- [Demonstração e dados fictícios](slinsight/docs/MODO_DEMONSTRACAO.md)
- [Dashboard: cálculos, períodos e filtros](slinsight/docs/DASHBOARD_ADMINISTRATIVO.md)
- [Busca pessoal: regras e privacidade](slinsight/docs/BUSCA_MINHAS_OCORRENCIAS.md)
- [Validação integrada dos dois perfis](slinsight/docs/VALIDACAO_ITEM_7.md)

## Estado da publicação

A demonstração está pronta para publicação pelo workflow [Publicar demonstração no GitHub Pages](.github/workflows/pages.yml). A primeira publicação depende da configuração de Pages no GitHub e da execução do workflow na branch `main`. Até lá, use a demonstração local acima.

O workflow compila e testa a demonstração na base informada pelo GitHub Pages e publica o mesmo `dist` que foi testado. O site funciona com dados fictícios na sessão do navegador. Consulte o [roteiro de publicação e validação](slinsight/docs/PUBLICACAO.md).

## Autor

[João Gabriel](https://github.com/joaogclima30) — projeto de estudo e portfólio sobre registro e acompanhamento de ocorrências urbanas.
