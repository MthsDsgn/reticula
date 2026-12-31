// Teste da interface real: abre o programa, clica como uma pessoa e confere o resultado.
// Uso: npm run test:interface
const { app, BrowserWindow } = require('electron');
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
    confere(total === 34, `o catálogo mostra os 34 efeitos (${total})`);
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

    await roda("document.querySelector('#exportar').click()");
    await ate("document.querySelector('dialog').open", 'abre a janela de exportar');
  } catch (e) {
    confere(false, e.message);
  }
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nInterface: tudo certo');
  app.exit(falhas.length ? 1 : 0);
});
