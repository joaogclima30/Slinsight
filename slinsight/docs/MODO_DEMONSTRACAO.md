# Modo demonstração — itens 9 e 10

O visitante pode explorar os perfis cidadão e administrador sem criar conta, informar senha ou iniciar a API Spring Boot. As telas existentes usam um adaptador local com dados fictícios. Nenhuma conta, ocorrência, categoria ou promoção da demonstração é enviada ao banco real.

## Como abrir

Na pasta `E:\estudoSpring\slinsight\slinsight\frontend`, execute:

```powershell
npm run dev
```

Abra o endereço informado pelo Vite e use **Explorar como cidadão** ou **Explorar como administrador** abaixo do login. Nesse modo, o login e o cadastro reais continuam disponíveis fora da demonstração, e a verificação inicial de sessão consulta a API normalmente.

Para conferir a vitrine exclusivamente estática, sem depender da API desde a abertura:

```powershell
npm run build:demo
npm run preview
```

Abra o endereço exibido pelo preview, normalmente `http://localhost:4173`. O arquivo público `.env.demo` define `VITE_DEMO_ONLY=true` somente para essa compilação. A página oferece diretamente os dois perfis e todas as chamadas dos serviços são resolvidas localmente, inclusive a verificação inicial de sessão. O build normal (`npm run build`) mantém a integração real.

O comando gera `dist` para a prévia local. O [roteiro de publicação](PUBLICACAO.md) mostra como testar e publicar a demonstração no GitHub Pages. O fundo dos mapas usa imagens do OpenStreetMap e precisa de conexão; as operações da demonstração não precisam da API, ViaCEP ou Nominatim.

## O que experimentar

1. Entre como cidadão. Existem 12 ocorrências da personagem Ana Exemplo, distribuídas nos quatro municípios; o mapa administrativo e as ocorrências de outros autores ficam fora desse perfil.
2. Registre uma ocorrência usando o **CEP fictício 65000-001**. Ele preenche Rua de Exemplo, Bairro Demonstrativo, São Luís. O número 15 corresponde ao exemplo; outro número mostra o aviso de rua encontrada sem número localizado. Deixar o número vazio preserva o fluxo opcional. Confirme o endereço e o ponto no mapa antes de enviar.
3. Use **Usar perfil administrador**. Abra a fila, altere o status com uma observação e consulte os indicadores, os pontos e o mapa regional. Também é possível criar, editar, desativar e reativar categorias.
4. Na seção Administradores, busque `marina@example.test` e confirme a promoção. Apenas essa pessoa fictícia é alterada na sessão da demonstração.
5. Volte ao perfil cidadão para acompanhar a ocorrência e o histórico. Os exemplos e as alterações ficam disponíveis ao trocar de perfil e ao recarregar a mesma aba.

O banner identifica a demonstração em todas as telas. Os atores de entrada são Ana Exemplo (cidadão) e Rafael Exemplo (administrador); selecionar explicitamente um desses perfis restaura o perfil correspondente do ator reservado.

## Reinício, saída e armazenamento

- **Reiniciar demonstração** abre uma confirmação acessível. Cancelar preserva as alterações; confirmar restaura o conjunto inicial, incluindo categorias, perfis, ocorrências, histórico e chaves de idempotência, mantendo o perfil escolhido.
- **Sair da conta** volta à seleção de personagens e preserva os dados dessa experiência.
- **Sair da demonstração** descarta os dados locais e encerra a experiência. Na vitrine estática, retorna à seleção; no build normal, retorna ao login real.

O estado usa `sessionStorage` com a chave `slinsight:demonstracao:v1`. Ele pertence à sessão da aba e não é compartilhado por sincronização entre abas. Uma aba aberta ou duplicada pelo navegador pode receber uma cópia inicial do armazenamento da aba de origem; depois, cada uma evolui separadamente. Se o armazenamento estiver indisponível, a experiência funciona em memória e perde as alterações ao recarregar. Dados incompatíveis com a versão do formato são descartados na leitura.

Use informações fictícias no formulário. A simulação não implementa autenticação real: a autorização da aplicação real continua sendo responsabilidade do Spring Security. As permissões, as migrations, as sessões e o banco da API não foram modificados para oferecer o acesso de demonstração.

## Dados e organização

O conjunto inicial tem **20 ocorrências**, cinco em cada município, seis categorias e três pessoas fictícias. Cada município tem um registro de cada status: aberto, em análise, em andamento, resolvido e cancelado. Há **52 eventos de histórico**, com observações, sequência de transições permitidas e datas coerentes com a criação e a última atualização de cada ocorrência.

