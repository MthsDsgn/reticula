// Desenhos SVG da interface, em uma grade de 16 × 16.

/** Ícone de cada categoria do catálogo. */
export const ICONES_CATEGORIA = {
  Todos: '<circle cx="8" cy="8" r="5.500"/><path d="m10 6-1.200 2.800L6 10l1.200-2.800z"/>',
  Impressão:
    '<circle cx="4.500" cy="4.500" r="2"/><circle cx="11.500" cy="4.500" r="1.200"/><circle cx="4.500" cy="11.500" r="1.200"/><circle cx="11.500" cy="11.500" r="2"/>',
  Fotografia:
    '<rect x="1.800" y="4.300" width="12.400" height="9" rx="2"/><path d="M5.300 4.300 6.500 2.400h3l1.200 1.900"/><circle cx="8" cy="8.700" r="2.500"/>',
  'Sinal e tela': '<path d="M1.500 8h2.200l1.800-4.500 3 9 2-6 1.200 1.500h2.800"/>',
  Distorção: '<path d="M2 5c2-2.500 4-2.500 6 0s4 2.500 6 0M2 11c2-2.500 4-2.500 6 0s4 2.500 6 0"/>',
  'Luz e cor':
    '<circle cx="8" cy="8" r="2.600"/><path d="M8 1.800v1.400M8 12.800v1.400M1.800 8h1.400M12.800 8h1.400M3.600 3.600l1 1M11.400 11.400l1 1M12.400 3.600l-1 1M4.600 11.400l-1 1"/>',
  Textura: '<path d="M8 2 2 5.200 8 8.400l6-3.200zM2 8.200l6 3.200 6-3.200M2 11.200l6 3.200 6-3.200"/>',
  Mosaico:
    '<rect x="2.500" y="2.500" width="4.500" height="4.500" rx="1.200"/><rect x="9" y="2.500" width="4.500" height="4.500" rx="1.200"/><rect x="2.500" y="9" width="4.500" height="4.500" rx="1.200"/><rect x="9" y="9" width="4.500" height="4.500" rx="1.200"/>',
  Texto: '<path d="M3 5V3h10v2M8 3v10M6 13h4"/>',
  Gráfico: '<path d="M2.500 5.500v-3h3M10.500 2.500h3v3M13.500 10.500v3h-3M5.500 13.500h-3v-3M6 8h4M8 6v4"/>',
};

/** Botões das camadas. */
export const ICONES_CAMADA = {
  cadeado:
    '<svg viewBox="0 0 16 16"><rect x="3.500" y="7" width="9" height="6.500" rx="1.600"/><path d="M5.500 7V5a2.500 2.500 0 0 1 5 0v2"/></svg>',
  relogio: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.500"/><path d="M8 5v3l2 1.500"/></svg>',
  olho: '<svg viewBox="0 0 16 16"><path d="M1.500 8S4 3.500 8 3.500 14.500 8 14.500 8 12 12.500 8 12.500 1.500 8 1.500 8Z"/><circle cx="8" cy="8" r="2"/></svg>',
  cima: '<svg viewBox="0 0 16 16"><path d="m4 9.500 4-4 4 4"/></svg>',
  baixo: '<svg viewBox="0 0 16 16"><path d="m4 6.500 4 4 4-4"/></svg>',
  x: '<svg viewBox="0 0 16 16"><path d="m4.500 4.500 7 7M11.500 4.500l-7 7"/></svg>',
};
