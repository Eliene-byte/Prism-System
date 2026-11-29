import { createHash } from 'node:crypto';

// Only called at build time. Verify the immutable imports AND the materials
// with stable URLs; a 200 response alone may belong to a different edition.
export function compilePublicPack(runtime, files) {
  const hash = createHash('sha256').update(runtime);
  const paths = new Map();
  let boot = [];
  for (const [url, bytes] of files) {
    const sum = createHash('sha256').update(bytes).digest('base64');
    hash.update(url).update(sum);
    paths.set(url, url === '/' ? '' : 'sha256-' + sum);
    // Hosts may decorate the HTML. Match its versioned script/stylesheet
    // references instead of requiring byte-identical markup from the host.
    if (url === '/')
      boot = [...bytes.toString().matchAll(/\b(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  }
  if (!boot.some((p) => p.endsWith('.js')) || !boot.every((p) => paths.has(p)))
    throw Error('Entradas da plataforma ausentes no pacote.');
  const prefix = 'prisma-estudo-publico-',
    version = hash.digest('hex').slice(0, 16);
  const name = prefix + version;
  const script = `const prefix=${JSON.stringify(prefix)},nameOfPack=${JSON.stringify(name)},boot=${JSON.stringify(boot)},paths=new Map(${JSON.stringify([...paths])});\n${runtime}`;
  return { name, version, script };
}
