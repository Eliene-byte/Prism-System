// Black outlines, position and labels make the diagrams readable without colour.
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const ink = '#344a54',
  accent = '#729e90',
  rule = '#8c9ca1';
const rect = (x, y, w, h, fill, stroke = ink) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}"/>`;
const line = (x, y, X, Y, color = ink, width = 1) =>
  `<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${width}"/>`;
const label = (x, y, text, anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${ink}" font-family="sans-serif" font-size="13">${esc(text)}</text>`;
export function diagramAlt(f) {
  switch (f.kind) {
    case 'faixa':
      return `Faixa de ${f.length} cm dividida em ${f.parts} partes iguais, ${f.marked} hachuradas.`;
    case 'planta':
      return `Planta quadriculada de ${f.w} por ${f.h} cm${f.cut ? `, com canto de 2 por ${f.cut} cm retirado` : ''}. Cada célula representa 1 cm².`;
    case 'triangulo':
      return `Triângulo retângulo com catetos de ${f.h} e ${f.w} dm e hipotenusa não medida.`;
    case 'barras':
      return `Barras a partir de zero, em ${f.unit}: ${f.labels.map((v, i) => v + ' = ' + f.values[i]).join('; ')}.`;
    case 'cadeia':
      return `Do recurso a quem consome: ${f.names.join(' → ')}.`;
    case 'malha':
      return `Mapa com norte para cima. ${f.points.map(([name, x, y]) => name + ': coluna ' + x + ', linha ' + y).join('; ')}.`;
    default:
      throw Error('Esquema não reconhecido');
  }
}
export function diagramSVG(f) {
  let body = '',
    h = 112;
  switch (f.kind) {
    case 'faixa': {
      h = 76;
      const w = 320 / f.parts;
      for (let i = 0; i < f.parts; i++)
        body += rect(20 + i * w, 18, w, 30, i < f.marked ? 'url(#marcas)' : '#fff');
      body += label(180, 68, `${f.length} cm · ${f.parts} partes iguais`);
      break;
    }
    case 'planta': {
      h = 146;
      const u = Math.min(255 / f.w, 98 / f.h),
        x = (360 - u * f.w) / 2,
        y = 20;
      body = rect(x, y, u * f.w, u * f.h, '#d5e6dd');
      for (let i = 1; i < f.w; i++) body += line(x + i * u, y, x + i * u, y + f.h * u, rule);
      for (let i = 1; i < f.h; i++) body += line(x, y + i * u, x + f.w * u, y + i * u, rule);
      if (f.cut) body += rect(x + (f.w - 2) * u, y, 2 * u, f.cut * u, '#fff');
      body +=
        label(180, y + f.h * u + 20, `${f.w} cm`) +
        label(x - 8, y + (f.h * u) / 2, `${f.h} cm`, 'end');
      if (f.cut) body += label(x + f.w * u + 6, y + 14, 'recorte', 'start');
      break;
    }
    case 'triangulo': {
      h = 124;
      const u = Math.min(200 / f.w, 82 / f.h),
        x = 104,
        y = 96;
      body =
        `<path d="M${x} ${y - f.h * u}V${y}h${f.w * u}Z" stroke="${ink}" fill="#d5e6dd" stroke-width="2"/>` +
        rect(x, y - 8, 8, 8, 'none') +
        label(x - 8, 60, f.h + ' dm', 'end') +
        label(x + (f.w * u) / 2, 116, f.w + ' dm') +
        label(x + f.w * u * 0.58, 51, '?');
      break;
    }
    case 'barras': {
      h = 28 + f.values.length * 28;
      const max = Math.max(...f.values),
        x = 99;
      body = line(x, 8, x, h - 20) + label(x, h - 3, '0');
      f.values.forEach((v, i) => {
        const y = 10 + i * 28,
          w = (177 * v) / max;
        body +=
          label(x - 7, y + 13, f.labels[i], 'end') +
          rect(x, y, w, 16, i % 2 ? 'url(#marcas)' : accent) +
          label(x + w + 7, y + 13, `${v}${f.unit === '°C' ? ' °C' : ''}`, 'start');
      });
      break;
    }
    case 'cadeia': {
      h = 68;
      f.names.forEach((n, i) => {
        const x = 6 + i * 123;
        body += rect(x, 17, 101, 32, i === 0 ? '#e3ead7' : '#eef2f0') + label(x + 50, 38, n);
        if (i < 2)
          body += `<path d="M${x + 103} 33h17m-6-6 6 6-6 6" fill="none" stroke="${ink}" stroke-width="2"/>`;
      });
      break;
    }
    case 'malha': {
      h = 145;
      const X = Math.max(...f.points.map((p) => p[1])),
        Y = Math.max(...f.points.map((p) => p[2])),
        u = Math.min(235 / (X + 1), 100 / (Y + 1)),
        x = 58,
        y = 116;
      for (let i = 1; i <= X; i++) {
        body +=
          line(x + (i - 1) * u, y, x + (i - 1) * u, y - (Y - 1) * u, rule) +
          label(x + (i - 1) * u, y + 17, i);
      }
      for (let i = 1; i <= Y; i++) {
        body +=
          line(x, y - (i - 1) * u, x + (X - 1) * u, y - (i - 1) * u, rule) +
          label(x - 10, y - (i - 1) * u + 3, i, 'end');
      }
      const dots = f.points.map(([, a, b]) => [x + (a - 1) * u, y - (b - 1) * u]);
      body += `<polyline points="${dots.map((d) => d.join(',')).join(' ')}" fill="none" stroke="${ink}" stroke-width="3"/>`;
      dots.forEach(([a, b], i) => {
        body +=
          `<circle cx="${a}" cy="${b}" r="4" fill="${ink}"/>` +
          label(a + 7, b - 5, String.fromCharCode(65 + i), 'start');
      });
      body += label(293, 26, 'N ↑');
      break;
    }
    default:
      throw Error(f.kind);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${h}" role="img" aria-label="${esc(diagramAlt(f))}"><defs><pattern id="marcas" patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="6" fill="#d6e5dd"/><path d="M-1 1 1-1M0 6 6 0m-1 7 2-2" stroke="#556d64"/></pattern></defs><rect width="360" height="${h}" rx="6" fill="#f6f7f2"/>${body}</svg>`;
}
