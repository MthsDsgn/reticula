// Catálogo. Para incluir um efeito novo: crie o módulo nesta pasta e acrescente-o à lista.
import meiotom from './meiotom.js';
import planilha from './planilha.js';
import ascii from './ascii.js';
import dither from './dither.js';
import grade from './grade.js';
import blocos from './blocos.js';
import mosaico from './mosaico.js';
import glitch from './glitch.js';
import crt from './crt.js';
import pixelsort from './pixelsort.js';
import vidro from './vidro.js';
import camera from './camera.js';
import loop from './loop.js';
import caleidoscopio from './caleidoscopio.js';
import desfoque from './desfoque.js';
import recolorir from './recolorir.js';
import topografia from './topografia.js';
import pincelada from './pincelada.js';
import relevo from './relevo.js';
import rastreio from './rastreio.js';
import jornal from './jornal.js';
import movimento from './movimento.js';
import solarizacao from './solarizacao.js';
import cianotipo from './cianotipo.js';
import tricromia from './tricromia.js';
import filme from './filme.js';
import sopa from './sopa.js';
import halacao from './halacao.js';
import dupla from './dupla.js';
import ruttetra from './ruttetra.js';
import scanner from './scanner.js';
import aura from './aura.js';
import fotocopia from './fotocopia.js';
import ecos from './ecos.js';
import texto from './texto.js';
import textoblocos from './textoblocos.js';
import textopontos from './textopontos.js';
import colunas from './colunas.js';
import cmyk from './cmyk.js';
import brilho from './brilho.js';
import aberracao from './aberracao.js';
import jpeg from './jpeg.js';
import ajustes from './ajustes.js';
export const LISTA = [
  texto,
  textoblocos,
  textopontos,
  meiotom,
  cmyk,
  dither,
  ascii,
  planilha,
  fotocopia,
  solarizacao,
  cianotipo,
  tricromia,
  filme,
  sopa,
  halacao,
  dupla,
  glitch,
  crt,
  jpeg,
  pixelsort,
  ruttetra,
  vidro,
  camera,
  loop,
  caleidoscopio,
  scanner,
  ecos,
  desfoque,
  ajustes,
  recolorir,
  brilho,
  aberracao,
  aura,
  topografia,
  pincelada,
  relevo,
  blocos,
  mosaico,
  grade,
  colunas,
  rastreio,
  movimento,
  jornal,
];
export const EFEITOS = Object.fromEntries(LISTA.map(e => [e.id, e]));
export const CATEGORIAS = [...new Set(LISTA.map(e => e.cat))];
