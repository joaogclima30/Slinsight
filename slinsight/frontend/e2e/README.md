# Testes de navegador do SL Insight

A suíte usa Playwright Test com Chromium. Os mesmos oito cenários rodam em desktop (1366 × 900) e celular emulado (390 × 844), totalizando 16 testes.

## Preparar o computador

- Node.js 24, JDK 21 e Docker Desktop com containers Linux.
- Confirmar o Docker com docker info.
- Na pasta frontend, executar:

~~~powershell
npm ci
npx playwright install chromium
~~~

No Linux de CI, a instalação usa npx playwright install --with-deps chromium. Não é necessário iniciar o Compose, a API ou o Vite de desenvolvimento.

## Executar

Na pasta frontend:

~~~powershell
npm run test:e2e
~~~

O comando compila o frontend, empacota o backend sem repetir a suíte Java e executa os testes. Para conferir a suíte Java separadamente, rode .\mvnw.cmd verify na raiz da aplicação.

Outros comandos:

~~~powershell
npm run test:e2e:check
npm run test:e2e -- --project=desktop
npm run test:e2e -- --project=celular
npm run test:e2e:headed -- --project=desktop
npm run test:e2e -- --grep "categoria desativada"
npm run test:e2e:report
~~~

O relatório HTML é gravado em playwright-report. Capturas de tela e traces são preservados quando um teste falha, dentro de test-results. Os logs da API ficam nas subpastas ambiente-* desse diretório. Esses arquivos são ignorados pelo Git.

## O que os testes verificam

1. Cadastro pela interface, confirmação de senha, rejeição de credenciais incorretas, login como cidadão e logout.
2. Registro da ocorrência, atendimento pelo administrador até resolução, quatro eventos de histórico para o autor, indicadores e retorno do detalhe com filtros preservados. Outro cidadão não consegue consultar os dados privados.
3. Edição, desativação e reativação de categoria; promoção administrativa pela interface e atualização do perfil na sessão existente. O rebaixamento é simulado no banco de teste para conferir a remoção das telas administrativas.
4. Categoria desativada depois de o formulário ser preenchido: a API rejeita, os campos são preservados e o cidadão pode escolher outra categoria.
5. Resposta de criação perdida depois de a API salvar: o reenvio mantém chave, corpo e ID, com uma única ocorrência e um histórico inicial no banco.
6. Endereço sem resultado, aviso para número não localizado e fluxo normal sem número.
7. Falha temporária no detalhe e no histórico, nova tentativa e retorno ao login depois da sessão ser invalidada.

As asserções usam nomes acessíveis, mensagens e dados persistidos. Não há capturas de referência que dependam da aparência exata da página.

## Isolamento

Cada worker cria seu próprio PostgreSQL 17, com nome e rótulo exclusivos, banco slinsight_e2e e credencial descartável. O Spring Boot recebe explicitamente essa conexão, usa Flyway e inicia em porta aleatória. Um servidor local em outra porta aleatória serve o dist e encaminha /api à instância de teste.

Cadastro, autenticação, CSRF, categorias, ocorrências, status e histórico passam pela API real. Só o administrador inicial da fixture é promovido diretamente no banco. Cada teste gera contas e categoria próprias, sem limpar tabelas ou depender dos dados do cenário anterior.

ViaCEP e Nominatim são simulados localmente. O limitador real de 1,1 s da busca continua ativo; a função de busca da suíte aguarda esse intervalo entre respostas. As imagens externas do OpenStreetMap são substituídas por uma imagem local para não depender da internet.

As falhas de detalhe/histórico e a perda de resposta são injetadas apenas nas chamadas específicas sob teste. No reenvio, a chamada original chega à API e é salva antes de a resposta ser descartada.

A fixture encerra API, proxy e banco ao concluir, inclusive em caso de falha. Antes de remover o container, confere seu rótulo exclusivo. Ela não reaproveita a API, o banco ou as portas do ambiente de desenvolvimento.

## GitHub Actions

O job e2e de .github/workflows/verify.yml roda depois das verificações do backend e frontend. Instala Chromium e suas dependências, confere os tipos dos testes e executa os dois projetos. O relatório e os artefatos de diagnóstico ficam disponíveis por sete dias.

Esse job apenas verifica o projeto. A publicação e o modo demonstração pertencem às próximas etapas.

## Limites

A suíte cobre Chromium, com emulação de celular, e provedores de endereço simulados. Ela não substitui o teste com aparelho físico, leitor de tela, GPS real ou serviços públicos em produção.

Referências: [Playwright Test](https://playwright.dev/docs/intro), [fixtures](https://playwright.dev/docs/test-fixtures) e [execução em CI](https://playwright.dev/docs/ci).


## Validação em 14/12/2026

- 14 testes aprovados: sete em desktop e sete em celular, sem novas tentativas na execução local.
- Asserções de largura útil passaram nos dois projetos, considerando a barra de rolagem vertical.
- 442 testes Java aprovados em .\mvnw.cmd verify; tipos da suíte, lint e build também passaram.
- npm audit terminou sem vulnerabilidades após atualizações compatíveis de dependências de desenvolvimento.
- Nenhum container E2E ficou em execução após a suíte. Os relatórios estão ignorados pelo Git.
- O workflow está configurado; ainda não foi executado no GitHub nesta etapa.

## Demonstração estática

A suíte `npm run test:demo` é independente da API e usa `playwright.demo.config.ts`. Para entrada por perfil, endereço fictício, reinício e comandos, consulte [Modo demonstração](../../docs/MODO_DEMONSTRACAO.md).

## Busca e paginação pessoal

A suíte integrada inclui um cenário por viewport com 12 registros de um cidadão, busca em todas as páginas, protocolo, status, retorno do detalhe, privacidade entre autores e ajuste automático da página após mudança de status. São oito cenários integrados por viewport (16 testes). Veja [Busca em Minhas ocorrências](../../docs/BUSCA_MINHAS_OCORRENCIAS.md).
