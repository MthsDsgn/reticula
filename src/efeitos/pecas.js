// Peças de GLSL usadas pelos efeitos fotográficos.
/** Grão orgânico, de -.5 a .5. tam em milésimos do lado maior. */
export const GRAO = `
  float grao(float tam, float s) {
    vec2 p=uv*R/(U*tam)+s*vec2(17.3,9.1);
    return (vnoise(p)+vnoise(p*2.1+41.)+vnoise(rot(.6)*p*.55+11.)*.6)/2.6-.5;
  }
`;
export const quadro24 = t => Math.floor(t * 24) % 997;
