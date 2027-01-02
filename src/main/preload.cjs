// Ponte entre a janela, que não tem acesso ao sistema, e o processo principal. Vira o objeto global `nativo`.
// gravar, png16 e fim só respondem durante os testes.
const { contextBridge, ipcRenderer: i } = require('electron');
contextBridge.exposeInMainWorld('nativo', {
  abrir: () => i.invoke('abrir'),
  salvar: d => i.invoke('salvar', d),
  pasta: () => i.invoke('pasta'),
  gravarEm: (n, d) => i.invoke('gravarEm', n, d),
  escolherVarias: () => i.invoke('escolherVarias'),
  lerDoLote: n => i.invoke('lerDoLote', n),
  abrirTexto: (t, e) => i.invoke('abrirTexto', t, e),
  mostrar: c => i.invoke('mostrar', c),
  gravar: (n, d) => i.invoke('teste:gravar', n, d),
  png16: (p, w, h) => i.invoke('teste:png16', p, w, h),
  fim: c => i.invoke('teste:fim', c),
});