| Município | Ocorrências | CEP fictício para registrar | Número do exemplo |
| --- | ---: | --- | --- |
| São Luís | 5 | 65000-001 | 15 |
| São José de Ribamar | 5 | 65110-001 | 15 |
| Paço do Lumiar | 5 | 65130-001 | 15 |
| Raposa | 5 | 65138-001 | 15 |

Os quatro CEPs também aparecem no formulário em **CEPs fictícios para testar os quatro municípios**. Rua, bairro, número e CEP são inventados; os pontos estão dentro do contorno do respectivo município da malha IBGE 2024 já usada pelo projeto. Eles não representam denúncias ou endereços postais verificados.

As categorias são Iluminação pública, Buracos e pavimentação, Lixo e limpeza urbana, Alagamentos e drenagem, Árvores e poda e Calçadas e acessibilidade. Os exemplos incluem serviços concluídos, trabalhos em execução e cancelamentos justificados por duplicidade ou problema já resolvido.

Ana tem três ocorrências por município (12 no total) e Marina tem duas (oito no total). Assim, Minhas ocorrências e a fila administrativa têm duas páginas, enquanto os indicadores e mapas consideram todos os resultados correspondentes ao filtro.

As datas são calculadas ao iniciar ou reiniciar uma experiência: 12 registros são criados no mês atual, incluindo os quatro resolvidos, e oito no mês anterior. Isso permite comparar períodos sem depender de datas fixas que fiquem antigas. Trocar de perfil ou recarregar preserva as datas e alterações já salvas. Ao atravessar um mês com a mesma experiência aberta, reinicie para atualizar os exemplos.

**Se a demonstração já estava aberta antes desta atualização, use Reiniciar demonstração e confirme** para carregar os 20 exemplos. O armazenamento mantém o formato anterior e não apaga silenciosamente as alterações de uma sessão existente.

- `frontend/src/demo/dados.ts`: dados iniciais e tipos locais.
- `frontend/src/demo/estado.ts`: entrada, armazenamento, troca de perfil, reinício e saída.
- `frontend/src/demo/api.ts`: operações locais compatíveis com os serviços usados pelas telas.
- `frontend/src/services/api.ts`: seleção entre integração real e demonstração, sem fallback para rede durante uma chamada local.
- `EntradaDemonstracao.tsx` e `PainelDemonstracao.tsx`: entrada e controles da experiência.

## Testes

Com Node 24 e dependências instaladas (`npm ci`):

```powershell
npm run test:demo:unit
npm run test:e2e:check
npm run lint
npx playwright install chromium
npm run test:demo
```

Os 11 testes unitários cobrem restrição do cidadão, transições, idempotência, entradas inválidas, categoria inativa, número opcional, reinício e saída, além de integridade dos históricos, datas em viradas de mês/ano, ano bissexto e totais dos quatro municípios. Os oito cenários de navegador rodam em desktop e celular emulado (16 testes): registro/atendimento/histórico, persistência/isolamento/reinício, administração/indicadores/mapas/promoção e busca de endereço, incluindo filtros, paginação, CEPs dos quatro municípios e cartões/gráficos do dashboard, além da busca pessoal por título/protocolo e status. A fixture serve o build estático sem API e falha se qualquer chamada `/api/**` alcançar a rede. As imagens do mapa são substituídas por uma imagem local apenas nos testes.

`npm run test:demo` compila a vitrine e executa Playwright; não requer Java nem Docker. Relatórios e traces de falhas ficam em `playwright-report-demo` e `test-results-demo`, fora do Git. Para abrir o relatório: `npx playwright show-report playwright-report-demo`.

A suíte real continua separada em `npm run test:e2e`, com API e PostgreSQL descartáveis; veja `frontend/e2e/README.md`. Execute-a antes da suíte demo se quiser deixar `dist` com a vitrine estática ao final. O workflow de verificação também executa os testes da demonstração e preserva os relatórios de navegador.

## Dashboard administrativo

Os cartões, a distribuição por status/categoria/município e a evolução dos registros estão documentados em [Dashboard administrativo](DASHBOARD_ADMINISTRATIVO.md). Os cinco testes dos cálculos rodam com `npm run test:indicadores`.

## Busca pessoal

Em Minhas ocorrências, digite parte do título ou um protocolo, selecione o status e confirme em Buscar. As regras, privacidade e comandos estão em [Busca em Minhas ocorrências](BUSCA_MINHAS_OCORRENCIAS.md).

## Apresentação pública

A abertura explica o projeto e seus dois perfis antes de entrar. O botão de código usa o endereço do repositório configurado no Git. A apresentação, a arquitetura e as capturas atuais estão no [README principal](../../README.md). As imagens ficam em `docs/imagens`; o cenário da página inicial gera `inicio.png` em cada viewport.
