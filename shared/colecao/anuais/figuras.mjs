// Small original vector drawings. The only inputs are enum-like names; no user SVG/HTML.
const leaf = '#5d8762',
  sun = '#e8b94e',
  ink = '#374b49',
  water = '#6aa5af',
  clay = '#ca745d',
  paper = '#fff9e9';
const symbols = {
  pato: [
    'pato',
    `<path fill="${sun}" d="M13 53q13 4 24-3c-8-21 20-31 24-12l12 4-13 5c-4 22-39 22-47 6Z"/><circle cx="53" cy="37" r="2" fill="${ink}"/><path d="M24 55q9 5 15-2"/>`,
  ],
  onda: [
    'onda',
    `<path d="M7 45q12-18 23 0t23 0 23 0M8 55q12-12 23 0t23 0 22 0" stroke="${water}"/>`,
  ],
  pano: [
    'pano',
    `<path d="M13 29l49-5 8 36-50 6z" fill="${clay}"/><path d="M18 38l45-5M21 53l44-4" stroke="${paper}"/>`,
  ],
  janela: [
    'janela',
    `<rect x="16" y="17" width="48" height="48" rx="3" fill="${water}"/><path d="M40 17v48M16 41h48M11 67h59"/>`,
  ],
  gota: [
    'gota',
    `<path d="M40 13q-4 12-14 25c-20 27 30 40 30 11 0-12-10-20-16-36Z" fill="${water}"/>`,
  ],
  lua: ['lua', `<path d="M58 18c-32-5-47 31-24 45q16 10 32-5C40 62 34 31 58 18Z" fill="${sun}"/>`],
  sol: [
    'sol',
    `<circle cx="40" cy="41" r="17" fill="${sun}"/><path d="M40 8v8m0 50v8M9 41h8m46 0h8M17 17l6 6m34 34 6 6m0-46-6 6m-34 34-6 6"/>`,
  ],
  flor: [
    'flor',
    `<path d="M40 47v23m0-7q-20-1-22-13 16-2 22 13" fill="${leaf}"/>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="40" cy="25" rx="9" ry="14" fill="${clay}" transform="rotate(${a} 40 34)"/>`).join('')}<circle cx="40" cy="34" r="8" fill="${sun}"/>`,
  ],
  folha: [
    'folha',
    `<path d="M16 57Q8 22 65 15 65 63 23 60Z" fill="${leaf}"/><path d="M13 66l42-41m-27 29 1-14m7 7 14-1"/>`,
  ],
  arvore: [
    'árvore',
    `<path d="M35 46h10l3 24H32Z" fill="${clay}"/><path d="M19 49C6 35 19 24 26 24c1-20 26-20 30-3 19 1 22 31 4 33-14 2-31 3-41-5Z" fill="${leaf}"/>`,
  ],
  banco: [
    'banco',
    `<rect x="14" y="29" width="52" height="9" rx="2" fill="${clay}"/><path d="M19 38v23m42-23v23M13 47h54M22 52v12m37-12v12"/>`,
  ],
  seta: ['seta', `<path d="M12 37h36V24l22 17-22 17V46H12Z" fill="${water}"/>`],
  prato: [
    'prato',
    `<ellipse cx="40" cy="43" rx="30" ry="20" fill="${paper}"/><ellipse cx="40" cy="43" rx="23" ry="13"/>`,
  ],
  circulo: ['círculo', `<circle cx="40" cy="41" r="25" fill="${sun}"/>`],
  quadrado: ['quadrado', `<rect x="17" y="18" width="47" height="47" fill="${water}"/>`],
  triangulo: ['triângulo', `<path d="M40 15 68 64H12Z" fill="${clay}"/>`],
  carta: [
    'carta',
    `<rect x="10" y="23" width="60" height="39" rx="3" fill="${paper}"/><path d="m12 26 28 21 28-21M12 60l18-17m38 17L50 43"/>`,
  ],
  ponte: [
    'ponte',
    `<path d="M9 51q31-36 62 0v6q-31-31-62 0Z" fill="${clay}"/><path d="M14 44V30m17 2V21m18 11V21m17 23V30M9 35q31-26 62 0M8 65q10-6 21 0t21 0 21 0"/>`,
  ],
};
export const signAlt = (names) => names.map((k) => symbols[k][0]).join(', ');
export function storySVG(names) {
  const n = names.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n * 80 + 20} 86" role="img" aria-label="Desenho: ${signAlt(names)}"><rect width="100%" height="100%" rx="9" fill="#eaf1e6"/>${names.map((k, i) => `<g transform="translate(${10 + i * 80} 0)" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${symbols[k][1]}</g>`).join('')}</svg>`;
}
