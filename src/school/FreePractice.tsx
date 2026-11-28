import { useState } from 'react';
import { Icon } from '../components/Marks';
import { Back, Blank, Field, Heading } from './Shared';
import { classCaption, materials, schoolHref, type Campus } from './model';
import type { Route } from '../navigation';
import { modes, type Mode } from './study-model';
import { StudyAlert } from './WeeklyStudy';
import { useSchoolFeed } from './useSchoolFeed';
import { useStudyAction } from './useStudyAction';

type Shelf = {
  chapters: {
    id: string;
    subject: string;
    title: string;
    focuses: { id: string; label: string }[];
  }[];
};
const firstChapter = {
  infantil: 'asas',
  iniciais: 'medidas',
  finais: 'terra',
  medio: 'luz',
};
export function FreePractice({
  s,
  chapter,
  hint,
}: {
  s: Campus;
  chapter: string;
  hint?: Route['practice'];
}) {
  const feed = useSchoolFeed<Shelf>('/estudo/acervo', s.classes.length ? s.me.id : null, 60000),
    m = useStudyAction<{ id: string }>(s.me.id, feed.refresh);
  const [cid, setCid] = useState(s.classes[0]?.id || ''),
    [ref, setRef] = useState(chapter || firstChapter[s.classes[0]?.stage || 'iniciais']),
    [chosen, setFocus] = useState(hint?.focus || ''),
    [mode, setMode] = useState<Mode>(hint?.mode || 'essencial');
  const ch = feed.data?.chapters.find((x) => x.id === ref) || feed.data?.chapters[0],
    focus = ch?.focuses.find((f) => f.id === chosen) || ch?.focuses[0];
  return (
    <>
      <Back to="estudo">Voltar ao estudo personalizado</Back>
      <Heading title="Treinar por conta própria" kicker="ESTUDO PERSONALIZADO · OFICINA ABERTA">
        Você escolhe o capítulo, a habilidade e a dificuldade. A segunda questão muda de acordo com
        a sua primeira resposta.
      </Heading>
      <StudyAlert error={feed.error || m.error} refresh={feed.refresh} />
      {!s.classes.length ? (
        <Blank title="Nenhuma turma vinculada.">
          Peça à escola para conferir seu acesso. Os cadernos públicos e o Atlas continuam
          disponíveis na mesa.
        </Blank>
      ) : !ch || !focus ? (
        !feed.error && <p role="status">Abrindo o acervo de treino…</p>
      ) : (
        <form
          className="free-study-sheet"
          onSubmit={(ev) => {
            ev.preventDefault();
            void m.run('livre', { classId: cid, chapter: ch.id, focus: focus.id, mode }, (r) => {
              location.hash = schoolHref('treino/' + r.id);
            });
          }}
        >
          <header>
            <Icon name="pencil" size={21} />
            <div>
              <span className="study-eyebrow">FICHA DE ESCOLHA</span>
              <h2>O que quero investigar?</h2>
            </div>
          </header>
          <div className="campus-form form-grid">
            <Field label="Turma do meu caderno">
              <select value={cid} onChange={(e) => setCid(e.target.value)}>
                {s.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {classCaption(c)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Capítulo de estudo">
              <select
                value={ch.id}
                onChange={(e) => {
                  setRef(e.target.value);
                  setFocus('');
                }}
              >
                {feed.data!.chapters.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Habilidade que quero praticar">
              <select value={focus.id} onChange={(e) => setFocus(e.target.value)}>
                {ch.focuses.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Modalidade do treino">
              <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                {(Object.keys(modes) as Mode[]).map((k) => (
                  <option key={k} value={k}>
                    {modes[k]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <p>
            São duas objetivas e uma explicação escrita. Se você já começou esta combinação na
            semana, continuará do ponto salvo. Para crianças pequenas, um adulto pode ler e
            registrar a fala.
          </p>
          <div className="practice-actions">
            <button className="btn btn-green" disabled={m.busy}>
              Abrir meu treino <Icon name="arrow" size={15} />
            </button>
            <a className="text-link" href={materials[ch.id].href}>
              Ler o capítulo primeiro
            </a>
          </div>
        </form>
      )}
    </>
  );
}
