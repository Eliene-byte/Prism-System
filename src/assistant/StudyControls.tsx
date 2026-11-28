import Dialog from '../components/Dialog';
import { Icon } from '../components/Marks';
import { getStage, stages } from '../content';
import { fmt } from '../school/model';
import { reasons, type Evidence } from '../trail/evidence';
import {
  topics,
  topicReason,
  levels,
  practiceLink,
  readingLink,
  type Topic,
  type Preferences,
  type Level,
} from './study';

export function StudyLinks({
  topic,
  level,
  pupil,
}: {
  topic: Topic;
  level: Level;
  pupil: boolean;
}) {
  const practice = practiceLink(topic, level, pupil);
  return (
    <div className="chat-study-links">
      <a href={readingLink(topic)}>
        <Icon name="book" size={15} /> Ler o capítulo
      </a>
      <a href={practice.href}>
        {practice.label} <Icon name="arrow" size={14} />
      </a>
    </div>
  );
}
export function StudyControls({
  topic,
  level,
  prefs,
  linked,
  link,
  save,
  e,
  schoolState,
  retry,
  pupil,
  onDismiss,
}: {
  topic: Topic;
  level: Level;
  prefs: Preferences;
  linked: boolean;
  link: (on: boolean) => void;
  save: (p: Preferences) => void;
  e: Evidence;
  schoolState: string;
  retry?: () => void;
  pupil: boolean;
  onDismiss: () => void;
}) {
  const row = e.escola?.pontos_devolvidos.find(
    (s) => s.capitulo === topic.chapter && s.foco === topic.focus,
  );
  return (
    <Dialog className="ai-review chat-settings" title="Personalizar estudo" onDismiss={onDismiss}>
      <p className="ai-label">
        <Icon name="compass" size={16} /> MEU PONTO DE PARTIDA
      </p>
      <h2>Como você quer estudar?</h2>
      <p>
        Escolha o que ficou difícil e a quantidade de ajuda. A sugestão usa seus registros, mas a
        decisão é sua.
      </p>
      <label className="ai-check studio-link-study">
        <input type="checkbox" checked={linked} onChange={(ev) => link(ev.target.checked)} />{' '}
        Vincular este capítulo e o apoio à conversa
      </label>
      <div className="chat-fields">
        <label>
          Capítulo de estudo
          <select
            value={topic.chapter}
            onChange={(ev) =>
              save({ ...prefs, topic: topics.find((t) => t.chapter === ev.target.value)!.id })
            }
          >
            {stages.map((s) => (
              <optgroup key={s.id} label={s.name}>
                {topics
                  .filter(
                    (t, i) =>
                      t.skill.stage === s.id &&
                      topics.findIndex((v) => v.chapter === t.chapter) === i,
                  )
                  .map((t) => (
                    <option key={t.chapter} value={t.chapter}>
                      {t.lesson.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Foco que quero trabalhar
          <select value={topic.id} onChange={(ev) => save({ ...prefs, topic: ev.target.value })}>
            {topics
              .filter((t) => t.chapter === topic.chapter)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
          </select>
        </label>
        <label>
          Ajuda que quero receber
          <select
            value={level}
            onChange={(ev) => save({ ...prefs, level: ev.target.value as Level })}
          >
            {(Object.keys(levels) as Level[]).map((k) => (
              <option key={k} value={k}>
                {levels[k].label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="chat-diagnosis">
        <b>
          {prefs.topic ? 'Foco escolhido' : 'Foco sugerido'} · {getStage(topic.skill.stage).name}
        </b>
        <p>
          {reasons[topicReason(topic, e)]}{' '}
          {row &&
            `${fmt(row.obtidos)} de ${fmt(row.possiveis)} pontos devolvidos neste foco (${row.questoes} ${row.questoes === 1 ? 'questão' : 'questões'}).`}
        </p>
        <button onClick={() => save({ ...prefs, topic: null, level: null })}>
          Usar a sugestão do meu percurso
        </button>
      </div>
      <details className="ai-inspect">
        <summary>De onde vêm os indícios?</summary>
        <p>
          {e.cadernos.length} cadernos explorados · {e.atlas.length} habilidades sondadas ·{' '}
          {e.montagens.length} montagens conferidas neste perfil.
        </p>
        <p>
          {e.escola
            ? `${e.escola.participacao.devolutivas} devolutivas e ${e.escola.participacao.entregas} entregas em ${e.escola.participacao.propostas} propostas das turmas atuais, em todos os períodos. Treinos e marcações do organizador não são notas.`
            : schoolState}
        </p>
        {!!e.escola?.pontos_devolvidos.length && (
          <ul className="chat-score-list" aria-label="Pontos devolvidos por foco">
            {e.escola.pontos_devolvidos.map((s) => (
              <li key={s.capitulo + ':' + s.foco}>
                <span>
                  {topics.find((t) => t.chapter === s.capitulo && t.focus === s.foco)?.label ||
                    topics.find((t) => t.chapter === s.capitulo)?.lesson.title ||
                    'Outras atividades'}
                </span>
                <b>
                  {fmt(s.obtidos)} / {fmt(s.possiveis)} pt.
                </b>
              </li>
            ))}
          </ul>
        )}
        {retry && (
          <button className="ai-secondary" onClick={retry}>
            Consultar escola novamente
          </button>
        )}
        <p>
          Uma questão sem correção não vale zero. Esses registros só são enviados à IA se você os
          selecionar em Contexto antes de enviar a mensagem.
        </p>
      </details>
      <StudyLinks topic={topic} level={level} pupil={pupil} />
      <div className="ai-review-actions">
        <button className="ai-primary" onClick={onDismiss}>
          Voltar à conversa <Icon name="arrow" size={15} />
        </button>
      </div>
    </Dialog>
  );
}
