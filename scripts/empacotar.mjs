// Gera a versão pronta para usar em dist/. Uso: npm run dist [-- win32 | linux | darwin]
import { packager } from '@electron/packager';
import { copyFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const plataforma = process.argv[2] || 'win32';
const IDIOMAS = new Set(['pt-BR.pak', 'en-US.pak']);

const [pasta] = await packager({
  dir: '.',
  out: 'dist',
  overwrite: true,
  platform: plataforma,
  arch: 'x64',
  name: 'Reticula',
  executableName: 'Reticula',
  icon: 'assets/icones/icone',
  asar: false, // o protocolo app:// lê os arquivos direto da pasta
  prune: true,
  // Opcional: pasta com o .zip do Electron já baixado, para empacotar sem internet.
  electronZipDir: process.env.ELECTRON_ZIPS || undefined,
  // Só vão para o programa: src, assets, LICENSE e package.json. Não há dependências em tempo de execução.
  ignore: [/^\/(dist|tests|scripts|docs|node_modules)($|\/)/, /^\/\./, /^\/(eslint\.config|package-lock|README|CONTRIBUTING|CHANGELOG)/],
  win32metadata: {
    CompanyName: 'MtHs Design',
    FileDescription: 'Retícula, editor de efeitos para fotos e vídeos',
    ProductName: 'Retícula',
    InternalName: 'Reticula',
  },
});

// O Chromium traz dezenas de idiomas; o programa só usa português (e inglês como reserva).
if (plataforma !== 'darwin') {
  const locales = path.join(pasta, 'locales');
  for (const f of await readdir(locales)) if (!IDIOMAS.has(f)) await rm(path.join(locales, f));
}
await copyFile('docs/LEIA-ME.txt', path.join(pasta, 'LEIA-ME.txt'));
console.log(`Pronto: ${pasta}`);
