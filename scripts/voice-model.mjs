// Publish a same-origin, on-demand asset. Never bundle the acoustic model in Git,
// the initial page or the study pack. A verified local copy also works offline.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const name = 'vosk-model-small-pt-0.3.tar.gz';
const revision = 'a4b0d0fe60359e5ea9800f810f6b6f6c1d2b03c6';
const digest = '499771532fc4c5fc9d7657003a4193275c7f3561a6ccda9226f1d427c010887c';
const dir = new URL('../public/fala/', import.meta.url);
const dest = fileURLToPath(new URL(name, dir));
const matches = (path) =>
  existsSync(path) && createHash('sha256').update(readFileSync(path)).digest('hex') === digest;
if (!matches(dest)) {
  mkdirSync(dir, { recursive: true });
  const tmp = dest + '.' + process.pid;
  try {
    execFileSync(
      'curl',
      [
        '--fail',
        '--silent',
        '--show-error',
        '--location',
        '--retry',
        '2',
        '--max-time',
        '90',
        '-H',
        'Accept: application/vnd.github.raw+json',
        '-o',
        tmp,
        `https://api.github.com/repos/ccoreilly/vosk-browser/contents/models/${name}?ref=${revision}`,
      ],
      { stdio: 'inherit' },
    );
    if (!matches(tmp)) throw Error('O modelo de português não corresponde à edição esperada.');
    renameSync(tmp, dest);
  } finally {
    rmSync(tmp, { force: true });
  }
}
