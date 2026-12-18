# Busca em Minhas ocorrências — item 12

A lista pessoal, disponível para cidadãos e administradores, tem um campo **Título ou protocolo**, seleção de **Status**, botão **Buscar** e **Limpar filtros**.

## Como usar

Digite parte do título ou um protocolo e, se quiser, escolha um status. Clique em **Buscar** ou pressione Enter. Exemplos na demonstração reiniciada:

- `lampada` encontra “Lâmpada apagada na rua”, sem exigir acento ou distinguir maiúsculas.
- `PODA` com status Resolvida encontra “Poda preventiva concluída”, protocolo #17.
- `#17` ou `17` procura o protocolo exato. Um termo numérico também pode encontrar esse texto no título, como `1900` em “Reparo na rua 1900”.

Os filtros são combinados com AND e aplicados pelo backend antes da paginação. O título usa correspondência parcial; o protocolo é comparado por igualdade, não por prefixo. `%`, `_`, `!` e aspas são texto literal, sem funcionar como curingas ou SQL. O limite do campo é 200 caracteres.

Digitar ou trocar o status não muda a consulta até confirmar em Buscar. Enquanto há alterações pendentes, a tela informa que é preciso buscar novamente. Os marcadores abaixo da contagem identificam os filtros efetivamente aplicados.

**Limpar filtros** remove busca e status e volta à primeira página. Uma nova busca também começa na primeira página. Abrir um detalhe e voltar preserva termo, status e página. **Atualizar** repete a consulta com os filtros aplicados. Se alterações de status reduzirem o número de páginas, a lista volta automaticamente à última página válida, inclusive à primeira se o resultado ficar vazio.

Sem filtros, o aviso “Você ainda não registrou ocorrências” continua representando uma conta sem registros. Com filtros e nenhum resultado, a tela pede para alterar a busca ou o status.

## Privacidade e integração

A busca não amplia as permissões: cidadãos consultam somente seus registros, inclusive por protocolo. Um protocolo de outro autor retorna uma página vazia; tentar forçar outro `usuarioId` continua retornando 403. Administradores, na lista pessoal, consultam o seu próprio `usuarioId`; a fila administrativa mantém seus filtros atuais de categoria/status.

A rota existente `GET /ocorrencias/listar` aceita o parâmetro opcional `busca`, combinado com `usuarioId`, `categoriaId`, `status`, `page` e `size`. A Specification constrói um grupo título OU protocolo dentro das condições de autor/categoria/status. A busca de título normaliza maiúsculas e acentos comuns do português com `lower`/`translate` no PostgreSQL, sem extensões ou migrations. Números além do limite de Long são tratados como texto e não provocam erro 500.

O adaptador da demonstração aplica os mesmos critérios sobre os dados da sessão, antes de paginar. A experiência continua local e não envia `/api/**` à rede. A API real deve ser reiniciada após esta atualização para reconhecer `busca`.

## Verificação

Em `frontend`:

```powershell
npm run test:demo:unit
npm run test:e2e:check
npm run lint
npm run test:demo
npm run test:e2e
```

Na raiz:

```powershell
.\mvnw.cmd "-Dtest=OcorrenciaConsultaRequestTests" test
.\mvnw.cmd verify
```

Os testes verificam busca parcial com acentos/maiúsculas, protocolo exato, filtros combinados, título numérico, caracteres literais, texto longo, protocolo fora do limite, privacidade, resultados de outras páginas, retorno do detalhe e redução das páginas após alteração de status. Os cenários de navegador rodam em desktop e celular. A suíte da demonstração captura `minhas-ocorrencias.png` e anexa a imagem ao relatório.

Para abrir o resultado na demonstração estática:

```powershell
npm run build:demo
npm run preview
```

Entre como cidadão e use a busca em Minhas ocorrências. Se a sessão ainda estiver com o conjunto inicial antigo, confirme Reiniciar demonstração para carregar os exemplos dos quatro municípios.
