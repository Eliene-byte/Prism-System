import { useState } from 'react';
import { Icon } from '../components/Marks';
import { AskAssistantLink } from '../components/AskAssistantLink';
import { StudyWeek } from './StudyWeek';
import { SupportLens } from './SupportLens';
import { Blank, Box, Field, Heading, Metrics, ResourceLink, WorkRow } from './Shared';
import { MuralFocus, asSchoolDay, eventDay } from './MuralFocus';
import {
  addDay,
  className,
  csvFile,
  fmt,
  grade,
  kinds,
  monday,
  personName,
  roster,
  schoolHref,
  shortDate,
  staff,
  statusFor,
  type Campus,
  type Work,
} from './model';
export function Mural({ s }: { s: Campus }) {
  const team = staff(s.me),
    pending = s.attempts.filter((a) => a.submitted && !a.released),
    grades = s.attempts.filter((a) => a.released),
    opened = s.works.filter((w) => w.phase === 'aberta' && w.kind !== 'aula'),
    upcoming = s.works
      .filter((w) => ['aberta', 'agendada'].includes(w.phase))
      .sort((a, b) => a.due.localeCompare(b.due));
  const heading =
    s.me.role === 'coordenacao'
      ? 'Caderneta da coordenação'
      : s.me.role === 'docente'
        ? 'Sala do professor'
        : s.me.role === 'familia'
          ? 'Caderneta da família'
          : 'Minha sala de aula';
  return (
    <>
      <Heading
        kicker="PORTAL DE ENSINO · PAINEL DA ESCOLA"
        title={heading}
        action={
          s.me.role === 'docente' ? (
            <a className="btn btn-green" href="#/assistente/criar">
              <Icon name="spark" size={16} />
              Criar por mim
            </a>
          ) : s.me.role === 'estudante' ? (
            <div className="personal-ai-actions">
              <AskAssistantLink />
              <a className="btn btn-outline" href="#/prisma-online">
                Prisma Online
              </a>
            </div>
          ) : undefined
        }
      >
        {s.me.name}, aqui está o movimento da sua escola.
      </Heading>
      <MuralFocus s={s} />
      {s.me.role === 'estudante' && (
        <a className="year-strip school-year-link" href={s.me.year ? '#/inicio' : '#/livros'}>
          <Icon name="book" size={23} />
          <span>
            <strong>{s.me.year ? 'Abrir minha mesa por ano' : 'Escolher meu livro por ano'}</strong>
            <small>Coleção Expedições · estudo individual, sem nota escolar</small>
          </span>
          <Icon name="arrow" />
        </a>
      )}
      <Metrics
        items={[
          { title: 'Turmas vinculadas', n: s.classes.length, icon: 'cap' },
          {
            title: s.me.role === 'estudante' ? 'Abertas por entregar' : 'Atividades abertas',
            n:
              s.me.role === 'estudante'
                ? opened.filter((w) => !s.attempts.some((a) => a.workId === w.id && a.submitted))
                    .length
                : opened.length,
            icon: 'practice',
          },
          {
            title: team ? 'Entregas a devolver' : 'Devolutivas recebidas',
            n: team ? pending.length : grades.length,
            icon: team ? 'pencil' : 'notes',
          },
        ]}
      />
      <div className="campus-columns">
        <Box
          title="Na agenda da turma"
          label="CADERNETA · PRAZOS"
          action={
            <a href={schoolHref('agenda')} className="text-link">
              Ver agenda <Icon name="arrow" size={14} />
            </a>
          }
        >
          {upcoming.slice(0, 4).map((w) => (
            <WorkRow
              key={w.id}
              s={s}
              w={w}
              status={s.me.role === 'estudante' ? statusFor(s, w) : undefined}
            />
          ))}
          {!upcoming.length && (
            <Blank title="Sem publicações abertas ou agendadas.">
              Os planos e as atividades aparecerão aqui depois da publicação.
            </Blank>
          )}
        </Box>
        <Box
          title={team ? 'Mesa de correção' : 'Últimas devolutivas'}
          label={team ? 'ATENÇÃO DOCENTE' : 'LEITURA DO REGISTRO'}
        >
          {(team ? pending : grades)
            .slice()
            .sort((a, b) => b.updated.localeCompare(a.updated))
            .slice(0, 4)
            .map((a) => {
              const w = s.works.find((w) => w.id === a.workId)!;
              return (
                <a
                  className="correction-slip"
                  key={w.id + a.studentId}
                  href={schoolHref(`atividade/${w.id}`)}
                >
                  <span className="roster-initial">{personName(s, a.studentId)[0]}</span>
                  <span>
                    <strong>{w.title}</strong>
                    <small>
                      {personName(s, a.studentId)} ·{' '}
                      {team ? 'Aguardando devolutiva' : `${fmt(grade(a))} de ${w.total} pontos`}
                    </small>
                  </span>
                  <Icon name="right" size={14} />
                </a>
              );
            })}
          {!(team ? pending : grades).length && (
            <Blank title={team ? 'Nenhuma entrega na fila.' : 'Ainda não há devolutivas.'}>
              {team
                ? 'As respostas entregues aparecem aqui.'
                : 'A pontuação é mostrada depois da liberação docente.'}
            </Blank>
          )}
        </Box>
      </div>
      {s.me.role === 'estudante' && <StudyWeek s={s} />}
    </>
  );
}
export function Agenda({ s, date = '' }: { s: Campus; date?: string }) {
  const initial = asSchoolDay(date);
  const [day, setDay] = useState(initial || s.today),
    [week, setWeek] = useState(monday(initial || s.today)),
    [period, setPeriod] = useState(initial ? 'dia' : 'semana'),
    [cid, setCid] = useState(''),
    [kind, setKind] = useState('');
  const until = addDay(week, 6);
  const rows = s.works.filter(
    (w) =>
      (period === 'dia'
        ? eventDay(w) === day && w.phase !== 'rascunho'
        : period === 'tudo' || (w.opens <= until && w.due >= week)) &&
      (!cid || cid === w.classId) &&
      (!kind || kind === w.kind),
  );
  return (
    <>
      <Heading
        kicker="PLANEJAMENTO COMPARTILHADO"
        title={s.me.role === 'estudante' ? 'Minha semana' : 'Agenda escolar'}
      >
        Aulas, tarefas, provas e simulados. Datas de abertura e prazo seguem o horário de Brasília.
      </Heading>
      <div className="week-bar">
        <span className="week-emblem">
          <Icon name="calendar" size={23} />
        </span>
        <div>
          <small>SEMANA LETIVA</small>
          <strong>
            {shortDate(week)} a {shortDate(until)}
          </strong>
        </div>
        <div className="week-turn">
          <button
            aria-label="Semana anterior"
            onClick={() => {
              setWeek(addDay(week, -7));
              setPeriod('semana');
            }}
          >
            <Icon name="left" size={15} />
          </button>
          <button
            onClick={() => {
              setWeek(monday(s.today));
              setPeriod('semana');
            }}
          >
            Hoje
          </button>
          <button
            aria-label="Próxima semana"
            onClick={() => {
              setWeek(addDay(week, 7));
              setPeriod('semana');
            }}
          >
            <Icon name="right" size={15} />
          </button>
        </div>
      </div>
      <div className="campus-filters">
        <Field label="Período da agenda">
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="dia">Aulas e prazos de um dia</option>
            <option value="semana">Nesta semana</option>
            <option value="tudo">Todas as datas</option>
          </select>
        </Field>
        {period === 'dia' && (
          <Field label="Dia da agenda">
            <input
              type="date"
              value={day}
              onChange={(e) => {
                const d = asSchoolDay(e.target.value);
                if (d) {
                  setDay(d);
                  setWeek(monday(d));
                }
              }}
            />
          </Field>
        )}
        <Field label="Turma da agenda">
          <select value={cid} onChange={(e) => setCid(e.target.value)}>
            <option value="">Todas as turmas</option>
            {s.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tipo de publicação">
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Todos os tipos</option>
            {Object.entries(kinds).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Box
        title={`${rows.length} ${rows.length === 1 ? 'publicação' : 'publicações'}`}
        label="ORDEM DE PRAZO"
      >
        {rows.map((w) => (
          <WorkRow
            key={w.id}
            s={s}
            w={w}
            status={s.me.role === 'estudante' ? statusFor(s, w) : undefined}
          />
        ))}
        {!rows.length && (
          <Blank title="Nenhuma publicação nesta seleção.">
            Consulte outras datas ou aguarde o planejamento da turma.
          </Blank>
        )}
      </Box>
    </>
  );
}
export function Reports({ s }: { s: Campus }) {
  const team = staff(s.me);
  const [cid, setCid] = useState(''),
    [pid, setPid] = useState(''),
    [period, setPeriod] = useState(s.me.role === 'familia' ? 'semana' : 'tudo'),
    [week, setWeek] = useState(monday(s.today));
  const end = addDay(week, 6);
  const works = s.works.filter(
    (w) =>
      w.kind !== 'aula' &&
      w.phase !== 'rascunho' &&
      (!cid || w.classId === cid) &&
      (period === 'tudo' || (w.due >= week && w.due <= end)),
  );
  const pairs = works.flatMap((w) =>
    roster(s, w.classId)
      .filter((p) => !pid || p.id === pid)
      .map((p) => ({ w, p, a: s.attempts.find((a) => a.workId === w.id && a.studentId === p.id) })),
  );
  const released = pairs.filter((x) => x.a?.released),
    handed = pairs.filter((x) => x.a?.submitted);
  const possible = released.reduce((n, { w }) => n + w.total, 0),
    earned = released.reduce((n, { a }) => n + grade(a!), 0);
  const sk = new Map<string, { earned: number; max: number; items: number; w: Work }>();
  for (const { w, a } of released)
    w.items.forEach((q, i) => {
      const k = q.subject + ' · ' + q.skill;
      const line = sk.get(k) || { earned: 0, max: 0, items: 0, w };
      line.earned += a!.earned[i] ?? 0;
      line.max += q.points;
      line.items++;
      sk.set(k, line);
    });
  const ordered = [...sk].sort((a, b) => a[1].earned / a[1].max - b[1].earned / b[1].max);
  const exportCSV = () =>
    csvFile('prisma-relatorio-escolar.csv', [
      [
        'Turma',
        'Estudante',
        'Atividade',
        'Tipo',
        'Prazo',
        'Situação',
        'Pontos liberados',
        'Pontos possíveis',
        'Devolutiva',
      ],
      ...pairs.map(({ w, p, a }) => [
        className(s, w.classId),
        p.name,
        w.title,
        kinds[w.kind],
        w.due,
        a?.released ? 'Devolvida' : a?.submitted ? 'Entregue' : 'Sem entrega',
        a?.released ? grade(a) : '',
        w.total,
        a?.released ? a.note : '',
      ]),
    ]);
  return (
    <>
      <Heading
        kicker="ACOMPANHAMENTO · EVIDÊNCIAS ESCOLARES"
        title={
          s.me.role === 'familia'
            ? 'Relatório da família'
            : team
              ? 'Observatório das turmas'
              : 'Meu relatório'
        }
        action={
          <button className="btn btn-outline" onClick={exportCSV}>
            <Icon name="download" size={16} /> Baixar relatório CSV
          </button>
        }
      >
        Entregas e pontos de avaliações publicadas. Uma ausência não é uma nota zero.
      </Heading>
      <div className="campus-filters">
        <Field label="Turma do relatório">
          <select
            value={cid}
            onChange={(e) => {
              setCid(e.target.value);
              setPid('');
            }}
          >
            <option value="">Todas as turmas</option>
            {s.classes.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Estudante do relatório">
          <select value={pid} onChange={(e) => setPid(e.target.value)}>
            <option value="">Todos os vinculados</option>
            {s.people
              .filter((p) => p.role === 'estudante' && (!cid || p.classIds.includes(cid)))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Período do relatório">
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="tudo">Todo o período</option>
            <option value="semana">Semana do prazo</option>
          </select>
        </Field>
        {period === 'semana' && (
          <Field label="Semana que contém a data">
            <input
              type="date"
              value={week}
              onChange={(e) => {
                if (e.target.value) setWeek(monday(e.target.value));
              }}
            />
          </Field>
        )}
      </div>
      {period === 'semana' && (
        <p className="report-window">
          Prazos entre {shortDate(week)} e {shortDate(end)}. Inclui somente estudantes vinculados.
        </p>
      )}
      <Metrics
        items={[
          {
            title: 'Entregas / previstas',
            n: `${handed.length} / ${pairs.length}`,
            icon: 'practice',
          },
          { title: 'Devolutivas liberadas', n: released.length, icon: 'notes' },
          {
            title: 'Pontos obtidos / avaliados',
            n: possible ? `${fmt(earned)} / ${possible}` : '—',
            icon: 'chart',
          },
        ]}
      />
      <div className="campus-columns">
        <Box title="Leitura por habilidade" label="SOMENTE DEVOLUTIVAS LIBERADAS">
          {ordered.map(([key, v]) => (
            <div key={key} className="skill-line">
              <div>
                <strong>{key}</strong>
                <span>
                  {fmt(v.earned)} / {v.max}
                </span>
              </div>
              <progress value={v.earned} max={v.max} aria-label={key} />
              <small>
                {v.items} {v.items === 1 ? 'resposta avaliada' : 'respostas avaliadas'} · pontos,
                não estimativa de domínio
              </small>
            </div>
          ))}
          {!ordered.length && (
            <Blank title="Ainda não há pontuação liberada nesta seleção.">
              Apenas entregas corrigidas e devolvidas entram no cálculo.
            </Blank>
          )}
        </Box>
        <Box title="Próxima conversa" label="MEDIAÇÃO SUGERIDA">
          {ordered[0] ? (
            <div className="report-advice">
              <span className="paper-label">
                {ordered[0][1].earned < ordered[0][1].max
                  ? 'PRIORIDADE DE RETOMADA'
                  : 'AMPLIAR O DESAFIO'}
              </span>
              <h3>{ordered[0][0]}</h3>
              <p>
                {ordered[0][1].earned < ordered[0][1].max
                  ? 'Retome uma resposta e peça uma justificativa antes de rever o material.'
                  : 'Experimente aplicar a ideia em um contexto diferente e explicar a escolha.'}
              </p>
              <ResourceLink id={ordered[0][1].w.resource} />
            </div>
          ) : (
            <Blank title="Converse sobre uma atividade recente.">
              Uma sugestão por habilidade aparece quando houver evidência liberada.
            </Blank>
          )}
        </Box>
      </div>
      {team && (
        <SupportLens
          rows={pairs}
          focus={(id) => {
            setPid(id);
            requestAnimationFrame(() => document.getElementById('activity-records')?.focus());
          }}
        />
      )}
      {s.me.role === 'coordenacao' && (
        <div className="campus-section-gap">
          <Box title="Comparar o planejamento das turmas" label="VISÃO DA COORDENAÇÃO">
            {s.classes
              .filter(
                (c) =>
                  (!cid || c.id === cid) && (!pid || roster(s, c.id).some((p) => p.id === pid)),
              )
              .map((c) => {
                const local = pairs.filter((p) => p.w.classId === c.id),
                  planned = s.works.filter(
                    (w) =>
                      w.classId === c.id &&
                      w.kind === 'aula' &&
                      w.phase !== 'rascunho' &&
                      (period === 'tudo' || (w.opens <= end && w.due >= week)),
                  );
                return (
                  <div className="record-line" key={c.id}>
                    <div>
                      <strong>{c.name}</strong>
                      <p>
                        {planned.length} plano(s) de aula ·{' '}
                        {works.filter((w) => w.classId === c.id).length} avaliação(ões) ou tarefa(s)
                      </p>
                    </div>
                    <span>
                      {local.filter((p) => p.a?.submitted).length} de {local.length} entregas
                    </span>
                  </div>
                );
              })}
          </Box>
        </div>
      )}
      <div className="campus-section-gap" id="activity-records" tabIndex={-1}>
        <Box
          title="Registro das atividades"
          label={team ? 'TURMAS E ESTUDANTES' : 'ACESSO INDIVIDUAL'}
        >
          {pairs.map(({ w, p, a }) => (
            <article className="record-line" key={w.id + p.id}>
              <div>
                <small>
                  {p.name} · {className(s, w.classId)}
                </small>
                <a href={schoolHref('atividade/' + w.id)}>{w.title}</a>
                {a?.released && a.note && <p>“{a.note}”</p>}
              </div>
              <strong>
                {a?.released
                  ? `${fmt(grade(a))} / ${w.total} pontos`
                  : a?.submitted
                    ? 'Aguardando devolutiva'
                    : 'Sem entrega'}
              </strong>
            </article>
          ))}
          {!pairs.length && (
            <Blank title="Sem atividades com estudantes vinculados neste período." />
          )}
        </Box>
      </div>
    </>
  );
}
