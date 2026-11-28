import { useId, useState } from 'react';
import { getLesson, getStage } from '../content';
import type { LabId } from '../learning/curriculum';
import { displayDay } from '../learning/engine';
import { labs, missions, modelTime, phase, solves, type Mission } from '../learning/experiments';
import type { AtlasState } from '../learning/useAtlas';
import { areaHref, labHref, lessonHref, navigate, pathHref } from '../navigation';
import { Icon } from './Marks';
import { PageHeading } from './ReadingRoom';

function Garden({ a, b }: { a: number; b: number }) {
  const id = useId(),
    cell = 22,
    x = 120,
    y = 33,
    w = cell * a,
    h = cell * b;
  return (
    <svg
      className="bench-diagram garden"
      viewBox="0 0 400 248"
      role="img"
      aria-label={`Canteiro retangular de ${a} por ${b} metros. Área ${a * b} metros quadrados, perímetro ${2 * (a + b)} metros.`}
    >
      <defs>
        <pattern id={id + 'pad'} width="11" height="11" x={x} y={y} patternUnits="userSpaceOnUse">
          <path d="M11 0H0v11" fill="none" stroke="#c8dacf" strokeWidth=".65" />
        </pattern>
        <pattern id={id + 'field'} width="22" height="22" x={x} y={y} patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#c7d6a5" />
          <path d="M22 0H0v22" fill="none" stroke="#7a9061" strokeWidth="1" />
          <g fill="#597a4e" stroke="#4b6f45" strokeWidth=".7">
            <path d="M11 15c-4 0-5.5-2-6-5.5 4 .5 6 2 6 5.5Zm.5-1.5c0-5 2.5-7 6-7-1 4-2.5 6.5-6 7Z" />
          </g>
        </pattern>
      </defs>
      <rect width="400" height="248" fill="#e9efdf" />
      <rect width="400" height="248" fill={`url(#${id}pad)`} />
      <rect
        x={x}
        y={y}
        width={cell * 8}
        height={cell * 8}
        stroke="#97ab96"
        strokeDasharray="3 4"
        fill="none"
      />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={`url(#${id}field)`}
        stroke="#465f3f"
        strokeWidth="3"
      />
      {[0, w].flatMap((i) =>
        [0, h].map((j) => (
          <rect
            key={`${i}-${j}`}
            x={x + i - 2.5}
            y={y + j - 2.5}
            width="5"
            height="5"
            rx="1"
            fill="#375238"
          />
        )),
      )}
      <g stroke="#526950" fill="none" strokeWidth="1">
        <path
          d={`M${x} ${y + h + 12}h${w}m0 -3v6m${-w} -6v6M${x - 13} ${y}v${h}m-3 0h6m-6 ${-h}h6`}
        />
      </g>
      <g fill="#2e5037" fontSize="13" fontWeight="650" textAnchor="middle">
        <text x={x + w / 2} y={y + h + 29}>
          {a} m
        </text>
        <text x={x - 32} y={y + h / 2 + 4}>
          {b} m
        </text>
      </g>
      <g transform="translate(332 35)" fill="#475f46" stroke="#60785d">
        <path d="M0 18 0 0m-4 6 4-6 4 6" fill="none" />
        <text x="0" y="-6" stroke="none" textAnchor="middle" fontSize="10">
          N
        </text>
      </g>
    </svg>
  );
}
function Earth({ angle }: { angle: number }) {
  const id = useId(),
    cx = 241,
    cy = 121,
    r = 77,
    t = (angle * Math.PI) / 180,
    x = cx - r * Math.cos(t),
    y = cy + r * Math.sin(t);
  return (
    <svg
      className="bench-diagram earth"
      viewBox="0 0 400 248"
      role="img"
      aria-label={`Terra vista do polo norte, luz da esquerda. O ponto A girou ${angle} graus: ${modelTime(angle)}, ${phase(angle).toLowerCase()}.`}
    >
      <defs>
        <pattern id={id + 'grid'} width="15" height="15" patternUnits="userSpaceOnUse">
          <path d="M15 0H0v15" fill="none" stroke="#aac0c9" strokeWidth=".45" />
        </pattern>
        <clipPath id={id + 'earth'}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>
      <rect width="400" height="248" fill="#e8edf0" />
      <rect width="400" height="248" fill={`url(#${id}grid)`} />
      <circle cx="40" cy={cy} r="18" fill="#e5bc65" stroke="#997437" strokeWidth="1.2" />
      <g stroke="#ae8743" strokeWidth="1.5">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={`M40 ${cy - 22}v-5`} transform={`rotate(${i * 30} 40 ${cy})`} />
        ))}
      </g>
      <g fill="#675437" fontSize="12" textAnchor="middle">
        <text x="40" y="168">
          Sol
        </text>
      </g>
      <g stroke="#a2864c" strokeWidth="1.4" fill="none">
        {[91, 121, 151].map((v) => (
          <path key={v} d={`M82 ${v}h61m-5 -3 5 3-5 3`} />
        ))}
      </g>
      <g clipPath={`url(#${id}earth)`}>
        <circle cx={cx} cy={cy} r={r} fill="#d4e1c2" />
        <rect x={cx} y={cy - r} width={r} height={r * 2} fill="#465f73" />
        <g fill="none" stroke="#779385" strokeWidth=".9">
          {[24, 48, 70].map((v) => (
            <circle key={v} cx={cx} cy={cy} r={v} />
          ))}
          {[0, 30, 60, 90, 120, 150].map((n) => (
            <path
              key={n}
              d={`M${cx - r} ${cy}h${r * 2}`}
              transform={`rotate(${n - angle} ${cx} ${cy})`}
            />
          ))}
        </g>
      </g>
      <circle cx={cx} cy={cy} r={r} stroke="#3d5865" strokeWidth="2" fill="none" />
      <path d={`M${cx} ${cy - r}v${r * 2}`} stroke="#3b5360" fill="none" strokeDasharray="4 3" />
      <circle cx={cx} cy={cy} r="2.5" fill="#233c49" />
      <text
        x={cx - 41}
        y={cy + 4}
        textAnchor="middle"
        fontWeight="650"
        fontSize="12"
        fill="#3e563b"
      >
        DIA
      </text>
      <text
        x={cx + 38}
        y={cy + 4}
        textAnchor="middle"
        fontWeight="650"
        fontSize="12"
        fill="#fffef5"
      >
        NOITE
      </text>
      <circle cx={x} cy={y} r="10.5" fill="#fff8df" stroke="#443e30" strokeWidth="2" />
      <text x={x} y={y + 4.2} textAnchor="middle" fill="#342e20" fontWeight="700" fontSize="13">
        A
      </text>
      <path d="M209 213q33 8 59-5m-3 6 3-6-7-1" stroke="#667e85" strokeWidth="1.3" fill="none" />
    </svg>
  );
}
function Range({
  name,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (n: number) => void;
}) {
  const id = useId();
  return (
    <div className="model-control">
      <div>
        <label htmlFor={id}>{name}</label>
        <b>
          {value}
          {unit}
        </b>
      </div>
      <div className="range-line">
        <button
          type="button"
          aria-label={`Diminuir: ${name}`}
          disabled={value <= min}
          onClick={() => onChange(value - step)}
        >
          −
        </button>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={`${value}${unit}`}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <button
          type="button"
          aria-label={`Aumentar: ${name}`}
          disabled={value >= max}
          onClick={() => onChange(value + step)}
        >
          +
        </button>
      </div>
    </div>
  );
}
function Workbench({ mission, atlas }: { mission: Mission; atlas: AtlasState }) {
  const bed = mission.kind === 'bed',
    record = atlas.state.labRecords[mission.id];
  const [a, setA] = useState(record?.a ?? (bed ? 3 : 0)),
    [b, setB] = useState(record?.b ?? (bed ? 2 : 0));
  const [feedback, setFeedback] = useState<'retry' | 'done' | null>(null),
    [hint, setHint] = useState(false);
  const update = (fn: (v: number) => void, n: number) => {
    setFeedback(null);
    fn(n);
  };
  const check = () => {
    const ok = solves(mission, a, b);
    if (ok)
      atlas.dispatch({
        type: 'experiment',
        mission: mission.id,
        a,
        b,
        day: atlas.today,
      });
    setFeedback(ok ? 'done' : 'retry');
  };
  return (
    <div className="bench-layout">
      <section
        className={`instrument ${bed ? '' : 'blue-instrument'}`}
        aria-label="Bancada interativa"
      >
        <div className="instrument-bar">
          <span>
            <i /> MODELO EM EXPLORAÇÃO
          </span>
          <span>FIG. {bed ? '01' : '02'}</span>
        </div>
        <figure>
          {bed ? <Garden a={a} b={b} /> : <Earth angle={a} />}
          <figcaption>
            {bed
              ? 'Vista de cima · cada quadrado plantado representa 1 m².'
              : 'Vista do polo norte · ponto A no equador · dia solar médio de 24 h, sem escala.'}
          </figcaption>
        </figure>
        <dl className="instruments-readings">
          {(bed
            ? [
                ['Área', `${a * b} m²`],
                ['Perímetro', `${2 * (a + b)} m`],
              ]
            : [
                ['Hora solar em A', modelTime(a)],
                ['Iluminação', phase(a)],
              ]
          ).map(([label, val]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{val}</dd>
            </div>
          ))}
        </dl>
        <div className="instrument-controls">
          {bed ? (
            <>
              <Range
                name="Comprimento"
                value={a}
                min={1}
                max={8}
                unit=" m"
                onChange={(n) => update(setA, n)}
              />
              <Range
                name="Largura"
                value={b}
                min={1}
                max={8}
                unit=" m"
                onChange={(n) => update(setB, n)}
              />
            </>
          ) : (
            <Range
              name="Giro a partir do meio-dia"
              value={a}
              min={0}
              max={360}
              step={15}
              unit="°"
              onChange={(n) => update(setA, n)}
            />
          )}
        </div>
      </section>
      <section className="mission-card">
        <span className="paper-label">
          <Icon name="target" size={16} /> DESAFIO DE MONTAGEM
        </span>
        <h2>{mission.title}</h2>
        <p>{mission.goal}</p>
        <p className="mission-instruction">
          {bed
            ? 'Ajuste os lados na bancada. Antes de conferir, explique como mediu a área e a volta.'
            : 'Gire o planeta com o controle. Observe a posição da marca em relação à luz fixa.'}
        </p>
        <button className="btn btn-green" onClick={check}>
          Conferir montagem <Icon name="check" size={16} />
        </button>
        <div className="lab-feedback" role="status">
          {feedback === 'retry'
            ? 'A montagem ainda não atende ao desafio. Compare os indicadores com o objetivo.'
            : feedback === 'done'
              ? 'Montagem correta! Evidência registrada no diário deste navegador.'
              : ''}
        </div>
        {!hint ? (
          <button className="text-link" onClick={() => setHint(true)}>
            <Icon name="lamp" size={15} />
            Ver uma pista
          </button>
        ) : (
          <p className="lab-hint">{mission.hint}</p>
        )}
        {record && (
          <div className="lab-receipt">
            <span>
              <Icon name="check" size={15} /> Primeiro registro
            </span>
            <p>
              {bed ? `${record.a} m × ${record.b} m` : `${record.a}° · ${modelTime(record.a)}`} ·{' '}
              {displayDay(record.day)}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
function Experiment({ id, selected, atlas }: { id: LabId; selected?: string; atlas: AtlasState }) {
  const lab = labs[id],
    list = missions.filter((m) => m.lab === id);
  const [initial] = useState(() => {
    const next = list.findIndex((m) => !atlas.state.labRecords[m.id]);
    return next < 0 ? 0 : next;
  });
  const found = list.findIndex((m) => m.id === selected);
  const idx = found < 0 ? initial : found;
  return (
    <div className="atlas-page">
      <a className="text-link path-back" href={areaHref('laboratorios')}>
        <Icon name="back" size={16} /> Todos os laboratórios
      </a>
      <PageHeading
        kicker={`LABORATÓRIO ${id === 'horta' ? '01' : '02'} · ${lab.subject.toLocaleUpperCase('pt-BR')}`}
        title={lab.title}
        description={
          id === 'horta'
            ? 'Mude as medidas e descubra quando área e perímetro contam histórias diferentes.'
            : 'Gire a Terra, mantenha o Sol no lugar e acompanhe a passagem do tempo.'
        }
      />
      <div className="mission-tabs" role="group" aria-label="Escolher investigação">
        {list.map((m, i) => (
          <button key={m.id} aria-pressed={idx === i} onClick={() => navigate(labHref(id, m.id))}>
            {atlas.state.labRecords[m.id] ? (
              <Icon name="check" size={14} />
            ) : (
              <span className="mission-dot" />
            )}{' '}
            Investigação 0{i + 1}
            {atlas.state.labRecords[m.id] && <span className="sr-only"> registrada</span>}
          </button>
        ))}
      </div>
      <Workbench key={list[idx].id} mission={list[idx]} atlas={atlas} />
      <div className="lab-sources">
        <a href={lessonHref(lab.lesson, 1)} className="text-link">
          <Icon name="book" size={16} />
          {getLesson(lab.lesson).title}
        </a>
        <a href={pathHref(lab.stage)} className="text-link">
          Ir ao percurso da etapa <Icon name="arrow" size={15} />
        </a>
      </div>
    </div>
  );
}
export function FieldLab({ detail, atlas }: { detail: string; atlas: AtlasState }) {
  const [id, selected] = detail.split('/');
  if (id === 'rotacao' || id === 'horta')
    return <Experiment key={id} id={id} selected={selected} atlas={atlas} />;
  return (
    <div className="atlas-page">
      <PageHeading
        kicker="OFICINA DE INVESTIGAÇÃO"
        title="Laboratórios"
        description="Faça uma previsão, altere o modelo e confira se a sua montagem resolve o desafio."
      />
      <div className="lab-shelf">
        {(Object.keys(labs) as LabId[]).map((id, i) => {
          const lab = labs[id],
            list = missions.filter((m) => m.lab === id),
            done = list.filter((m) => atlas.state.labRecords[m.id]).length;
          return (
            <article className={`lab-volume lab-${id}`} key={id}>
              <div className="instrument-bar">
                <span>
                  <Icon name={id === 'horta' ? 'sprout' : 'globe'} size={15} /> BANCADA 0{i + 1}
                </span>
                <span>{lab.subject}</span>
              </div>
              <div className="lab-cover">
                {id === 'horta' ? <Garden a={5} b={4} /> : <Earth angle={45} />}
              </div>
              <div className="lab-volume-body">
                <span className="paper-label">
                  {getStage(lab.stage).name} <i /> 3 investigações
                </span>
                <h2>{lab.title}</h2>
                <p>
                  {id === 'horta'
                    ? 'Construa canteiros, conte quadrados e meça a cerca. A mesma área sempre pede o mesmo contorno?'
                    : 'A luz fica parada. A Terra gira. Em que posição uma cidade deixa o dia e entra na noite?'}
                </p>
                <div>
                  <a
                    className="btn btn-green"
                    aria-label={`Abrir bancada: ${lab.title}`}
                    href={labHref(id)}
                  >
                    Abrir bancada <Icon name="arrow" size={15} />
                  </a>
                  <small>{done} de 3 registradas</small>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="field-footnote">
        <Icon name="notes" size={16} /> Explorar o modelo é livre. Só as montagens conferidas e
        corretas entram no registro experimental.
      </p>
    </div>
  );
}
