// Fontes que acompanham o programa. Carregam antes do primeiro desenho, para o texto nunca sair com outra letra.
const ARQUIVOS = [
  ['Aspekta', 'aspekta-variavel', '100 900'],
  ['Anton', 'anton', '400'],
  ['Archivo Black', 'archivo-black', '400'],
  ['Bebas Neue', 'bebas-neue', '400'],
  ['Rubik Mono One', 'rubik-mono-one', '400'],
  ['Unbounded', 'unbounded-400', '400'],
  ['Unbounded', 'unbounded-700', '700'],
  ['Unbounded', 'unbounded-900', '900'],
  ['Playfair Display', 'playfair-400', '400'],
  ['Playfair Display', 'playfair-700', '700'],
  ['Playfair Display', 'playfair-900', '900'],
  ['Space Mono', 'space-mono-400', '400'],
  ['Space Mono', 'space-mono-700', '700'],
];
await Promise.all(
  ARQUIVOS.map(async ([nome, arquivo, weight]) => {
    const f = new FontFace(nome, `url(${new URL(`../../assets/fontes/${arquivo}.woff2`, import.meta.url)})`, { weight });
    document.fonts.add(await f.load());
  }),
);
export const FONTES = [...new Set(ARQUIVOS.map(a => a[0]))];
/** Fontes com mais de um peso. Nas outras, o controle de peso não aparece. */
export const COM_PESO = new Set(['Aspekta', 'Unbounded', 'Playfair Display', 'Space Mono']);
