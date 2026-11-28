import type { ReactNode } from 'react';
import { Icon, type IconName } from '../components/Marks';
import {
  className,
  kinds,
  materials,
  phases,
  schoolHref,
  shortDate,
  type Campus,
  type Work,
} from './model';
export function Heading({
  kicker,
  title,
  children,
  action,
}: {
  kicker: string;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="campus-title">
      <div>
        <span className="section-eyebrow">
          <span />
          {kicker}
        </span>
        <h1 id="page-title">
          {title}
          <span className="title-period">.</span>
        </h1>
        {children && <p>{children}</p>}
      </div>
      {action}
    </header>
  );
}
export function Back({
  to = '',
  children = 'Voltar ao mural',
}: {
  to?: string;
  children?: ReactNode;
}) {
  return (
    <a className="text-link campus-back" href={schoolHref(to)}>
      <Icon name="back" size={15} />
      {children}
    </a>
  );
}
export function Box({
  title,
  label,
  children,
  action,
}: {
  title: string;
  label?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="campus-box">
      <header>
        {label && <span className="paper-label">{label}</span>}
        <div>
          <h2>{title}</h2>
          {action}
        </div>
      </header>
      {children}
    </section>
  );
}
export function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={'campus-field' + (wide ? ' span-all' : '')}>
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Blank({
  title,
  children,
  icon = 'notes',
}: {
  title: string;
  children?: ReactNode;
  icon?: IconName;
}) {
  return (
    <div className="campus-blank">
      <Icon name={icon} size={21} />
      <div>
        <b>{title}</b>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
export function Badge({ children, tone = 'sage' }: { children: ReactNode; tone?: string }) {
  return <span className={`school-badge badge-${tone}`}>{children}</span>;
}
export function WorkRow({
  s,
  w,
  status,
  to,
}: {
  s: Campus;
  w: Work;
  status?: string;
  to?: string;
}) {
  return (
    <a className="work-row" href={schoolHref(to || `atividade/${w.id}`)}>
      <span className={`work-symbol symbol-${w.kind}`}>
        <Icon
          name={w.kind === 'aula' ? 'book' : w.kind === 'tarefa' ? 'pencil' : 'practice'}
          size={19}
        />
      </span>
      <span className="work-row-copy">
        <small>
          {kinds[w.kind]} · {className(s, w.classId)}
        </small>
        <strong>{w.title}</strong>
        <small>
          {w.kind === 'aula' ? 'Aula' : 'Prazo'}: {shortDate(w.kind === 'aula' ? w.opens : w.due)}
        </small>
      </span>
      <Badge tone={w.phase === 'rascunho' ? 'gold' : w.phase === 'agendada' ? 'blue' : 'sage'}>
        {status || phases[w.phase]}
      </Badge>
      <Icon name="right" size={16} />
    </a>
  );
}
export function ResourceLink({ id }: { id: string }) {
  const r = materials[id];
  return r ? (
    <a className="campus-resource" href={r.href}>
      <Icon name={id === 'horta' || id === 'rotacao' ? 'flask' : 'book'} size={16} />
      {r.title}
      <Icon name="diagonal" size={14} />
    </a>
  ) : null;
}
export function Metrics({
  items,
}: {
  items: { title: string; n: number | string; icon: IconName }[];
}) {
  return (
    <dl className="campus-metrics">
      {items.map((i, n) => (
        <div key={i.title} className={'metric-' + n}>
          <dt>{i.title}</dt>
          <dd>
            {i.n}
            <span aria-hidden="true">
              <Icon name={i.icon} size={19} />
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
