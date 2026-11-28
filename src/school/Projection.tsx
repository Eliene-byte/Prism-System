import { useState } from 'react';
import { Icon } from '../components/Marks';
import { MaterialSequence } from './MaterialSequence';
import { className, kinds, schoolHref, type Campus, type Work } from './model';

// A classroom surface, not a mirror of a student's completed or graded sheet.
export function Projection({ s, w }: { s: Campus; w: Work }) {
  const [index, select] = useState(0),
    [answer, reveal] = useState(false),
    [guide, explain] = useState(false);
  const q = w.items[index];
  const move = (n: number) => {
    reveal(false);
    explain(false);
    select(n);
  };
  return (
    <section className="class-projection" aria-label="Projeção para a turma">
      <header>
        <span className="community-kicker">
          <Icon name="monitor" size={16} /> LOUSA DA TURMA
        </span>
        <a className="btn btn-outline" href={schoolHref('atividade/' + w.id)}>
          Sair da projeção
        </a>
      </header>
      <p className="projection-byline">
        {className(s, w.classId)} · {kinds[w.kind]}
      </p>
      <h1>{w.title}</h1>
      {q ? (
        <>
          <div className="project-slide">
            <span className="community-kicker">
              QUESTÃO {index + 1} DE {w.items.length} · {q.subject}
            </span>
            <h2>{q.prompt}</h2>
            {q.kind === 'objetiva' ? (
              <ol type="A">
                {q.choices.map((x, i) => (
                  <li key={i} className={answer && q.correct === i ? 'project-answer' : ''}>
                    {x}
                    {answer && q.correct === i && <b> · Resposta esperada</b>}
                  </li>
                ))}
              </ol>
            ) : (
              <p>Converse sobre o caminho que levaria a uma resposta.</p>
            )}
            {guide && (
              <aside>
                <b>Comentário docente</b>
                <p>{q.guide}</p>
              </aside>
            )}
          </div>
          <div className="projection-controls">
            <div>
              <button
                className="btn btn-outline"
                disabled={index === 0}
                onClick={() => move(index - 1)}
              >
                <Icon name="left" size={15} /> Anterior
              </button>
              <button
                className="btn btn-green"
                disabled={index === w.items.length - 1}
                onClick={() => move(index + 1)}
              >
                Próxima <Icon name="right" size={15} />
              </button>
            </div>
            <div>
              {q.kind === 'objetiva' && (
                <button className="text-link" aria-pressed={answer} onClick={() => reveal(!answer)}>
                  {answer ? 'Ocultar resposta' : 'Mostrar resposta'}
                </button>
              )}
              <button className="text-link" aria-pressed={guide} onClick={() => explain(!guide)}>
                {guide ? 'Ocultar comentário' : 'Mostrar comentário'}
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="project-slide">
          <span className="community-kicker">ROTEIRO DE AULA</span>
          <p>{w.plan}</p>
        </div>
      )}
      <MaterialSequence steps={w.sequence} />
      <small>Via coletiva: nenhuma entrega, nome de estudante ou nota na lousa.</small>
    </section>
  );
}
