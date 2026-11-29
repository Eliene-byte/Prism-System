import { useState } from 'react';
import { Action, Bars, Metric, Table, fmt, type Programs } from '../kit';
import { columns, fold, gaps, lines, numbers } from '../input';
const words = (s: string) => s.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu) || [];
const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
// A bounded LCS diff keeps insertions from making all subsequent lines look edited.
function changes(s: string, t: string) {
  const before = s.split(/\r?\n/),
    after = t.split(/\r?\n/),
    m = before.length,
    n = after.length,
    dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--)
      dp[i][j] =
        before[i] === after[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const result: { sign: string; line: string }[] = [];
  let i = 0,
    j = 0;
  while (i < m || j < n) {
    if (i < m && j < n && before[i] === after[j]) {
      result.push({ sign: '=', line: before[i++] });
      j++;
    } else if (i < m && (j === n || dp[i + 1][j] >= dp[i][j + 1])) {
      result.push({ sign: '−', line: before[i++] });
    } else result.push({ sign: '+', line: after[j++] });
  }
  return result;
}
export default {
  contador_texto({ v }) {
    const s = v[0],
      n = words(s).length,
      secs = Math.ceil((n * 60) / +v[1]);
    return (
      <Metric
        label="Palavras no trecho"
        value={fmt(n)}
        note={`${Array.from(s).length} caracteres (com espaços) · Leitura estimada: ${Math.floor(secs / 60)} min ${secs % 60} s.`}
      />
    );
  },
  frequencia({ v }) {
    const counts = new Map<string, number>();
    for (const w of words(v[0].toLocaleLowerCase('pt-BR')).filter((w) => w.length >= +v[1]))
      counts.set(w, (counts.get(w) || 0) + 1);
    const rows = [...counts]
      .sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]))
      .slice(0, 8);
    return (
      <>
        <Metric
          label="Palavra mais recorrente"
          value={rows[0]?.[0] ?? 'Nenhuma'}
          note={`${counts.size} termos distintos com o tamanho escolhido.`}
        />
        {rows.length > 0 && <Bars rows={rows} />}
      </>
    );
  },
  ordenar_lista({ v }) {
    const ordered = lines(v[0]).sort(collator.compare),
      xs =
        v[1] === 'Remover'
          ? ordered.filter((x, i) => !i || collator.compare(x, ordered[i - 1]) !== 0)
          : ordered;
    return (
      <>
        <Metric label="Entradas ordenadas" value={fmt(xs.length)} />
        <ol className="pa-list">
          {xs.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ol>
      </>
    );
  },
  diferenca_textos({ v }) {
    const diff = changes(v[0], v[1]),
      a = diff.filter((x) => x.sign === '+').length,
      b = diff.filter((x) => x.sign === '−').length;
    return (
      <>
        <Metric
          label="Mudanças entre versões"
          value={`${a} ${a === 1 ? 'inserção' : 'inserções'} · ${b} ${b === 1 ? 'remoção' : 'remoções'}`}
          note="= preservada; − removida; + inserida."
        />
        <ol className="pa-diff">
          {diff.map(({ sign, line }, i) => (
            <li key={i} data-sign={sign}>
              <b>{sign}</b> {line || '(em branco)'}
            </li>
          ))}
        </ol>
      </>
    );
  },
  cartoes: function Cartoes({ v }) {
    const pairs = columns(v[0]),
      [i, setI] = useState(0),
      [back, flip] = useState(false);
    function go(j: number) {
      setI(j);
      flip(false);
    }
    return (
      <>
        <Metric
          label={`${back ? 'Resposta' : 'Pergunta'} · ${i + 1}/${pairs.length}`}
          value={pairs[i][Number(back)]}
        />
        <div className="pa-tools">
          <Action run={() => go(i - 1)} disabled={!i}>
            Anterior
          </Action>
          <Action run={() => flip(!back)}>{back ? 'Ver pergunta' : 'Virar cartão'}</Action>
          <Action run={() => go(i + 1)} disabled={i + 1 === pairs.length}>
            Próximo
          </Action>
        </div>
      </>
    );
  },
  lacunas: function Lacunas({ v }) {
    const target = gaps(v[0]),
      pieces = v[0].split(/\[[^\[\]\n]{1,40}\]/g),
      [answers, set] = useState(() => target.map(() => '')),
      [checked, check] = useState(false);
    const correct = target.map((w, i) => fold(w) === fold(answers[i]));
    return (
      <>
        <div className="pa-cloze">
          {pieces.map((part, i) => (
            <span key={i}>
              {part}
              {i < target.length && (
                <input
                  aria-label={`Lacuna ${i + 1}`}
                  maxLength={40}
                  value={answers[i]}
                  aria-invalid={(checked && !correct[i]) || undefined}
                  onChange={(e) => {
                    check(false);
                    set(answers.map((w, j) => (i === j ? e.target.value : w)));
                  }}
                />
              )}
            </span>
          ))}
        </div>
        <div className="pa-tools">
          <Action run={() => check(true)}>Conferir lacunas</Action>
        </div>
        <Metric
          label="Lacunas"
          value={
            checked
              ? `${correct.filter(Boolean).length} de ${target.length} corretas`
              : `${answers.filter((x) => x.trim()).length} de ${target.length} preenchidas`
          }
        />
      </>
    );
  },
  sequenciar: function Sequenciar({ v }) {
    const xs = lines(v[0]),
      [order, set] = useState(() => [...xs.slice(1), xs[0]]);
    function move(i: number, n: number) {
      const next = order.slice();
      [next[i], next[n]] = [next[n], next[i]];
      set(next);
    }
    const certo = order.filter((s, i) => s === xs[i]).length;
    return (
      <>
        <ol className="pa-list">
          {order.map((s, i) => (
            <li key={s}>
              {s}{' '}
              <div className="pa-tools">
                <Action label={`Subir ${s}`} disabled={!i} run={() => move(i, i - 1)}>
                  ↑
                </Action>
                <Action
                  label={`Descer ${s}`}
                  disabled={i === xs.length - 1}
                  run={() => move(i, i + 1)}
                >
                  ↓
                </Action>
              </div>
            </li>
          ))}
        </ol>
        <Metric
          label="Ordem dos passos"
          value={certo === xs.length ? 'Sequência completa' : `${certo} de ${xs.length} no lugar`}
        />
      </>
    );
  },
  acrostico({ v }) {
    const letters = Array.from(v[0].toLocaleUpperCase('pt-BR')),
      xs = lines(v[1]),
      first = xs.map((s) => Array.from(s)[0]),
      matches = letters.filter((l, i) => fold(l) === fold(first[i] || '')).length;
    return (
      <>
        <Metric
          label="Iniciais que combinam"
          value={`${matches} de ${letters.length}`}
          note={
            xs.length === letters.length
              ? `Palavra lida: ${first.join('').toUpperCase()}.`
              : `A palavra pede ${letters.length} versos; há ${xs.length}.`
          }
        />
        <Table
          caption="Conferência por verso"
          head={['Guia', 'Verso', 'Leitura']}
          rows={Array.from({ length: Math.max(letters.length, xs.length) }, (_, i) => [
            letters[i] || '—',
            xs[i] || '—',
            letters[i] && xs[i] && fold(letters[i]) === fold(first[i]) ? 'Combina' : 'Rever',
          ])}
        />
      </>
    );
  },
  plano_leitura({ v }) {
    const [p, l, d] = v.map(Number),
      faltam = p - l,
      q = Math.floor(faltam / d),
      r = faltam % d;
    let from = l + 1;
    const rows = Array.from({ length: d }, (_, i) => {
      const n = q + Number(i < r),
        at = from;
      from += n;
      return [i + 1, n, n ? `${at}–${from - 1}` : 'Livre'];
    });
    return (
      <>
        <Metric
          label="Páginas restantes"
          value={fmt(faltam)}
          note={
            faltam ? `Até ${q + Number(r > 0)} páginas por dia de leitura.` : 'Leitura concluída.'
          }
        />
        <Table caption="Roteiro de leitura" head={['Dia', 'Páginas', 'Trecho']} rows={rows} />
      </>
    );
  },
  revisoes({ v }) {
    const base = Date.parse(v[0] + 'T00:00:00Z'),
      days = numbers(v[1]).sort((a, b) => a - b),
      data = (i: number) =>
        new Date(base + i * 86400000).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
    return (
      <>
        <Metric label="Próxima revisão após o estudo" value={data(days[0])} />
        <Table
          caption="Plano de revisão"
          head={['Intervalo', 'Data']}
          rows={days.map((d) => [`${d} d`, data(d)])}
        />
      </>
    );
  },
} satisfies Programs<'words'>;
