# Arquitetura do Retícula

Aplicativo Electron (janela própria, sem navegador à parte) com motor de imagem em WebGL2. No Windows, o WebGL2 roda sobre Direct3D 11, o que cobre NVIDIA, AMD e Intel sem instalar nada.

**Por que não Python + Qt?** O motor em shaders é mais rápido, usa menos memória e dispensa ambiente Python. O custo é o tamanho do pacote, já que o Electron inclui o Chromium.

| Pasta           | Função                                                     |
| --------------- | ---------------------------------------------------------- |
| `src/main`      | Janela, abrir e salvar arquivos, PNG de 16 bits            |
| `src/motor`     | Motor de GPU, biblioteca de shaders, pilha de camadas      |
| `src/efeitos`   | Um arquivo por efeito e `indice.js`, que é o catálogo      |
| `src/ui`        | Interface e gravação de vídeo (`video.js`)                 |
| `src/terceiros` | Bibliotecas de fora, com a licença ao lado                 |
| `assets`        | Fontes, ícones e foto de exemplo                           |
| `scripts`       | Empacotamento                                              |
| `tests`         | Testes automáticos, imagens de referência e bancada visual |

## Regras do motor

- Cálculo em ponto flutuante de 16 bits por canal.
- `U` é a unidade de medida: 1/1000 do maior lado. Medidas em "px" usam `U`, e por isso a prévia e a exportação em 4K têm a mesma composição.
- Redimensionamento por Lanczos-3. Ao ampliar, a foto cresce primeiro e o efeito é desenhado depois, já no tamanho final.
- Durante o arraste de um controle a prévia usa até 1100 px. Ao soltar, volta à resolução cheia (até 4096 px).

## Segunda foto e quadros anteriores

- `src/motor/imagens.js` guarda as fotos extras. O parâmetro `{ t: 'imagem', k, n, d: null }` cria o seletor no painel, e a camada guarda só um código, então desfazer continua leve. No efeito, `texturaDe(ctx.m, ctx.p.foto)` devolve a textura ou `null`.
- `src/motor/historico.js` guarda quadros anteriores do vídeo. `instantes(ctx, [0.2, 0.1])` devolve a imagem de 0,2 e de 0,1 segundo atrás. O efeito declara `antes(v)` com esses tempos, para o programa buscá-los quando o vídeo está pausado.
- `src/motor/fontes.js` carrega as fontes do programa antes do primeiro desenho. `src/efeitos/textobase.js` mede e pinta as letras, e traz os parâmetros comuns aos efeitos de texto.
- `src/efeitos/reticulas.js` reúne os algoritmos de pontilhado. Um novo é uma linha: `nucleo` para difusão de erro ou `limiar` para um padrão. Os padrões são equalizados, então a luz média da foto se mantém.
- Um controle numérico animado fica em `camada.anim[k] = { de, para, curva, modo, voltas }`, e `pilha.js` calcula o valor do instante.
- Um efeito com `vetorial` sai em SVG: quando `ctx.vetor` existe, ele escreve `ctx.vetor.svg`.
- `src/efeitos/pecas.js` tem o grão usado pelos efeitos fotográficos.

## Como criar um efeito

1. Crie `src/efeitos/meuefeito.js`:

```js
import { faixa } from '../motor/contexto.js';
export default {
  id: 'meuefeito',
  nome: 'Meu efeito',
  ref: '',
  cat: 'Luz e cor',
  desc: 'Escurece a imagem.',
  params: [faixa('forca', 'Força', 0, 1, 0.01, 0.5)],
  glsl: `void main(){ vec4 c = texture(T, uv); o = vec4(c.rgb * (1. - p_forca), c.a); }`,
};
```

| Campo                        | Para que serve                                                     |
| ---------------------------- | ------------------------------------------------------------------ |
| `params`                     | Controles do painel. Cada um vira o uniform `p_<chave>` no shader. |
| `glsl` ou `render(ctx)`      | O desenho: um shader só, ou várias etapas.                         |
| `modelos`                    | Modelos prontos: `['Nome', { valores }]`.                          |
| `anima(v, t, o)` e `mexe(v)` | Animação e se ela está ativa com os valores atuais.                |
| `ref`                        | Palavras a mais para a busca. Pode ficar vazio.                    |

