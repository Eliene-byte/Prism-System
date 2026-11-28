import { Box } from './Shared';
import { fmt, grade, type Attempt, type Work, type Person } from './model';
type Row = { p: Person; w: Work; a?: Attempt };
// A suggestion for the teacher, never a permanent classification or an automated grade.
export function SupportLens({ rows, focus }: { rows: Row[]; focus: (id: string) => void }) {
  const students = new Map<string, Row[]>();
  for (const row of rows)
    if (row.w.phase !== 'agendada') {
      const list = students.get(row.p.id) || [];
      list.push(row);
      students.set(row.p.id, list);
    }
  return (
    <div className="campus-section-gap">
      <Box title="Apoio por estudante" label="PARTICIPAÇÃO E DESEMPENHO">
        <p className="support-method">
          Prazos encerrados sem entrega pedem contato, não nota zero. Entre devolutivas liberadas,
          menos de 60% dos pontos sugere retomada; a partir de 85%, um novo desafio. São pistas para
          conversar, não níveis de domínio.
        </p>
        {Array.from(students, ([id, list]) => {
          const missing = list.filter((x) => x.w.phase === 'encerrada' && !x.a?.submitted).length,
            graded = list.filter((x) => x.a?.released),
            max = graded.reduce((n, x) => n + x.w.total, 0),
            points = graded.reduce((n, x) => n + grade(x.a!), 0),
            submitted = list.filter((x) => x.a?.submitted).length;
          const suggestion = missing
            ? 'Combinar uma entrega'
            : !max
              ? submitted
                ? 'Aguardar devolutiva'
                : 'Acompanhar o prazo'
              : points / max < 0.6
                ? 'Retomar com apoio'
                : points / max >= 0.85
                  ? 'Propor um desafio'
                  : 'Orientar a próxima prática';
          return (
            <div key={id} className="support-line">
              <div>
                <h3>{list[0].p.name}</h3>
                <p>
                  {submitted} de {list.length} entregues · {missing} fora do prazo sem entrega ·{' '}
                  {max ? `${fmt(points)} de ${fmt(max)} pontos liberados` : 'sem nota liberada'}
                </p>
              </div>
              <div>
                <strong>{suggestion}</strong>
                <button className="text-link" onClick={() => focus(id)}>
                  Ver registros de {list[0].p.name}
                </button>
              </div>
            </div>
          );
        })}
        {!students.size && (
          <p className="support-method">Sem atividades já abertas para analisar nesta seleção.</p>
        )}
      </Box>
    </div>
  );
}
