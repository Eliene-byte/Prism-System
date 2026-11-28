import { getStage } from '../content';
import { displayDay } from '../learning/engine';
import { labs } from '../learning/experiments';
import { dueLabel, exportReport, reportData, roundOutcome, type Report } from '../learning/report';
import type { AtlasState } from '../learning/useAtlas';
import { areaHref, labHref, lessonHref, navigate, pathHref, type StageFilter } from '../navigation';
import type { ReadingState } from '../useReading';
import { Icon, type IconName } from './Marks';
import { PageHeading, StageSelect } from './ReadingRoom';

function Count({
  n,
  label,
  icon,
  tone,
}: {
  n: number;
  label: string;
  icon: IconName;
  tone: string;
}) {
  return (
    <div className={`evidence-counter ${tone}`}>
      <dt>{label}</dt>
      <dd>
        {n}
        <span aria-hidden="true">
          <Icon name={icon} size={18} />
        </span>
      </dd>
    </div>
  );
}
function Ledger({ report }: { report: Report }) {
  return (
    <section className="ledger">
      <div className="ledger-caption">
        <span className="paper-label">
          <Icon name="books" size={15} /> FOLHA 01
        </span>
        <h2>Cadernos e respostas</h2>
        <p>Concluir o caderno não informa se a questão foi resolvida na primeira tentativa.</p>
      </div>
      <div className="ledger-table-wrap">
        <table className="ledger-table">
          <caption className="sr-only">Registro por caderno da etapa selecionada</caption>
          <thead>
            <tr>
              <th scope="col">Caderno</th>
              <th scope="col">Leitura</th>
              <th scope="col">Questão do caderno</th>
            </tr>
          </thead>
          <tbody>
            {report.books.map((b) => (
              <tr key={b.lesson.id}>
                <th scope="row">
                  <a href={lessonHref(b.lesson.id)}>{b.lesson.title}</a>
                  <small>{getStage(b.lesson.stage).name}</small>
                </th>
                <td>
                  <span className={`evidence-chip ${b.done ? 'tint-done' : ''}`}>{b.reading}</span>
                </td>
                <td>
                  {b.outcome}
                  {b.check && (
                    <small>
                      {b.check.tries.length}{' '}
                      {b.check.tries.length === 1
                        ? 'alternativa verificada'
                        : 'alternativas verificadas'}{' '}
                      · {displayDay(b.check.day)}
                    </small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function Actions({ report, today, stage }: { report: Report; today: string; stage: StageFilter }) {
  return (
    <section className="ledger">
      <div className="ledger-caption">
        <span className="paper-label">
          <Icon name="map" size={15} /> FOLHA 02
        </span>
        <h2>Habilidades e mediação</h2>
        <p>
          Abra uma habilidade para consultar a resposta inicial, as práticas e uma proposta para a
          próxima conversa.
        </p>
      </div>
      {report.entries.length ? (
        <div className="evidence-skills">
          {report.entries.map((e) => {
            const latest = e.rounds.at(-1);
            return (
              <details key={e.skill.id} className="evidence-detail">
                <summary>
                  <Icon name="right" size={15} />
                  <span>
                    <strong>{e.skill.title}</strong>
                    <small>
                      {getStage(e.skill.stage).name} · Sondagem: {e.initial}
                    </small>
                  </span>
                  <span className="evidence-chip">
                    {latest ? roundOutcome(latest) : 'Ainda sem prática'}
                  </span>
                </summary>
                <div className="evidence-inside">
                  <p>
                    <b>Pergunta inicial:</b> {e.skill.items[0].prompt}
                  </p>
                  <p>
                    <b>Resposta registrada:</b>{' '}
                    {e.answer === -1 ? 'Ainda não sei.' : e.skill.items[0].choices[e.answer]}
                  </p>
                  {e.rounds.length > 0 && (
                    <ul className="evidence-rounds">
                      {e.rounds.map((r, i) => (
                        <li key={i}>
                          <b>{i === 0 ? 'Aplicação' : `Revisão ${i}`}</b> ·{' '}
                          {displayDay(r.finished || r.started)} · {roundOutcome(r)} ·{' '}
                          {r.tries.length}{' '}
                          {r.tries.length === 1
                            ? 'alternativa verificada'
                            : 'alternativas verificadas'}
                          {r.hint ? ' · Pista solicitada' : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p>
                    <b>Revisão:</b> {dueLabel(e.due, today)}.
                  </p>
                  <aside>
                    <span className="paper-label">SUGESTÃO DE MEDIAÇÃO</span>
                    <p>{e.skill.intervention}</p>
                  </aside>
                  <a href={pathHref(e.skill.stage)} className="text-link">
                    Ver o percurso desta etapa <Icon name="arrow" size={15} />
                  </a>
                </div>
              </details>
            );
          })}
        </div>
      ) : (
        <div className="ledger-blank">
          <Icon name="compass" size={24} />
          <div>
            <b>Ainda não há respostas de sondagem nesta seleção.</b>
            <p>As primeiras respostas já permitem conversar sobre como o estudante pensou.</p>
            <a className="text-link" href={areaHref('percurso', stage)}>
              Abrir meu percurso <Icon name="arrow" size={14} />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
export function Educator({
  reading,
  atlas,
  stage,
}: {
  reading: ReadingState;
  atlas: AtlasState;
  stage: StageFilter;
}) {
  const report = reportData(atlas.state, reading.shelf.progress, stage, atlas.today);
  return (
    <div className="atlas-page educator-page">
      <PageHeading
        kicker="CADERNETA DE ACOMPANHAMENTO"
        title="Painel do educador"
        description="Observe o registro, ouça a explicação do estudante e escolha o próximo desafio."
      >
        <button className="btn btn-outline" onClick={() => exportReport(report, atlas.today)}>
          <Icon name="download" size={16} /> Baixar ficha CSV
        </button>
      </PageHeading>
      <div className="evidence-context">
        <div>
          <span className="record-label">
            <Icon name="person" size={17} /> FICHA INDIVIDUAL
          </span>
          <strong>{reading.shelf.profile.name || 'Estudante deste navegador'}</strong>
          <small>
            Registro local, não é uma turma. Em um navegador compartilhado, as tentativas se
            misturam.
          </small>
        </div>
        <StageSelect stage={stage} onChange={(s) => navigate(areaHref('educador', s))} />
      </div>
      <dl className="evidence-counters">
        <Count icon="book" n={report.completed} label="Cadernos concluídos" tone="sage-counter" />
        <Count icon="target" n={report.unaided} label="Resoluções sem pista" tone="blue-counter" />
        <Count icon="lamp" n={report.supported} label="Resoluções com apoio" tone="gold-counter" />
        <Count
          icon="calendar"
          n={report.reviews}
          label="Revisões disponíveis"
          tone="clay-counter"
        />
      </dl>
      <p className="report-key">
        <b>Como ler:</b> “Sem pista” é acerto na primeira tentativa registrada, sem abrir pista ou
        material de apoio no item. “Com apoio” inclui nova tentativa ou pista. Contamos questões de
        caderno, aplicações e revisões; sondagens e montagens ficam separadas. Isso não mede ajuda
        fora do sistema nem comprova domínio.
      </p>
      <Ledger report={report} />
      <Actions report={report} today={atlas.today} stage={stage} />
      <section className="ledger">
        <div className="ledger-caption">
          <span className="paper-label">
            <Icon name="flask" size={15} /> FOLHA 03
          </span>
          <h2>Diário experimental</h2>
          <p>
            Primeira montagem correta por investigação. Não entra no total de resoluções sem pista.
          </p>
        </div>
        {report.experiments.length ? (
          <ul className="experiment-ledger">
            {report.experiments.map((e) => (
              <li key={e.mission.id}>
                <Icon name="check" size={17} />
                <div>
                  <a href={labHref(e.mission.lab, e.mission.id)}>{e.mission.title}</a>
                  <small>
                    {labs[e.mission.lab].title} · {e.model}
                  </small>
                </div>
                <time dateTime={e.day}>{displayDay(e.day)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <div className="ledger-blank">
            <Icon name="flask" size={23} />
            <div>
              <b>Nenhuma montagem registrada nesta seleção.</b>
              <p>Abra uma bancada, teste uma previsão e confira a montagem para registrá-la.</p>
              <a href={areaHref('laboratorios')} className="text-link">
                Conhecer os laboratórios <Icon name="arrow" size={14} />
              </a>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
