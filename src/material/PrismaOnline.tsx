import { useState } from 'react';
import { Icon } from '../components/Marks';
import { cc0, photoFile, photos, type Photo } from './photos';
import './online.css';
const channels = ['Vermelho', 'Verde', 'Azul'];
const radius = 4,
  side = 2 * radius + 1;
const gridLines = Array.from(
  { length: side - 1 },
  (_, i) => `M${i + 1} 0v${side} M0 ${i + 1}h${side}`,
).join(' ');
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
function point(data: ImageData, x: number, y: number) {
  const i = 4 * (y * data.width + x);
  return [data.data[i], data.data[i + 1], data.data[i + 2]];
}
function Microscope({ photo }: { photo: Photo }) {
  const [{ x, y }, locate] = useState<{ x: number; y: number }>(photo.points[0]),
    [only, filter] = useState(-1),
    [pixels, read] = useState<ImageData | null>(null),
    [error, fail] = useState('');
  // Sample the original, full-resolution local pixels, not a resized screen capture.
  function loaded(img: HTMLImageElement) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx || canvas.width !== photo.w || canvas.height !== photo.h) throw Error();
      ctx.drawImage(img, 0, 0);
      read(ctx.getImageData(0, 0, canvas.width, canvas.height));
    } catch {
      fail('A medição não está disponível neste navegador. O texto e a prática continuam abaixo.');
    }
  }
  const color = pixels ? point(pixels, x, y) : null,
    masked = (rgb: number[]) => rgb.map((v, i) => (only < 0 || only === i ? v : 0));
  return (
    <div className="pixel-bench">
      <div className="pixel-scene">
        <figure>
          <div
            className="pixel-frame"
            onClick={(e) => {
              if (!pixels) return;
              const r = e.currentTarget.getBoundingClientRect();
              locate({
                x: clamp(
                  Math.floor(((e.clientX - r.left) * photo.w) / r.width),
                  radius,
                  photo.w - radius - 1,
                ),
                y: clamp(
                  Math.floor(((e.clientY - r.top) * photo.h) / r.height),
                  radius,
                  photo.h - radius - 1,
                ),
              });
            }}
          >
            <img
              src={photoFile(photo)}
              width={photo.w}
              height={photo.h}
              alt={photo.alt}
              onLoad={(e) => loaded(e.currentTarget)}
              onError={() =>
                fail('A fotografia não carregou. Reabra a página para tentar de novo.')
              }
              draggable={false}
            />
            {pixels && (
              <i
                className="pixel-pin"
                aria-hidden="true"
                style={{
                  left: ((x + 0.5) * 100) / photo.w + '%',
                  top: ((y + 0.5) * 100) / photo.h + '%',
                }}
              />
            )}
          </div>
          <figcaption>
            <span>
              {photo.w} × {photo.h} px
            </span>{' '}
            Foto: {photo.author} · CC0
          </figcaption>
        </figure>
        <fieldset className="pixel-samples">
          <legend>Pontos de observação</legend>
          {photo.points.map((p) => (
            <button
              type="button"
              key={p.label}
              aria-pressed={x === p.x && y === p.y}
              onClick={() => locate(p)}
            >
              {p.label}
            </button>
          ))}
        </fieldset>
        <details className="pixel-fine">
          <summary>Mover a lupa com precisão</summary>
          <p>
            Clique na foto ou use as setas do teclado nos controles. A origem (0, 0) fica no canto
            superior esquerdo.
          </p>
          {(['X', 'Y'] as const).map((axis, i) => (
            <label key={axis}>
              {axis}
              <input
                type="range"
                min={radius}
                max={(i ? photo.h : photo.w) - radius - 1}
                value={i ? y : x}
                aria-label={axis + ' · ' + (i ? 'Posição vertical' : 'Posição horizontal')}
                onChange={(e) =>
                  locate(i ? { x, y: Number(e.target.value) } : { x: Number(e.target.value), y })
                }
              />
              <span>{i ? y : x}</span>
            </label>
          ))}
        </details>
      </div>
      <aside className="pixel-instrument" aria-label="Leitura do pixel">
        <div className="pixel-instrument-top">
          <b>LUPA DIGITAL</b>
          <span>9 × 9</span>
        </div>
        <div className="pixel-enlarged">
          {pixels ? (
            <svg
              viewBox={`0 0 ${side} ${side}`}
              role="img"
              aria-label={
                'Ampliação de 81 pixels. O quadrado central está em ' + x + ', ' + y + '.'
              }
              shapeRendering="crispEdges"
            >
              {Array.from({ length: side * side }, (_, n) => {
                const a = n % side,
                  b = Math.floor(n / side);
                return (
                  <rect
                    key={n}
                    x={a}
                    y={b}
                    width="1"
                    height="1"
                    fill={`rgb(${masked(point(pixels, x + a - radius, y + b - radius)).join(',')})`}
                  />
                );
              })}
              <path
                d={gridLines}
                fill="none"
                stroke="white"
                strokeOpacity=".23"
                strokeWidth=".045"
                shapeRendering="geometricPrecision"
              />
              <rect x="4" y="4" width="1" height="1" fill="none" stroke="white" strokeWidth=".13" />
              <rect
                x="4.08"
                y="4.08"
                width=".84"
                height=".84"
                fill="none"
                stroke="#171820"
                strokeWidth=".07"
              />
            </svg>
          ) : (
            <span role="status">{error || 'Lendo os pixels…'}</span>
          )}
        </div>
        <div className="pixel-readout">
          <span>
            X {x} · Y {y}
          </span>
          <b>Pixel original</b>
        </div>
        <dl className="pixel-bars">
          {channels.map((c, i) => (
            <div key={c}>
              <dt>{c}</dt>
              <dd>
                <span>
                  <i style={{ width: (color ? (100 * color[i]) / 255 : 0) + '%' }} />
                </span>
                <b>{color?.[i] ?? '—'}</b>
              </dd>
            </div>
          ))}
        </dl>
        <fieldset className="pixel-channels">
          <legend>Exibir na lupa</legend>
          {['RGB', 'R', 'G', 'B'].map((s, i) => (
            <button
              key={s}
              aria-label={
                s +
                ' · ' +
                (i ? 'Isolar ' + channels[i - 1].toLowerCase() : 'Exibir os três canais')
              }
              aria-pressed={only === i - 1}
              onClick={() => filter(i - 1)}
            >
              {s}
            </button>
          ))}
        </fieldset>
        <p className="pixel-signal" role="status">
          {color ? `Na lupa: RGB (${masked(color).join(', ')}).` : 'Sem leitura.'}
        </p>
      </aside>
    </div>
  );
}
const checks = [
  {
    q: 'No pires, a leitura é RGB (186, 48, 18). Se a lupa exibir só o verde, o que ela mostrará?',
    options: ['(0, 48, 0)', '(48, 48, 48)', '(186, 0, 18)'],
    right: 0,
    why: 'Isolar o verde mantém o segundo valor e zera vermelho e azul. A foto original não muda.',
  },
  {
    q: 'Dois pixels têm valores (35, 35, 35) e (215, 215, 215). Na mesma tela, qual diferença você espera?',
    options: [
      'O primeiro é mais azul.',
      'O segundo é um cinza mais claro.',
      'Eles têm o mesmo brilho.',
    ],
    right: 1,
    why: 'Valores iguais nos três canais formam um tom neutro. Ao elevar os três de 35 para 215, o tom fica mais claro.',
  },
];
function Practice() {
  const [index, setIndex] = useState(0),
    [pick, select] = useState<number | null>(null),
    [judged, judge] = useState(false);
  const q = checks[index],
    correct = pick === q?.right;
  function go(i: number) {
    setIndex(i);
    select(null);
    judge(false);
  }
  return (
    <section className="pixel-practice" aria-labelledby="pixel-practice">
      <div>
        <span className="pixel-kicker">03 / CONFERIR</span>
        <h2 id="pixel-practice">Teste a sua leitura</h2>
        <p>Use os números, não apenas a aparência. Esta prática não altera notas.</p>
      </div>
      <div className="pixel-question">
        {q ? (
          <>
            <span className="pixel-kicker">QUESTÃO 0{index + 1} DE 02</span>
            <fieldset>
              <legend>{q.q}</legend>
              {q.options.map((v, i) => (
                <label key={v}>
                  <input
                    type="radio"
                    name="pixel-choice"
                    checked={pick === i}
                    disabled={judged && correct}
                    onChange={() => {
                      select(i);
                      judge(false);
                    }}
                  />
                  {v}
                </label>
              ))}
            </fieldset>
            <p role="status">
              {judged
                ? correct
                  ? 'Isso mesmo. ' + q.why
                  : (index
                      ? 'Compare a intensidade de cada canal. '
                      : 'Veja qual posição corresponde ao verde. ') + 'Escolha outra resposta.'
                : ''}
            </p>
            {judged && correct ? (
              <button onClick={() => go(index + 1)}>
                {index === 0 ? 'Próxima questão' : 'Concluir prática'}{' '}
                <Icon name="arrow" size={15} />
              </button>
            ) : (
              <button onClick={() => judge(true)} disabled={pick === null}>
                Conferir resposta
              </button>
            )}
          </>
        ) : (
          <>
            <p role="status">
              <b>Prática concluída.</b> Você isolou um canal e comparou intensidades. Para
              continuar, encontre na gata dois pixels quase neutros, mas com luminosidades
              diferentes.
            </p>
            <button onClick={() => go(0)}>Refazer prática</button>
          </>
        )}
      </div>
    </section>
  );
}
export default function PrismaOnline() {
  const [which, choose] = useState(0);
  return (
    <article className="pixel-course">
      <header className="pixel-hero">
        <div className="pixel-mast">
          <span>
            <i /> PRISMA ONLINE
          </span>
          <b>CADERNO DE IMAGEM / 01</b>
        </div>
        <div className="pixel-title">
          <div>
            <p>CIÊNCIAS × TECNOLOGIA</p>
            <h1 id="page-title">
              O que cabe em <em>um pixel?</em>
            </h1>
            <p>
              Amplie a borda de uma xícara e a íris de uma gata. Descubra como três números
              descrevem a cor de um ponto.
            </p>
          </div>
          <div className="pixel-emblem" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="pixel-meta">
          <span>
            <Icon name="cap" size={16} /> Anos finais · Fundamental
          </span>
          <span>
            <Icon name="clock" size={15} /> Cerca de 10 min
          </span>
          <span>Roteiro aberto · sem IA</span>
        </div>
      </header>
      <section className="pixel-observe" aria-labelledby="pixel-observe">
        <header>
          <div>
            <span className="pixel-kicker">01 / OBSERVAR</span>
            <h2 id="pixel-observe">Entre na fotografia</h2>
          </div>
          <div role="group" aria-label="Fotografia para investigar" className="pixel-switch">
            {photos.map((p, i) => (
              <button aria-pressed={i === which} onClick={() => choose(i)} key={p.id}>
                {p.label}
              </button>
            ))}
          </div>
        </header>
        <p>
          Escolha um ponto. A lupa mostra 81 pixels; os números medem o pixel do centro. Depois,
          isole um canal para comparar.
        </p>
        <Microscope key={which} photo={photos[which]} />
      </section>
      <section className="pixel-lesson">
        <span className="pixel-kicker">02 / INTERPRETAR</span>
        <h2>Do ponto à imagem</h2>
        <div>
          <section>
            <b>UM ENDEREÇO</b>
            <h3>Uma grade, não uma tinta.</h3>
            <p>
              Uma foto digital é uma grade de amostras. Na imagem da xícara, 600 colunas por 400
              linhas formam 240.000 pixels. Ao ampliar um trecho, vemos os quadrados que, de longe,
              percebemos como uma superfície contínua.
            </p>
          </section>
          <section>
            <b>TRÊS CANAIS</b>
            <h3>Luz em três medidas.</h3>
            <p>
              RGB vem de <i lang="en">red, green, blue</i>: vermelho, verde e azul. Nestas fotos,
              cada canal usa 8 bits, com valores de 0 a 255. Zero significa nenhum sinal naquele
              canal. Valores iguais nos três dão tons neutros, de preto a branco. Aqui combinamos
              luz, não tinta.
            </p>
          </section>
          <section>
            <b>UMA EVIDÊNCIA</b>
            <h3>O que os números dizem?</h3>
            <p>
              Compare <strong>Pires</strong> e <strong>Borda clara</strong>. No pires, o vermelho
              domina; na borda, os três valores são altos e próximos. Um único pixel descreve aquele
              ponto da foto, não a cor de todo o objeto em qualquer iluminação.
            </p>
          </section>
        </div>
      </section>
      <Practice />
      <section className="pixel-sources">
        <span className="pixel-kicker">ACERVO / CRÉDITOS</span>
        <h2>De onde vieram as fotos?</h2>
        <p>
          As duas fotografias foram disponibilizadas pelos próprios autores sob{' '}
          <a href={cc0}>CC0 · dedicação ao domínio público</a>. Usamos cópias locais do acervo
          científico scikit-image, convertidas para WebP sem perda de pixels. Você pode baixar e
          reutilizar essas fotos em outro material sem pedir autorização aos fotógrafos. Texto,
          roteiro e atividade: Sistema Prisma.
        </p>
        <ul>
          {photos.map((p) => (
            <li key={p.id}>
              <b>
                {p.label} · {p.author}
              </b>
              <span>{p.caption}</span>
              <div>
                <a href={photoFile(p)} download>
                  Baixar foto (WebP)
                </a>
                <a href={p.file}>Arquivo original</a>
                <a href={p.rights}>Declaração CC0 desta foto</a>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
