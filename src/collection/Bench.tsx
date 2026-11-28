import { useState } from 'react';
import labs from '../../shared/colecao/bancadas.json' with { type: 'json' };
import { Icon } from '../components/Marks';
import { bookHref, type Edition } from './catalog';
const fmt = (n: number, d = 2) =>
  new Intl.NumberFormat('pt-BR', { maximumFractionDigits: d }).format(n);
type Measure = [string, number];
type Model = {
  answer: number;
  reason: string;
  bars: Measure[];
  steps?: number;
  denom?: number;
  limit: string;
};
function model(id: keyof typeof labs, x: number): Model {
  switch (id) {
    case 'ano-1':
      return {
        answer: 5 - x,
        reason: `Há cinco janelas. Tirando ${x} do grupo das abertas, ficam ${5 - x}. A fachada continua com cinco.`,
        bars: [
          ['Abertas', 5 - x],
          ['Fechadas', x],
        ],
        steps: 5 - x,
        denom: 5,
        limit: 'Um número muda de sentido quando mudamos o grupo que estamos contando.',
      };
    case 'ano-2':
      return {
        answer: x - 3,
        reason: `Faça um par para cada pouso da quarta. Sobram ${x} − 3 = ${x - 3} marcas na terça.`,
        bars: [
          ['Terça', x],
          ['Quarta', 3],
        ],
        limit: 'O gráfico conta pousos, não indivíduos identificados.',
      };
    case 'ano-3':
      return {
        answer: x - 2,
        reason: `Entre as marcas 2 e ${x} há ${x - 2} intervalos de um centímetro.`,
        bars: [
          ['Marca inicial', 2],
          ['Marca final', x],
        ],
        limit: 'A marca final sozinha só daria o comprimento se o começo coincidisse com o zero.',
      };
    case 'ano-4':
      return {
        answer: x * 20,
        reason: `São ${x} trechos de 20 m: ${x} × 20 = ${x * 20} m.`,
        bars: [
          ['Um trecho (m)', 20],
          ['Percurso (m)', x * 20],
        ],
        limit: 'Contar lados funciona neste trajeto pela malha, não em qualquer diagonal.',
      };
    case 'ano-5':
      return {
        answer: (4 - x) * 50,
        reason: `Cada quarto vale 200 ÷ 4 = 50 L. Há ${4 - x} quarto(s) vazio(s), ou ${(4 - x) * 50} L livres.`,
        bars: [
          ['Presente (L)', x * 50],
          ['Livre (L)', (4 - x) * 50],
        ],
        steps: x,
        denom: 4,
        limit: 'A mesma fração de um tanque maior representa mais litros.',
      };
    case 'ano-6':
      return {
        answer: x / 10,
        reason: `${x} milhões de anos ÷ 10 milhões por centímetro = ${x / 10} cm à esquerda do presente.`,
        bars: [
          ['Linha inteira (cm)', 30],
          ['Distância ao presente (cm)', x / 10],
        ],
        limit:
          'Um evento muito curto pode não ser distinguível na escala, sem deixar de ter ocorrido.',
      };
    case 'ano-7': {
      const [a, b] = [
        [6, 4],
        [8, 3],
        [12, 2],
      ][x - 1];
      return {
        answer: 2 * (a + b),
        reason: `A planta ${a} × ${b} mantém ${a * b} m². O contorno mede 2 × (${a} + ${b}) = ${2 * (a + b)} m.`,
        bars: [
          ['Comprimento (m)', a],
          ['Largura (m)', b],
        ],
        limit: 'A área não basta para estimar fita de borda ou facilidade de circulação.',
      };
    }
    case 'ano-8':
      return {
        answer: 0.04 * x,
        reason: `4 × 10 W = 40 W = 0,04 kW. E = 0,04 kW × ${x} h = ${fmt(0.04 * x)} kWh.`,
        bars: [
          ['Em uma hora (kWh)', 0.04],
          ['No intervalo (kWh)', 0.04 * x],
        ],
        limit: 'O cálculo assume potência constante. Não representa o consumo total de uma escola.',
      };
    case 'ano-9':
      return {
        answer: 30 / (11 + x),
        reason: `O intervalo tem 11 + ${x} = ${11 + x} min. A rapidez média é 30 ÷ ${11 + x} ≈ ${fmt(30 / (11 + x))} m/min.`,
        bars: [
          ['Movimento (min)', 11],
          ['Parada (min)', x],
        ],
        limit: 'A média não informa como a rapidez variou dentro de cada trecho móvel.',
      };
    case 'serie-1': {
      const a = 600 + 40 * x,
        b = 300 + 55 * x;
      return {
        answer: Math.abs(a - b),
        reason: `A = R$ ${fmt(a)}; B = R$ ${fmt(b)}. ${a === b ? 'Há empate.' : `A opção ${a < b ? 'A' : 'B'} custa R$ ${fmt(Math.abs(a - b))} a menos.`}`,
        bars: [
          ['Proposta A (R$)', a],
          ['Proposta B (R$)', b],
        ],
        limit:
          'Equivalência de área e preço não significa equivalência de durabilidade, passagem ou conforto.',
      };
    }
    case 'serie-2':
      return {
        answer: 500 - x * 5,
        reason: `A fração refletida é ${fmt(x / 100)}. São refletidos ${5 * x} W/m²; restam 500 − ${x * 5} = ${500 - x * 5} W/m² para absorção.`,
        bars: [
          ['Refletida (W/m²)', x * 5],
          ['Absorvida (W/m²)', 500 - x * 5],
        ],
        limit:
          'O balanço solar simplificado não determina sozinho a temperatura ou o derretimento real.',
      };
    case 'serie-3':
      return {
        answer: 3600 / (36 + x),
        reason: `O catálogo tem 36 + ${x} = ${36 + x} fontes. A fração luminosa é 36/${36 + x}, ou ${fmt(3600 / (36 + x), 1)}%. A população continua com 40% de luminosas.`,
        bars: [
          ['Luminosas detectadas', 36],
          ['Fracas detectadas', x],
        ],
        limit:
          'Aumentar a detecção das fracas muda a composição do catálogo mesmo sem nenhuma mudança na população.',
      };
  }
}
export function Bench({ edition: e }: { edition: Edition }) {
  const id = e.id as keyof typeof labs,
    lab = labs[id],
    [x, setX] = useState(lab.start),
    [prediction, setPrediction] = useState(''),
    [status, setStatus] = useState(''),
    [open, setOpen] = useState(false),
    m = model(id, x);
  const max = Math.max(1, ...m.bars.map((b) => b[1]));
  function change(y: number) {
    setX(y);
    setStatus('');
    setOpen(false);
    setPrediction('');
  }
  return (
    <div className={'edition-ui bench-room edition-' + e.stage}>
      <a className="ed-back" href={bookHref(id)}>
        <Icon name="back" size={16} /> Voltar ao livro
      </a>
      <header className="chapter-head">
        <span className="ed-eyebrow">BANCADA DO ANO / {e.label}</span>
        <p className="chapter-tag">{e.title}</p>
        <h1>{lab.title}</h1>
        <p>{lab.context}</p>
      </header>
      <div className="bench-layout">
        <section className="bench-controls">
          <span className="ed-eyebrow">01 / AJUSTE UMA CONDIÇÃO</span>
          <label htmlFor="condition">{lab.control}</label>
          <output htmlFor="condition">{x}</output>
          <input
            id="condition"
            type="range"
            value={x}
            min={lab.min}
            max={lab.max}
            step={lab.step}
            onChange={(ev) => change(Number(ev.target.value))}
          />
          <div className="range-ends">
            <span>{lab.min}</span>
            <span>{lab.max}</span>
          </div>
          <p>
            Use as setas do teclado ou deslize o controle. Os números são de um exemplo didático.
          </p>
        </section>
        <section className="bench-reason">
          <span className="ed-eyebrow">02 / FAÇA UMA PREVISÃO</span>
          <h2>{lab.question}</h2>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              const text = prediction.trim().replace(',', '.');
              if (!/^\d+(\.\d+)?$/.test(text)) {
                setStatus('Digite um número, com vírgula se necessário.');
                return;
              }
              setOpen(true);
              setStatus(
                Math.abs(Number(text) - m.answer) < (id === 'serie-3' ? 0.051 : 0.006)
                  ? 'A previsão confere. Compare o seu caminho com o modelo.'
                  : 'O modelo chegou a outro valor. Compare as etapas e tente de novo.',
              );
            }}
          >
            <label>
              Minha previsão ({lab.unit})
              <input
                inputMode="decimal"
                value={prediction}
                maxLength={16}
                onChange={(ev) => {
                  setPrediction(ev.target.value);
                  setStatus('');
                }}
                placeholder="Ex.: 2,5"
              />
            </label>
            <button className="ed-button">Conferir previsão</button>
          </form>
          <p role="status">{status}</p>
          <button className="ed-text" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Recolher modelo' : 'Explorar o modelo sem responder'}{' '}
            <Icon name="down" size={14} />
          </button>
        </section>
      </div>
      {open && (
        <section className="bench-result">
          <span className="ed-eyebrow">03 / LEIA O RESULTADO</span>
          <h2>
            {fmt(m.answer, id === 'serie-3' ? 1 : 2)} <small>{lab.unit}</small>
          </h2>
          <p>{m.reason}</p>
          {m.denom !== undefined && (
            <div className="bench-cells" aria-hidden="true">
              {Array.from({ length: m.denom }, (_, i) => (
                <i key={i} data-ink={i < (m.steps || 0)} />
              ))}
            </div>
          )}
          <div className="bench-bars">
            {m.bars.map(([label, n]) => (
              <div key={label}>
                <span>
                  {label} <b>{fmt(n)}</b>
                </span>
                <i aria-hidden="true" style={{ width: (n / max) * 100 + '%' }} />
              </div>
            ))}
          </div>
          <h3>Até onde vale essa conclusão?</h3>
          <p>{m.limit}</p>
        </section>
      )}
      <a className="ed-text" href={bookHref(id, 'projeto')}>
        Levar a descoberta ao projeto final <Icon name="arrow" size={15} />
      </a>
    </div>
  );
}
