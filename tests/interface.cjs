// Teste da interface real: abre o programa, clica como uma pessoa e confere o resultado.
// Uso: npm run test:interface
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
process.argv.push('--automacao');
require('../src/main/main.cjs');

const espera = ms => new Promise(r => setTimeout(r, ms));
const falhas = [];
const confere = (certo, texto) => {
  console.log(`${certo ? 'ok     ' : 'FALHOU '} ${texto}`);
  if (!certo) falhas.push(texto);
};

app.whenReady().then(async () => {
  try {
    const janela = BrowserWindow.getAllWindows()[0] || (await new Promise(r => app.once('browser-window-created', (_, w) => r(w))));
    janela.webContents.on('console-message', d => d.level === 'error' && confere(false, `erro no console: ${d.message.slice(0, 200)}`));
    const roda = codigo => janela.webContents.executeJavaScript(codigo, true);
    const ate = async (codigo, texto, limite = 60000) => {
      const inicio = Date.now();
      while (Date.now() - inicio < limite) {
        if (await roda(codigo).catch(() => false)) return confere(true, texto);
        await espera(200);
      }
      confere(false, texto);
    };
    const efeitos = 'window.__app.estado().camadas.map(c => c.efeito).join()';

    await ate('!!window.__app', 'a interface carrega');
    await roda("document.querySelector('#exemplo').click()");
    await ate('window.__app.estado().doc.w === 451', 'a foto de exemplo abre');

    const total = await roda("document.querySelectorAll('.ef').length");
    confere(total === 43, `o catálogo mostra os 43 efeitos (${total})`);
    for (const id of await roda("[...document.querySelectorAll('.ef')].map(e => e.dataset.id)")) {
      await roda(`document.querySelector('.ef[data-id=${id}] > button').click()`);
      await espera(150);
      const aviso = await roda("document.querySelector('#aviso').className === 'erro'");
      confere((await roda(efeitos)) === id && !aviso, `aplica ${id}`);
    }

    // o rastreio reconhece o gato da foto de exemplo sem travar a tela
    await roda("window.__app.aplicar('movimento')");
    await ate(
      "document.querySelector('#analise').hidden === false || window.__app.objetos().length > 0",
      'a procura por objetos começa',
      8000,
    );
    await ate("window.__app.objetos().includes('gato')", 'reconhece o gato da foto de exemplo');
    await ate("document.querySelector('#analise').hidden", 'o aviso de análise some no fim');

    await roda("document.querySelector('.ef[data-id=crt] .soma').click()");
    await ate(`${efeitos} === 'jornal,crt' || ${efeitos}.endsWith(',crt')`, 'soma um efeito por cima');
    await roda("document.querySelector('#desfazer').click()");
    await ate(`!${efeitos}.includes('crt')`, 'desfaz');
    await roda("document.querySelector('#refazer').click()");
    await ate(`${efeitos}.includes('crt')`, 'refaz');

    await roda("window.__app.aplicar('dupla')");
    await roda(
      "fetch('../../assets/icones/icone.png').then(r => r.blob()).then(b => document.querySelector('.foto').usar(new File([b], 'segunda.png')))",
    );
    await ate('!!window.__app.estado().camadas.at(-1).v.foto', 'aceita a segunda foto na dupla exposição');

    // animar um controle transforma a foto em vídeo
    await roda("window.__app.aplicar('meiotom')");
    await roda('document.querySelector(\'[aria-label="Animar Escala"]\').click()');
    await ate(
      "!document.querySelector('#tempo').hidden && document.querySelectorAll('.movendo input[type=range]').length === 3",
      'anima um ajuste',
    );
    await roda('document.querySelector(\'[aria-label="Parar de animar Escala"]\').click()');
    await ate("!document.querySelector('.movendo')", 'para de animar o ajuste');

    // o cadeado segura o ajuste no sorteio
    await roda("document.querySelectorAll('#corpo .fer')[0].click()");
    const antes = await roda('JSON.stringify(window.__app.estado().camadas.at(-1).v)');
    for (let i = 0; i < 6; i++) await roda("[...document.querySelectorAll('.tit button')].find(b => b.textContent === 'Sortear').click()");
    const v = JSON.parse(await roda('JSON.stringify(window.__app.estado().camadas.at(-1).v)'));
    confere(JSON.stringify(v) !== antes && v.forma === JSON.parse(antes).forma, 'sorteia os ajustes e respeita o cadeado');
    confere(await roda("document.querySelector('#aviso').className !== 'erro'"), 'o sorteio não dá erro');

    // paletas
    await roda("window.__app.aplicar('dither')");
    await roda("[...document.querySelectorAll('#corpo .chips button')].find(b => b.textContent === 'Paleta').click()");
    const paleta = 'window.__app.estado().camadas.at(-1).v.paleta.join()';
    const p0 = await roda(paleta);
    await roda("[...document.querySelectorAll('.acoesPaleta button')].find(b => b.textContent === 'Da imagem').click()");
    const p1 = await roda(paleta);
    confere(p1 !== p0 && /^#[0-9a-f]{6}/.test(p1), `monta a paleta com as cores da imagem (${p1})`);
    ipcMain.removeHandler('abrirTexto');
    ipcMain.handle('abrirTexto', () => ({ nome: 'a.gpl', texto: 'GIMP Palette\nName: x\n#\n 255 0 0 vermelho\n  0 0 255 azul\n' }));
    await roda("[...document.querySelectorAll('.acoesPaleta button')].find(b => b.textContent === 'Importar').click()");
    await ate(`${paleta} === '#ff0000,#0000ff'`, 'importa paleta do GIMP');

    // exportação em vetor, em lote e em sequência, gravando de verdade em uma pasta temporária
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'reticula-'));
    const { dialog } = require('electron');
    const fotos = ['cafe.png', 'astronauta.png'].map(f => path.join(__dirname, 'imagens', f));
    dialog.showOpenDialog = async (_, o) => ({ canceled: false, filePaths: o.properties.includes('openDirectory') ? [pasta] : fotos });
    dialog.showSaveDialog = async (_, o) => ({ canceled: false, filePath: path.join(pasta, path.basename(o.defaultPath)) });
    const clica = t => roda(`[...document.querySelectorAll('dialog button')].find(b => b.textContent === '${t}').click()`);
    const exporta = async (formato, botao) => {
      await roda("document.querySelector('#exportar').click()");
      await clica(formato);
      await clica(botao);
    };
    const ateArquivo = async (fn, texto) => {
      const t = Date.now();
      while (Date.now() - t < 90000 && !fn()) await espera(200);
      confere(fn(), texto);
    };
    await exporta('SVG', 'Salvar arquivo');
    const svg = path.join(pasta, 'exemplo-reticula.svg');
    await ateArquivo(() => fs.existsSync(svg) && fs.readFileSync(svg, 'utf8').endsWith('</svg>'), 'exporta SVG');
    await espera(300);
    await exporta('PNG', 'Aplicar em várias imagens');
    await ateArquivo(
      () => fs.readdirSync(pasta).filter(f => /^(cafe|astronauta)-reticula\.png$/.test(f)).length === 2,
      'aplica em várias imagens',
    );
    await ate("!document.querySelector('dialog').open", 'o lote fecha a janela');
    await exporta('PNG', 'Aplicar em várias imagens');
    await ateArquivo(() => fs.existsSync(path.join(pasta, 'cafe-reticula 2.png')), 'o lote não apaga arquivos que já existiam');
    await ate("!document.querySelector('dialog').open", 'o segundo lote fecha a janela');
    await roda("window.__app.aplicar('textoblocos')");
    await roda("Object.assign(document.querySelector('#dur'), { value: '1' }).onchange({ target: document.querySelector('#dur') })");
    await exporta('Sequência PNG', 'Escolher pasta');
    await ateArquivo(() => fs.readdirSync(pasta).filter(f => /-00\d\d\.png$/.test(f)).length === 30, 'grava a sequência de 30 quadros');
    await ate("!document.querySelector('dialog').open", 'a sequência fecha a janela');
    fs.rmSync(pasta, { recursive: true, force: true });

    for (let i = 0; i < 8; i++) {
      await roda("document.querySelector('#surpresa').click()");
      await espera(250);
    }
    confere(await roda("document.querySelector('#aviso').className !== 'erro'"), 'efeito surpresa');

    await roda("document.querySelector('#exportar').click()");
    await ate("document.querySelector('dialog').open", 'abre a janela de exportar');
  } catch (e) {
    confere(false, e.message);
  }
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nInterface: tudo certo');
  app.exit(falhas.length ? 1 : 0);
});
