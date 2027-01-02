<div align="center">

<img src="assets/icones/icone.png" width="96" alt="Ícone do Retícula">

# Retícula

**Editor de efeitos para fotos e vídeos. Offline, gratuito e acelerado pela placa de vídeo.**

![Versão](https://img.shields.io/badge/vers%C3%A3o-1.7.0-black)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-black)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-black)](LICENSE)
[![Verificar](https://github.com/MthsDsgn/reticula/actions/workflows/verificar.yml/badge.svg)](https://github.com/MthsDsgn/reticula/actions/workflows/verificar.yml)

![Tela do Retícula com o Pontilhado retrô aplicado na foto de um gato](docs/imagens/interface.png)

</div>

## O que ele faz

O Retícula transforma fotos e vídeos com **43 efeitos**: tipografia animada, meio-tom, pontilhado com 72 algoritmos, ASCII, glitch, tela de tubo, cianótipo, dupla exposição, rastreio de movimento e outros. Você empilha efeitos, ajusta tudo ao vivo e exporta em alta.

- **Nada sai do seu computador.** O programa bloqueia qualquer acesso à internet.
- **Foto e vídeo.** Todos os efeitos funcionam nos dois, e uma foto pode virar vídeo animado.
- **Reconhece objetos sem internet.** Os rastreios identificam 80 tipos (pessoas, carros, animais, coisas) e acompanham cada um pelo vídeo.
- **A prévia é igual ao arquivo final**, mesmo em 4K.
- **Camadas** com opacidade, modos de mesclagem, histórico e comparação com o original.
- **Anima qualquer ajuste numérico**, de um valor a outro, e transforma a foto em vídeo.
- **Exporta** em PNG, PNG de 16 bits, JPEG, WebP, SVG, sequência de PNG e MP4 (H.264, com o som do vídeo original), e aplica os mesmos efeitos em várias fotos de uma vez.

![Doze efeitos aplicados na mesma foto](docs/imagens/efeitos.jpg)

<!-- GIF OU VÍDEO CURTO: grave o programa em uso, salve em docs/imagens/demonstracao.gif (até 10 MB)
     e tire esta linha e a de baixo do comentário.
![Demonstração do Retícula em uso](docs/imagens/demonstracao.gif)
-->

<details>
<summary><b>Lista completa dos 43 efeitos</b></summary>

| Aba          | Efeitos                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------ |
| Texto        | Texto, Texto em blocos, Texto em pontos                                                          |
| Impressão    | Meio-tom, Meio-tom CMYK, Pontilhado retrô, ASCII, Planilha, Fotocópia                            |
| Fotografia   | Solarização, Cianótipo, Tricromia, Filme experimental, Sopa de filme, Halação, Dupla exposição   |
| Sinal e tela | Glitch digital, Tela de tubo, JPEG corrompido, Pixel sort, Linhas em relevo                      |
| Distorção    | Vidro, Câmera, Loop infinito, Caleidoscópio, Scanner arrastado, Ecos de contorno                 |
| Luz e cor    | Desfoque de movimento, Ajustes de imagem, Recolorir, Brilho, Aberração cromática, Aura granulada |
| Textura      | Curvas de nível, Pinceladas, Relevo                                                              |
| Mosaico      | Blocos de montar, Mosaico de células, Grade de efeitos                                           |
| Gráfico      | Colunas de pixels, Rastreio de regiões, Rastreio de movimento, Recorte de jornal                 |

</details>

## Baixar e usar

1. Abra a página de [versões](https://github.com/MthsDsgn/reticula/releases) e baixe `Reticula-Windows.zip`.
2. Extraia a pasta inteira.
3. Dê dois cliques em `Reticula.exe`.

O programa não tem assinatura digital paga. Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações** e em **Executar assim mesmo**.

## Rodar pelo código

**Você precisa de:** [Node.js](https://nodejs.org/) 22.13 ou mais novo, [Git](https://git-scm.com/) e uma placa de vídeo com WebGL2 (praticamente todas desde 2012).

```bash
git clone https://github.com/MthsDsgn/reticula.git
cd reticula
npm ci
npm start
```

Na primeira vez, o Electron é baixado (cerca de 100 MB). Não há chaves, contas nem arquivo `.env` para configurar.

### Gerar o programa para Windows

```bash
npm run dist
```

O resultado fica em `dist/Reticula-win32-x64`. Para distribuir, compacte essa pasta em um `.zip`.

### Comandos

| Comando                  | O que faz                                            |
| ------------------------ | ---------------------------------------------------- |
| `npm start`              | Abre o programa                                      |
| `npm run dev`            | Abre com as ferramentas de desenvolvedor             |
| `npm test`               | Testa efeitos, controles e exportação                |
| `npm run test:completo`  | Também compara com as imagens de referência (demora) |
| `npm run test:interface` | Testa os botões da janela                            |
| `npm run lint`           | Procura erros no código                              |
| `npm run format`         | Formata o código                                     |
| `npm run dist`           | Gera o programa pronto em `dist/`                    |

## Tecnologias

- [Electron](https://www.electronjs.org/): janela e acesso a arquivos
- WebGL2 e GLSL: os efeitos, em 16 bits por canal
- WebCodecs e [mp4-muxer](https://github.com/Vanilagy/mp4-muxer): gravação de vídeo
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) e [YOLOX](https://github.com/Megvii-BaseDetection/YOLOX): reconhecimento de objetos no próprio computador
- JavaScript puro (módulos ES), HTML e CSS, sem framework e sem etapa de compilação

## Estrutura de pastas

```text
reticula/
├── assets/          Fontes, ícones, foto de exemplo e modelos de reconhecimento
├── docs/            Arquitetura, material de terceiros e imagens
├── scripts/         Empacotamento
├── src/
│   ├── main/        Processo principal: janela e arquivos
│   ├── motor/       Motor de imagem em WebGL2 e camadas
│   ├── efeitos/     Um arquivo por efeito e o catálogo
│   ├── ia/          Reconhecimento de objetos
│   ├── ui/          Interface, exportação e vídeo
│   └── terceiros/   Bibliotecas de fora, com licença
└── tests/           Testes automáticos e imagens de referência
```

Quer entender por dentro ou criar um efeito? Leia [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Contribuir

Ideias, problemas e efeitos novos são bem-vindos. Veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Créditos

- Vários efeitos foram inspirados nas ferramentas do [Artkit](https://artkit.cc). O Retícula é independente, não tem ligação com o Artkit e usa código próprio.
- O visual da interface foi inspirado no site do [Brunão](https://brunaodsgn.com.br).
- Fontes, fotos e bibliotecas: [docs/TERCEIROS.md](docs/TERCEIROS.md).

## Licença

[MIT](LICENSE) © 2026 MtHs Design
