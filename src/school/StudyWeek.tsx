import { Icon } from '../components/Marks';
import { pathHref } from '../navigation';
import { addDay, materials, monday, schoolHref, shortDate, type Campus } from './model';
import { Box } from './Shared';
// Explain every priority. Never infer a low score from a missing delivery or a pending correction.
export function StudyWeek({ s }: { s: Campus }) {
  const start = monday(s.today),
    end = addDay(start, 6);
  const work = s.works
    .filter(
      (w) =>
        w.kind !== 'aula' &&
        w.phase === 'aberta' &&
        !s.attempts.some((a) => a.workId === w.id && a.submitted),
    )
    .sort((a, b) => a.due.localeCompare(b.due))[0];
  const released = s.attempts.filter((a) => a.released && a.studentId === s.me.id);
  const scored = released
    .flatMap((a) => {
      const w = s.works.find((w) => w.id === a.workId);
      return w
        ? w.items.flatMap((q, i) =>
            typeof a.earned[i] === 'number'
              ? [
                  {
                    w,
                    skill: q.skill,
                    ratio: a.earned[i]! / q.points,
                    day: a.released!,
                  },
                ]
              : [],
          )
        : [];
    })
    .sort((a, b) => a.ratio - b.ratio || b.day.localeCompare(a.day));
  const target = scored[0];
  const stage =
    s.classes.find((c) => c.id === (target?.w.classId || work?.classId))?.stage ||
    s.classes[0]?.stage;
  const picks: { title: string; why: string; href: string; label: string }[] = [];
  if (work)
    picks.push({
      title: work.title,
      why: `Atividade aberta e ainda sem entrega. Prazo: ${shortDate(work.due)}.`,
      href: schoolHref('atividade/' + work.id),
      label: 'ORGANIZAR A ENTREGA',
    });
  if (target) {
    const mat = materials[target.w.resource];
    picks.push({
      title: target.skill,
      why:
        target.ratio < 1
          ? 'Entre as respostas já devolvidas, esta habilidade teve a menor proporção de pontos. Releia a devolutiva e tente explicar a ideia.'
          : 'Há uma resposta com pontuação integral. Experimente aplicar a ideia em outra situação.',
      href: mat?.href || schoolHref('atividade/' + target.w.id),
      label: target.ratio < 1 ? 'RETOMAR UMA IDEIA' : 'APLICAR EM OUTRO CONTEXTO',
    });
  }
  if (stage)
    picks.push({
      title: 'Praticar no Atlas',
      why: 'Faça a sondagem ou retome a revisão marcada no seu percurso individual. Essa prática não altera a nota da turma.',
      href: pathHref(stage),
      label: 'ESTUDO INDIVIDUAL',
    });
  return (
    <div className="campus-section-gap">
      <Box
        title="Pistas para a semana"
        action={
          <a className="text-link" href={schoolHref('ritmo')}>
            Ver plano dia a dia <Icon name="arrow" size={14} />
          </a>
        }
        label={`DE ${shortDate(start).toLocaleUpperCase('pt-BR')} A ${shortDate(end).toLocaleUpperCase('pt-BR')}`}
      >
        {picks.length ? (
          picks.map((p, i) => (
            <a key={p.label} className="week-study-stop" href={p.href}>
              <span className="station-number">0{i + 1}</span>
              <span>
                <small>{p.label}</small>
                <strong>{p.title}</strong>
                <span>{p.why}</span>
              </span>
              <Icon name="arrow" size={15} />
            </a>
          ))
        ) : (
          <p className="campus-footnote">O roteiro aparecerá quando a escola vincular uma turma.</p>
        )}
      </Box>
    </div>
  );
}
