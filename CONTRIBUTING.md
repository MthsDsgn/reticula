# Como contribuir

Obrigado pelo interesse! Problemas e ideias podem ir direto para as _issues_. Para mudar o código:

1. Faça um _fork_ e crie um ramo: `git switch -c meu-efeito`.
2. Instale e rode, como explica o [README](README.md#rodar-pelo-código).
3. Antes de enviar, confira:

   ```bash
   npm run lint
   npm run format
   npm test
   ```

4. Abra o _pull request_ contando o que mudou. Se for visual, anexe uma imagem.

## Regras do projeto

- **Criar um efeito novo** exige um arquivo e uma linha no catálogo. O passo a passo está em [docs/ARQUITETURA.md](docs/ARQUITETURA.md#como-criar-um-efeito).
- **O programa é offline.** Nada de telemetria, anúncios ou pedidos à internet.
- **Código próprio.** Não copie shaders ou trechos sem licença compatível com a MIT. Se usar algo de terceiros, registre em [docs/TERCEIROS.md](docs/TERCEIROS.md).
- **Medidas em `U`, não em pixels.** É isso que mantém a prévia igual à exportação.
- Nomes, comentários e textos da tela em português.

## Mudou o visual de um efeito de propósito?

Os testes completos comparam cada efeito com as imagens de `tests/referencias`. Confira o resultado, rode `npm run test:atualizar` e inclua as imagens novas no mesmo _pull request_.