2. Importe e acrescente à `LISTA` em `src/efeitos/indice.js`. A miniatura, os controles, o histórico e a exportação aparecem sozinhos.

Efeitos com várias etapas usam `render(ctx)` no lugar de `glsl`. Veja `desfoque.js` e `dither.js`.

## Animação e vídeo

- Um efeito se anima com `anima(valores, t, o)`, que devolve os valores daquele instante. `fase(vel, t, o)` fecha o ciclo quando o vídeo deve repetir sem emenda.
- A barra de tempo só aparece quando há algo que se move: um efeito com `anima` ou um vídeo aberto.
- O MP4 (H.264) é montado quadro a quadro no computador, pelo codificador do próprio Electron. O áudio do vídeo original é mantido.

## Rastreios

Os dois rastreios usam as mesmas peças:

- **`src/ia/`: objetos.** `trabalhador.js` roda o modelo YOLOX num Web Worker, com ONNX Runtime em WebAssembly. `objetos.js` percorre o vídeo inteiro num elemento à parte (um quadro a cada 0,1 a 0,2 s, começando perto do ponto da tela) e liga as caixas em caminhos. Como o caminho usa o antes e o depois, o resultado é igual na prévia, ao pular no tempo e na exportação.
- **`src/efeitos/deteccao.js`: movimento e destaques.** Um ponto só conta como movimento se for diferente de quatro quadros anteriores, do mais próximo a 0,9 s atrás. Antes de comparar, o deslocamento, o zoom e o giro da câmera são estimados e descontados.
- **`src/efeitos/seguidor.js`: identidade.** Casa as regiões de um quadro com as do anterior, usando posição prevista, tamanho e velocidade. O estado fica preso à camada (`WeakMap`) e é refeito quando o tempo volta ou pula.
- **`src/efeitos/marcas.js`: desenho.** Tudo é sorteado pelo número da região, então cor, texto e ligações não trocam de um quadro ao outro.

Mais detalhes:

- A exportação chama `src/ui/preparar.js`, que espera a análise terminar.
- As grades de leitura têm tamanho fixo (160, 220 ou 224 células no lado maior), iguais na prévia e na exportação. A suavização usa segundos, não quadros.
- Em foto não há memória: a animação é calculada só a partir do instante, por isso o ciclo fecha.
- O processo principal envia os cabeçalhos COOP e COEP. Sem eles, o detector usaria um núcleo só do processador.
- Parâmetros com `soVideo` ou `soFoto` só aparecem no tipo de arquivo certo. A condição `q(valores, video)` de cada controle também recebe se há um vídeo aberto.

## Testes

| Comando                  | O que faz                                                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `npm test`               | Aplica todos os efeitos e modelos, testa os extremos dos controles, a exportação e o vídeo. Funciona em qualquer computador. |
| `npm run test:completo`  | Também compara cada efeito com `tests/referencias` e procura controles que não mudam nada.                                   |
| `npm run test:interface` | Abre a janela, clica em todos os efeitos e confere desfazer, segunda foto e exportar.                                        |
| `npm run test:atualizar` | Aceita o visual atual como nova referência. Use só depois de conferir a mudança.                                             |

Para conferir só um efeito, passe o nome do arquivo dele: `npm run test:completo -- --efeito=ascii`.

As referências foram geradas em Linux, com desenho por software. Em outra placa de vídeo, ou sem as mesmas fontes instaladas, o Recorte de jornal e algumas fontes do ASCII podem acusar diferença no teste completo sem haver defeito.

`tests/bancada.html` monta folhas de comparação a partir de um `tests/plano.json`: `npx electron . --bancada=plano=plano.json`.

## Interface

- Visual monocromático, em preto e prata, para não influenciar a leitura das cores da imagem. A luz de fundo só se move na tela inicial.
- `index.html` tem a estrutura, `estilo.css` o visual (as cores ficam em `:root`), `app.js` o comportamento e `esfera.js` a esfera do painel de baixo.
- A janela não usa a barra de título do Windows. Os botões de minimizar, maximizar e fechar são desenhados pelo sistema sobre o topo (`titleBarOverlay`), e o topo serve para arrastar a janela.
- Fontes, fotos e bibliotecas de fora estão listadas em [TERCEIROS.md](TERCEIROS.md).
