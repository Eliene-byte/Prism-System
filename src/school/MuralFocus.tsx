import { useState } from 'react';
import { Icon } from '../components/Marks';
import {
  addDay,
  className,
  kinds,
  personName,
  schoolHref,
  shortDate,
  type Campus,
  type Work,
} from './model';

export function eventDay(w: Work) {
  return w.kind === 'aula' ? w.opens : w.due;
}
export function asSchoolDay(raw: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '';
  const t = new Date(raw + 'T12:00:00Z');
  return Number.isFinite(t.getTime()) && t.toISOString().slice(0, 10) === raw ? raw : '';
}
function spotlight(s: Campus) {
  const target = (w: Work) => schoolHref('atividade/' + w.id);
  if (s.me.role === 'estudante') {
    const w = s.works
      .filter(
        (w) =>
          w.phase === 'aberta' &&
          w.kind !== 'aula' &&
          !s.attempts.some((a) => a.workId === w.id && a.studentId === s.me.id && a.submitted),
      )
      .sort((a, b) => a.due.localeCompare(b.due))[0];
    return w
      ? {
          kicker: 'PRÓXIMA ENTREGA',
          title: w.title,
          detail: `${className(s, w.classId)} · ${kinds[w.kind]} até ${shortDate(w.due)}`,
          href: target(w),
          label: 'Abrir atividade',
        }
      : {
          kicker: 'ESTUDO INDIVIDUAL',
          title: 'Nenhuma entrega aberta por fazer.',
          detail: 'Aproveite para retomar um capítulo ou praticar no seu ritmo.',
          href: schoolHref('estudo'),
          label: 'Ver meu estudo',
        };
  }
  if (s.me.role === 'familia') {
    const a = s.attempts
        .filter((a) => a.released)
        .sort((a, b) => b.released!.localeCompare(a.released!))[0],
      w = s.works.find((w) => w.id === a?.workId);
    return w && a
      ? {
          kicker: 'ÚLTIMA DEVOLUTIVA',
          title: w.title,
          detail: `${personName(s, a.studentId)} · Correção liberada em ${shortDate(a.released!)}`,
          href: target(w),
          label: 'Ler devolutiva',
        }
      : {
          kicker: 'ACOMPANHAMENTO',
          title: 'O que vem pela frente?',
          detail: 'Ainda não há correções liberadas. Consulte os prazos dos estudantes vinculados.',
          href: schoolHref('agenda'),
          label: 'Consultar prazos',
        };
  }
  if (s.me.role === 'docente') {
    const a = s.attempts
        .filter((a) => a.submitted && !a.released)
        .sort((a, b) => a.submitted!.localeCompare(b.submitted!))[0],
      w = s.works.find((w) => w.id === a?.workId);
    return w && a
      ? {
          kicker: 'PRÓXIMA CORREÇÃO',
          title: w.title,
          detail: `${personName(s, a.studentId)} · ${className(s, w.classId)} · Entrega de ${shortDate(a.submitted!)}`,
          href: target(w),
          label: 'Abrir correção',
        }
      : {
          kicker: 'OFICINA DOCENTE',
          title: 'Prepare sua próxima aula.',
          detail: 'A fila de devolutivas está em dia. Comece com um roteiro editável.',
          href: schoolHref('modelos'),
          label: 'Explorar modelos',
        };
  }
  const pending = s.attempts.filter((a) => a.submitted && !a.released).length;
  return {
    kicker: 'GESTÃO PEDAGÓGICA',
    title: pending
      ? `${pending} ${pending === 1 ? 'entrega aguarda' : 'entregas aguardam'} devolutiva.`
      : 'Acompanhe o trabalho das turmas.',
    detail:
      'Compare participação e pontos já liberados no relatório. Uma entrega sem correção ainda não é nota.',
    href: schoolHref('relatorios'),
    label: 'Abrir observatório',
  };
}
export function MuralFocus({ s }: { s: Campus }) {
  const focus = spotlight(s),
    [offset, setOffset] = useState(0),
    day = addDay(s.today, offset);
  const events = s.works.filter((w) => w.phase !== 'rascunho');
  const rows = events.filter((w) => eventDay(w) === day);
  return (
    <div className="mural-focus-grid">
      <section className="mural-focus" aria-labelledby="focus-title">
        <span className="feature-tag">
          <i />
          {focus.kicker}
        </span>
        <h2 id="focus-title">{focus.title}</h2>
        <p>{focus.detail}</p>
        <div className="feature-actions">
          <a className="feature-primary" href={focus.href}>
            {focus.label} <Icon name="arrow" size={15} />
          </a>
          {s.me.role === 'estudante' ? (
            <a href={schoolHref('ritmo')}>Abrir meu plano</a>
          ) : s.me.role === 'familia' ? (
            <a href={schoolHref('relatorios')}>Ver relatório da família</a>
          ) : (
            <a href={schoolHref('planejar')}>Planejar atividade</a>
          )}
        </div>
      </section>
      <section className="mural-days" aria-label="Próximos sete dias">
        <header>
          <span className="portal-kicker">
            <Icon name="calendar" size={14} /> AGENDA ESCOLAR
          </span>
          <h2>Próximos sete dias</h2>
        </header>
        <div className="day-picker" role="group" aria-label="Dia para consultar">
          {Array.from({ length: 7 }, (_, i) => {
            const d = addDay(s.today, i),
              n = events.filter((w) => eventDay(w) === d).length;
            const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' })
              .format(new Date(d + 'T12:00:00Z'))
              .replace('.', '');
            return (
              <button key={d} aria-pressed={offset === i} onClick={() => setOffset(i)}>
                <small>{weekday}</small> <strong>{Number(d.slice(-2))}</strong>
                <span className="sr-only">
                  {i === 0 ? ', hoje' : ''} · {shortDate(d)} · {n}{' '}
                  {n === 1 ? 'compromisso' : 'compromissos'}
                </span>
                <i className={n ? 'marked' : ''} />
              </button>
            );
          })}
        </div>
        <div className="day-detail" aria-live="polite">
          {rows.length ? (
            <>
              <span>
                {offset === 0 ? 'HOJE' : shortDate(day)} ·{' '}
                {rows.length === 1 ? '1 COMPROMISSO' : `${rows.length} COMPROMISSOS`}
              </span>
              <a href={schoolHref('atividade/' + rows[0].id)}>
                {rows[0].title} <Icon name="right" size={14} />
              </a>
            </>
          ) : (
            <p>
              Sem aulas ou prazos marcados {offset === 0 ? 'para hoje' : `em ${shortDate(day)}`}.
            </p>
          )}
        </div>
        <a className="portal-inline" href={schoolHref('agenda/' + day)}>
          Ver agenda do dia <Icon name="arrow" size={14} />
        </a>
      </section>
    </div>
  );
}
