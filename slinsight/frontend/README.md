# SL Insight — frontend

Interface React/TypeScript para registrar, acompanhar e administrar ocorrências urbanas nos quatro municípios atendidos. Inclui uma demonstração estática e integração com a API Spring Boot.

Veja a apresentação, imagens e arquitetura no [README principal](../../README.md).

## Começar pela demonstração

Na pasta `slinsight/frontend`, com Node.js 24:

```powershell
npm ci
npm run build:demo
npm run preview
```

Abra o endereço exibido pelo Vite, normalmente `http://localhost:4173`. O build usa `.env.demo` (`VITE_DEMO_ONLY=true`), resolve as operações localmente e oferece entrada direta como cidadão ou administrador. As alterações são da sessão da aba. Reiniciar restaura os 20 exemplos fictícios; os mapas usam imagens externas do OpenStreetMap.

## Desenvolver com a API

Com API em `http://localhost:8080`:

```powershell
npm ci
npm run dev
```

O frontend abre em `http://localhost:5173`. O proxy do Vite remove `/api` ao encaminhar a chamada ao Spring Boot. O login usa sessão e CSRF. A entrada opcional na demonstração também aparece na página de acesso.

## Comandos

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Desenvolvimento com API local |
| `npm run build` | TypeScript e build integrado à API |
| `npm run build:demo` | TypeScript e build estático da demonstração |
| `npm run preview` | Servir o último `dist`; use depois do build desejado |
| `npm run lint` | ESLint |
| `npm run test:demo:unit` | Regras das operações locais e dados fictícios |
| `npm run test:indicadores` | Cálculos dos cartões e evolução temporal |
| `npm run test:e2e:check` | Tipos dos testes |
| `npm run test:e2e` | Navegador com API/PostgreSQL descartáveis; exige Java 21, Docker e Chromium |
| `npm run test:demo` | Build demo e navegador sem API/banco; exige Chromium |
| `npm run test:e2e:report` | Abrir o último relatório E2E |

Instale o navegador uma vez com `npx playwright install chromium`. Para desenvolvimento e diagnóstico dos cenários, consulte [Testes de navegador](e2e/README.md). Nenhum desses comandos publica o site.

## Organização

```text
src/
  components/  telas, formulários, mapas, gráficos e apresentação pública
  services/    contratos e chamadas HTTP com sessão/CSRF
  demo/        dados fictícios, sessão local e adaptador de operações
  utils/       cálculos dos indicadores e regras de busca local
e2e/           testes de navegador e ambientes descartáveis
tests/         testes locais com Node
```

O mesmo frontend atende os dois modos. `services/api.ts` seleciona a integração real ou o adaptador da demonstração; o modo local não faz fallback para a rede. Os controles da demonstração identificam a experiência em todas as telas.

## Referências

- [Demonstração e exemplos](../docs/MODO_DEMONSTRACAO.md)
- [Dashboard e gráficos](../docs/DASHBOARD_ADMINISTRATIVO.md)
- [Busca em Minhas ocorrências](../docs/BUSCA_MINHAS_OCORRENCIAS.md)

O link de código na página inicial aponta ao repositório configurado no Git: [joaogclima30/Slinsight](https://github.com/joaogclima30/Slinsight). Para testar o build no subcaminho do GitHub Pages, veja o [roteiro de publicação](../docs/PUBLICACAO.md).
