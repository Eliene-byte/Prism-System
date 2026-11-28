import { useId, useState } from 'react';
import { getBook, getLesson, getStage } from '../content';
import type { ReadingState } from '../useReading';
import { Icon } from './Marks';
import { LeafLens, PlotTiles, PolarDisc, plotShapes, skyAt } from './FieldFigures';

const slides = [
  {
    id: 'terra-em-movimento',
    kind: 'giro',
    question: 'Como anoitece em Macapá?',
    instruction:
      'Comece ao meio-dia solar em Macapá. Sem mover a luz, gire a Terra até a cidade entrar na sombra.',
    caption: 'Vista do polo Norte no equinócio. Um traço por hora.',
  },
  {
    id: 'formas-e-medidas',
    kind: 'horta',
    question: 'A mesma horta pede a mesma cerca?',
    instruction:
      'Cada quadrado tem um metro de lado. Mude a forma do canteiro sem tirar nenhum quadrado. O que acontece com a cerca?',
    caption: 'Cada quadrado representa 1 m².',
  },
  {
    id: 'mundo-das-folhas',
    kind: 'lupa',
    question: 'O que se vê na folha de perto?',
    instruction:
      'Mude a lupa de lugar. Compare a borda da folha com as linhas que se ramificam por dentro.',
    caption: 'O círculo mostra o mesmo detalhe três vezes maior.',
  },
] as const;

function TwoPositions({
  label,
  choices,
  second,
  setSecond,
}: {
  label: string;
  choices: readonly string[];
  second: boolean;
  setSecond: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="plate-choice" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      <div>
        {choices.map((text, i) => (
          <button
            key={text}
            type="button"
            aria-pressed={(i === 1) === second}
            onClick={() => setSecond(i === 1)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ExperimentPlate({ reading }: { reading: ReadingState }) {
  const [index, setIndex] = useState(0),
    [hour, setHour] = useState(0),
    [long, setLong] = useState(false),
    [edge, setEdge] = useState(false);
  const id = useId(),
    slide = slides[index],
    lesson = getLesson(slide.id),
    book = getBook(slide.id);
  const change = (diff: number) => setIndex((i) => (i + diff + slides.length) % slides.length);
  const state = reading.shelf.progress[slide.id];
  const { cols, rows } = plotShapes[Number(long)];
  const observation =
    slide.kind === 'giro'
      ? [
          skyAt(hour),
          hour === 0
            ? 'A cidade está voltada para o Sol.'
            : `A Terra girou ${hour * 15}° desde o início.`,
        ]
      : slide.kind === 'horta'
        ? [`${2 * (cols + rows)} m de cerca`, 'Os dois canteiros têm 18 m² de área.']
        : edge
          ? ['A borda é contínua', 'O contorno separa a folha do fundo.']
          : ['Uma linha se ramifica', 'As nervuras laterais partem da central.'];
  return (
    <section
      className="experiment-plate"
      aria-label="Aulas em destaque"
      aria-roledescription="carrossel"
    >
      <header className="plate-head">
        <p>
          <span>{book.discipline}</span> <span>{getStage(lesson.stage).name}</span>
        </p>
        <div
          className="plate-pager"
          role="group"
          aria-label="Escolher aula em destaque"
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              change(e.key === 'ArrowRight' ? 1 : -1);
            }
          }}
        >
          <span>
            Aula {index + 1} de {slides.length}
          </span>
          <button type="button" aria-label="Aula em destaque anterior" onClick={() => change(-1)}>
            <Icon name="left" size={16} />
          </button>
          <button type="button" aria-label="Próxima aula em destaque" onClick={() => change(1)}>
            <Icon name="right" size={16} />
          </button>
        </div>
      </header>
      <div className="plate-problem" aria-live="polite" aria-atomic="true">
        <h2>{slide.question}</h2>
        <p>{slide.instruction}</p>
      </div>
      <figure className="plate-figure">
        {slide.kind === 'giro' ? (
          <PolarDisc hour={hour} />
        ) : slide.kind === 'horta' ? (
          <PlotTiles long={long} />
        ) : (
          <LeafLens edge={edge} />
        )}
        <figcaption>{slide.caption}</figcaption>
      </figure>
      <div className="plate-workbench">
        {slide.kind === 'giro' ? (
          <div className="plate-range">
            <div className="range-label">
              <label htmlFor={id}>Girar a Terra</label>
              <output htmlFor={id} aria-live="off">
                {hour} h desde o meio-dia
              </output>
            </div>
            <input
              id={id}
              type="range"
              min="0"
              max="24"
              step="1"
              value={hour}
              aria-valuetext={`${hour} ${hour === 1 ? 'hora' : 'horas'} desde o meio-dia. ${skyAt(hour)}.`}
              onChange={(e) => setHour(Number(e.target.value))}
            />
            <div className="range-marks" aria-hidden="true">
              {[0, 6, 12, 18, 24].map((mark) => (
                <span key={mark} style={{ left: `${(mark * 100) / 24}%` }}>
                  {mark}
                </span>
              ))}
            </div>
          </div>
        ) : slide.kind === 'horta' ? (
          <TwoPositions
            label="Formato do canteiro"
            choices={plotShapes.map((p) => `${p.cols} × ${p.rows} m`)}
            second={long}
            setSecond={setLong}
          />
        ) : (
          <TwoPositions
            label="Posição da lupa"
            choices={['Nervuras', 'Borda']}
            second={edge}
            setSecond={setEdge}
          />
        )}
        <p className="plate-observation" aria-live={slide.kind === 'giro' ? 'off' : 'polite'}>
          <b>{observation[0]}</b>
          <span>{observation[1]}</span>
        </p>
      </div>
      <div className="plate-reading">
        <a href={reading.resume(slide.id)} title={lesson.title}>
          <Icon name="book" size={17} />
          {state?.done ? 'Revisar aula' : state ? 'Retomar aula' : 'Estudar agora'}
        </a>
        <small>{lesson.minutes} min de leitura</small>
      </div>
    </section>
  );
}
