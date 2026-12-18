# Publicação da demonstração

O GitHub Pages serve o build estático. Visitantes entram como cidadão ou administrador, com dados fictícios e alterações na sessão da aba. O fundo dos mapas vem do OpenStreetMap.

## Primeira publicação

1. Envie a versão revisada do projeto e os workflows à `main` e confira o resultado de **Verificar SL Insight**.
2. Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions** como fonte. [Documentação do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
3. Em **Actions → Publicar demonstração no GitHub Pages**, acione **Run workflow** na `main`.
4. Após o deploy, abra a URL exibida pelo job `deploy` em uma janela sem sessão. A URL esperada neste repositório é `https://joaogclima30.github.io/Slinsight/`.

O workflow lê o subcaminho do Pages, compila e executa a suíte da demonstração no mesmo subcaminho. Só publica os arquivos de `slinsight/frontend/dist` se os testes passarem. A publicação é manual para permitir a revisão do resultado da verificação antes de cada envio ao Pages.

## Conferir localmente o subcaminho

No PowerShell, em `slinsight/frontend`, com Chromium do Playwright instalado:

```powershell
$env:SLINSIGHT_DEMO_BASE = '/Slinsight/'
npm run test:demo
Remove-Item Env:SLINSIGHT_DEMO_BASE
```

Para conferir visualmente a demonstração em `/`, rode `npm run build:demo` e `npm run preview` após limpar a variável.

## Validar o link do currículo

- Abra a página sem autenticação. Confira o título, o link do código e os botões de entrada dos dois perfis.
- Entre como cidadão, registre um exemplo com o CEP `65000-001` e abra o detalhe em **Minhas ocorrências**.
- Troque para administrador, altere o status na fila e confira os indicadores e o mapa regional.
- Volte ao cidadão e confirme a atualização no histórico. Reinicie a demonstração e verifique que os exemplos originais foram restaurados.
- Abra o mesmo link em uma aba independente e em tela estreita. Depois de validar o link, adicione a URL pública ao README e ao currículo.
