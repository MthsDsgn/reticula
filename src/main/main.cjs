// Processo principal: cria a janela, bloqueia a internet e cuida de abrir e salvar arquivos.
const { app, BrowserWindow, ipcMain, dialog, protocol, net, session, shell, Menu } = require('electron');
const path = require('path'),
  fs = require('fs/promises'),
  { pathToFileURL } = require('url'),
  png16 = require('./png16.cjs');
const RAIZ = path.join(__dirname, '..', '..'),
  arg = n => process.argv.find(a => a.startsWith('--' + n)),
  TESTE = !!arg('testes'),
  BANCADA = arg('bancada=');
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
for (const s of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability', 'ignore-gpu-blocklist'])
  app.commandLine.appendSwitch(s);
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.commandLine.appendSwitch('no-proxy-server');
if (process.platform === 'win32') app.commandLine.appendSwitch('force_high_performance_gpu');
if (!TESTE && !BANCADA && !arg('automacao') && !app.requestSingleInstanceLock()) app.quit();
let janela;

/** Opções da linha de comando repassadas à página de testes. */
function consultaTestes() {
  const q = new URLSearchParams();
  if (arg('atualizar-referencias')) q.set('atualizar', '');
  if (arg('completo')) q.set('completo', '');
  const efeito = arg('efeito=');
  if (efeito) q.set('efeito', efeito.split('=')[1]);
  return q;
}
function criar() {
  janela = new BrowserWindow({
    width: 1480,
    height: 900,
    minWidth: 1100,
    minHeight: 680,
    show: !TESTE && !BANCADA,
    backgroundColor: '#000000',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#000000', symbolColor: '#d8cec3', height: 55 },
    title: 'Retícula',
    icon: path.join(RAIZ, 'assets', 'icones', 'icone.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  Menu.setApplicationMenu(null);
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  janela.webContents.on('will-navigate', e => e.preventDefault());
  if (TESTE || BANCADA || arg('log')) {
    const rel = path.join(RAIZ, 'tests', 'resultado.txt');
    if (TESTE) require('fs').writeFileSync(rel, '');
    janela.webContents.on('console-message', d => {
      console.log(d.message);
      if (TESTE) require('fs').appendFileSync(rel, d.message + '\r\n');
    });
  }
  if (arg('dev')) janela.webContents.openDevTools({ mode: 'detach' });
  janela.loadURL(
    TESTE
      ? `app://local/tests/suite.html?${consultaTestes()}`
      : BANCADA
        ? `app://local/tests/bancada.html?${BANCADA.slice(10)}`
        : `app://local/src/ui/index.html${arg('automacao') ? '?automacao' : ''}`,
  );
  let livre = false;
  janela.on('close', async e => {
    if (livre || TESTE || BANCADA) return;
    e.preventDefault();
    const sujo = await janela.webContents.executeJavaScript('window.__alterado?.()').catch(() => false);
    if (sujo) {
      const { response } = await dialog.showMessageBox(janela, {
        type: 'question',
        buttons: ['Sair sem exportar', 'Voltar'],
        defaultId: 1,
        cancelId: 1,
        title: 'Retícula',
        message: 'Há edições que você ainda não exportou.',
      });
      if (response) return;
    }
    livre = true;
    janela.close();
  });
}
app.whenReady().then(() => {
  // O programa é offline: qualquer pedido à internet é cancelado.
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) =>
    cb({ cancel: true }),
  );
  protocol.handle('app', async r => {
    const u = new URL(r.url),
      f = path.normalize(path.join(RAIZ, decodeURIComponent(u.pathname)));
    if (!f.startsWith(RAIZ + path.sep)) return new Response('', { status: 403 });
    const resp = await net.fetch(pathToFileURL(f).toString()).catch(() => null);
    if (!resp) return new Response('', { status: 404 });
    // Estes cabeçalhos isolam a página, o que libera vários núcleos para o detector de objetos.
    const cab = new Headers(resp.headers);
    cab.set('Cross-Origin-Opener-Policy', 'same-origin');
    cab.set('Cross-Origin-Embedder-Policy', 'require-corp');
    return new Response(resp.body, { status: resp.status, headers: cab });
  });
  criar();
});
app.on('second-instance', () => {
  if (janela) {
    janela.isMinimized() && janela.restore();
    janela.focus();
  }
});
app.on('window-all-closed', () => app.quit());
const IMGS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'avif'],
  VIDS = ['mp4', 'webm', 'mov', 'm4v'];
ipcMain.handle('abrir', async () => {
  const r = await dialog.showOpenDialog(janela, {
    title: 'Abrir imagem ou vídeo',
    properties: ['openFile'],
    filters: [
      { name: 'Imagens e vídeos', extensions: [...IMGS, ...VIDS] },
      { name: 'Imagens', extensions: IMGS },
      { name: 'Vídeos', extensions: VIDS },
    ],
  });
  if (r.canceled) return null;
  return { nome: path.basename(r.filePaths[0]), dados: await fs.readFile(r.filePaths[0]) };
});
ipcMain.handle('salvar', async (_, { nome, ext, dados, px16, w, h, alfa }) => {
  const r = await dialog.showSaveDialog(janela, {
    title: 'Exportar',
    defaultPath: path.join(
      app.getPath(ext === 'mp4' ? 'videos' : ['hex', 'json'].includes(ext) ? 'documents' : 'pictures'),
      nome + '.' + ext,
    ),
    filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
  });
  if (r.canceled) return null;
  const b = px16 ? await png16(px16, w, h, { alfa }) : typeof dados === 'string' ? Buffer.from(dados, 'utf8') : Buffer.from(dados);
  await fs.writeFile(r.filePath, b);
  return { caminho: r.filePath, bytes: b.length };
});
// Lote e sequência de quadros: só se grava dentro da última pasta que a pessoa escolheu.
let pastaSaida = null;
ipcMain.handle('pasta', async () => {
  const r = await dialog.showOpenDialog(janela, { title: 'Escolher a pasta de saída', properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : (pastaSaida = r.filePaths[0]);
});
ipcMain.handle('gravarEm', async (_, nome, d) => {
  if (!pastaSaida) throw new Error('escolha uma pasta');
  const limpo = [...path.basename(String(nome))].map(c => (c < ' ' || '<>:"/\\|?*'.includes(c) ? '_' : c)).join('');
  if (!limpo || limpo.startsWith('.')) throw new Error('nome de arquivo inválido');
  const { ext: e, name } = path.parse(limpo);
  let f = path.join(pastaSaida, limpo);
  // nunca apaga um arquivo que já existia: acrescenta um número
  for (let i = 2; ; i++) {
    try {
      await fs.writeFile(f, Buffer.from(d), { flag: 'wx' });
      return f;
    } catch (erro) {
      if (erro.code !== 'EEXIST') throw erro;
      f = path.join(pastaSaida, `${name} ${i}${e}`);
    }
  }
});
let lote = [];
ipcMain.handle('escolherVarias', async () => {
  const r = await dialog.showOpenDialog(janela, {
    title: 'Escolher as imagens',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Imagens', extensions: IMGS }],
  });
  lote = r.canceled ? [] : r.filePaths;
  return lote.map(f => path.basename(f));
});
ipcMain.handle('lerDoLote', async (_, i) => await fs.readFile(lote[i]));
ipcMain.handle('abrirTexto', async (_, titulo, extensoes) => {
  const r = await dialog.showOpenDialog(janela, {
    title: String(titulo),
    properties: ['openFile'],
    filters: [{ name: 'Arquivos', extensions: extensoes.map(String) }],
  });
  return r.canceled ? null : { nome: path.basename(r.filePaths[0]), texto: (await fs.readFile(r.filePaths[0], 'utf8')).slice(0, 4e6) };
});
ipcMain.handle('mostrar', (_, c) => shell.showItemInFolder(c));
if (TESTE || BANCADA) {
  ipcMain.handle('teste:gravar', async (_, n, d) => {
    const f = path.join(RAIZ, 'tests', n);
    await fs.mkdir(path.dirname(f), { recursive: true });
    await fs.writeFile(f, Buffer.from(d));
  });
  ipcMain.handle('teste:png16', async (_, px, w, h) => await png16(px, w, h));
  ipcMain.handle('teste:fim', (_, c) => app.exit(c));
}
