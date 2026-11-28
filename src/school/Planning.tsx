import { useState, type FormEvent } from 'react';
import { foldText, getStage, stages, type StageId } from '../content';
import { Icon } from '../components/Marks';
import { SequenceEditor } from './MaterialSequence';
import type { PlanSeed } from './LessonStudio';
import { Back, Badge, Blank, Box, Field, Heading, WorkRow } from './Shared';
import {
  addDay,
  classCaption,
  kinds,
  materials,
  schoolHref,
  type Act,
  type BankItem,
  type Campus,
  type Kind,
  type Work,
} from './model';
type Choice = { id: string; points: number };
function match(q: BankItem, term: string) {
  return foldText([q.prompt, q.subject, q.skill, q.reference || ''].join(' ')).includes(
    foldText(term.trim()),
  );
}
export function Planner({
  s,
  work,
  seed,
  act,
  busy,
}: {
  s: Campus;
  work?: Work;
  seed?: PlanSeed;
  act: Act;
  busy: boolean;
}) {
  const initial = work || seed;
  const [cid, setCid] = useState(
      initial?.classId ||
        s.classes.find((c) => c.stage === seed?.stage)?.id ||
        s.classes[0]?.id ||
        '',
    ),
    [kind, setKind] = useState<Kind>(initial?.kind || 'tarefa'),
    [title, setTitle] = useState(initial?.title || ''),
    [plan, setPlan] = useState(initial?.plan || ''),
    [opens, setOpens] = useState(work?.opens || s.today),
    [due, setDue] = useState(work?.due || addDay(s.today, 3)),
    [chapter, setChapter] = useState(initial?.chapter || ''),
    [place, setPlace] = useState(initial?.place || 'casa'),
    [resource, setResource] = useState(initial?.resource || ''),
    [sequence, setSequence] = useState<string[]>(initial?.sequence || []),
    [items, setItems] = useState<Choice[]>(
      initial?.items.map((q) => ({ id: q.id, points: q.points })) || [],
    ),
    [search, setSearch] = useState(''),
    [across, setAcross] = useState(false),
    [localError, setError] = useState('');
  const stage = s.classes.find((c) => c.id === cid)?.stage;
  const bank = s.bank.filter(
    (q) => (across || q.stage === stage || items.some((x) => x.id === q.id)) && match(q, search),
  );
  const drafts = s.works.filter((w) => w.phase === 'rascunho' && w.id !== work?.id);
  const save = (publish: boolean) => {
    setError('');
    if (!title.trim() || !plan.trim() || !cid || !opens || !due || due < opens) {
      setError('Informe a turma, o título, as orientações e um intervalo de datas válido.');
      return;
    }
    if (publish && kind !== 'aula' && !items.length) {
      setError('Escolha ao menos uma questão antes de publicar.');
      return;
    }
    void act(
      '/planejar',
      {
        id: work?.id,
        classId: cid,
        kind,
        title,
        plan,
        resource,
        sequence,
        chapter: kind === 'tarefa' || kind === 'simulado' ? chapter : '',
        place: kind === 'tarefa' ? place : 'casa',
        opens,
        due,
        items: kind === 'aula' ? [] : items,
        publish,
      },
      (r) => {
        location.hash = schoolHref('atividade/' + r.id);
      },
    );
  };
  if (!s.classes.length)
    return (
      <>
        <Heading kicker="OFICINA DOCENTE" title="Planejar atividade" />
        <Blank title="É preciso uma turma antes de planejar.">
          {s.me.role === 'coordenacao' ? (
            <a className="text-link" href={schoolHref('secretaria')}>
              Criar a primeira turma na secretaria
            </a>
          ) : (
            'Peça à coordenação para vincular sua conta a uma turma.'
          )}
        </Blank>
      </>
    );
  return (
    <>
      <Heading
        kicker="OFICINA DOCENTE · PLANEJAMENTO"
        title={work ? 'Editar rascunho' : seed ? 'Preparar nova publicação' : 'Planejar atividade'}
        action={
          !work && !seed ? (
            <a href={schoolHref('modelos')} className="btn btn-outline">
              <Icon name="layers" size={16} /> Explorar modelos
            </a>
          ) : undefined
        }
      >
        {seed
          ? 'A ficha é uma nova publicação. Confira a turma e as datas; nenhuma entrega ou nota é copiada.'
          : 'Publique um plano de aula ou componha uma tarefa, prova ou simulado com questões e pesos.'}
      </Heading>
      <form
        className="planner-layout"
        onSubmit={(e) => {
          e.preventDefault();
          save(true);
        }}
      >
        <div className="plan-main">
          <Box title="Identificação e orientações" label="FICHA 01">
            <div className="campus-form form-grid">
              <Field label="Turma de destino">
                <select value={cid} onChange={(e) => setCid(e.target.value)}>
                  {s.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {classCaption(c)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Formato">
                <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
                  {Object.entries(kinds).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Título da publicação" wide>
                <input
                  required
                  minLength={3}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: O canteiro da nossa turma"
                />
              </Field>
              <Field
                label={kind === 'aula' ? 'Objetivo e roteiro da aula' : 'Orientações para a turma'}
                wide
              >
                <textarea
                  required
                  minLength={3}
                  maxLength={5000}
                  rows={3}
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  placeholder="O que investigar? Como registrar a resposta?"
                />
              </Field>
              <Field label="Abertura">
                <input
                  type="date"
                  required
                  value={opens}
                  onChange={(e) => setOpens(e.target.value)}
                />
              </Field>
              <Field label="Último dia">
                <input
                  type="date"
                  required
                  min={opens}
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </Field>
              {kind === 'tarefa' && (
                <Field label="Finalidade da tarefa">
                  <select value={place} onChange={(e) => setPlace(e.target.value)}>
                    <option value="casa">Lista de casa</option>
                    <option value="sala">Lista de sala</option>
                    <option value="projeto">Projeto · fora do estudo semanal</option>
                  </select>
                </Field>
              )}
              {(kind === 'simulado' || (kind === 'tarefa' && place !== 'projeto')) && (
                <Field label="Capítulo para o estudo personalizado">
                  <select value={chapter} onChange={(e) => setChapter(e.target.value)}>
                    <option value="">Identificar por questão ou material</option>
                    {Object.entries(materials)
                      .filter(([k]) => !['horta', 'rotacao'].includes(k))
                      .map(([k, m]) => (
                        <option key={k} value={k}>
                          {m.title.replace('Caderno · ', '')}
                        </option>
                      ))}
                  </select>
                </Field>
              )}
              <Field label="Material de apoio" wide>
                <select value={resource} onChange={(e) => setResource(e.target.value)}>
                  <option value="">Sem material vinculado</option>
                  {Object.entries(materials).map(([k, r]) => (
                    <option value={k} key={k}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Box>
          <SequenceEditor steps={sequence} change={setSequence} busy={busy} />
          {kind !== 'aula' && (
            <Box title="Compor o instrumento" label="FICHA 02 · BANCO DE QUESTÕES">
              <div className="bank-filter">
                <Field label="Buscar questão para incluir">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Enunciado, disciplina ou habilidade"
                  />
                </Field>
                <label className="plain-check">
                  <input
                    type="checkbox"
                    checked={across}
                    onChange={(e) => setAcross(e.target.checked)}
                  />
                  Incluir outras etapas
                </label>
              </div>
              <div className="picker-rows">
                {bank.map((q) => {
                  const item = items.find((x) => x.id === q.id);
                  return (
                    <div className={'pick-row ' + (item ? 'picked' : '')} key={q.id}>
                      <label className="pick-check">
                        <input
                          type="checkbox"
                          checked={!!item}
                          onChange={() =>
                            setItems((prev) =>
                              item
                                ? prev.filter((x) => x.id !== q.id)
                                : [...prev, { id: q.id, points: 1 }],
                            )
                          }
                        />
                        <span>
                          <small>
                            {q.subject} · {q.kind === 'aberta' ? 'Resposta aberta' : 'Objetiva'}
                          </small>
                          <strong>{q.prompt}</strong>
                          <small>
                            {q.skill}
                            {q.reference ? ' · ' + q.reference : ''}
                          </small>
                        </span>
                      </label>
                      {item && (
                        <label className="weight-field">
                          Pontos
                          <input
                            type="number"
                            min={1}
                            max={20}
                            required
                            value={item.points || ''}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === q.id ? { ...x, points: Number(e.target.value) } : x,
                                ),
                              )
                            }
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
              {!bank.length && <Blank title="Nenhuma questão nesta busca." />}
            </Box>
          )}
        </div>
        <aside className="plan-docket">
          <span className="paper-label">
            <Icon name="practice" size={15} /> PROTOCOLO DE PUBLICAÇÃO
          </span>
          <h2>{kinds[kind]}</h2>
          <p>
            {kind === 'aula'
              ? 'O plano aparece na agenda sem gerar nota ou entrega.'
              : 'A turma recebe o enunciado na abertura. A correção só chega ao estudante quando o docente libera a devolutiva.'}
          </p>
          {kind !== 'aula' && (
            <dl>
              <div>
                <dt>Questões</dt>
                <dd>{items.length}</dd>
              </div>
              <div>
                <dt>Pontos possíveis</dt>
                <dd>{items.reduce((n, q) => n + q.points, 0)}</dd>
              </div>
            </dl>
          )}
          {localError && (
            <p className="inline-alert" role="alert">
              {localError}
            </p>
          )}
          <button disabled={busy} className="btn btn-green" type="submit">
            Publicar para a turma <Icon name="arrow" size={15} />
          </button>
          <button
            className="btn btn-outline"
            disabled={busy}
            type="button"
            onClick={() => save(false)}
          >
            Salvar rascunho
          </button>
          <small>
            Após publicar, as questões e os pesos não mudam para quem já recebeu a atividade.
          </small>
        </aside>
      </form>
      {drafts.length > 0 && (
        <div className="campus-section-gap">
          <Box title="Outros rascunhos" label="GAVETA DOCENTE">
            {drafts.map((w) => (
              <WorkRow key={w.id} s={s} w={w} to={'planejar/' + w.id} />
            ))}
          </Box>
        </div>
      )}
    </>
  );
}
export function Bank({
  s,
  author,
  selected,
  act,
  busy,
}: {
  s: Campus;
  author: boolean;
  selected?: string;
  act: Act;
  busy: boolean;
}) {
  const [q, setQ] = useState(''),
    [stage, setStage] = useState(''),
    [type, setType] = useState('');
  if (author) return <QuestionForm act={act} busy={busy} />;
  const rows = s.bank.filter(
    (i) => (!stage || i.stage === stage) && (!type || i.kind === type) && match(i, q),
  );
  return (
    <>
      <Heading
        kicker="ACERVO DOCENTE · AUTORIA"
        title="Banco de questões"
        action={
          <a className="btn btn-green" href={schoolHref('banco/criar')}>
            <Icon name="plus" size={16} /> Criar questão
          </a>
        }
      >
        Abra uma questão para consultar o critério de correção ou adaptar o enunciado e a explicação
        ao nível de apoio desejado.
      </Heading>
      <div className="campus-filters">
        <Field label="Buscar no banco">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tema, referência curricular ou enunciado"
          />
        </Field>
        <Field label="Etapa da questão">
          <select value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">Todas as etapas</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tipo de questão">
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Todos os tipos</option>
            <option value="objetiva">Objetiva</option>
            <option value="aberta">Resposta aberta</option>
          </select>
        </Field>
      </div>
      <Box
        title={`${rows.length} ${rows.length === 1 ? 'questão' : 'questões'}`}
        label="CATÁLOGO ESCOLAR"
      >
        {rows.map((i) => (
          <details className="bank-detail" key={i.id} open={selected === i.id || undefined}>
            <summary>
              <span>
                <small>
                  {i.subject} · {getStage(i.stage).name} · {i.source}
                </small>
                <strong>{i.prompt}</strong>
              </span>
              <Badge tone={i.kind === 'aberta' ? 'gold' : 'blue'}>
                {i.kind === 'aberta' ? 'Aberta' : 'Objetiva'}
              </Badge>
            </summary>
            <div>
              <p>
                <b>Habilidade:</b> {i.skill}
                {i.reference ? ' · Referência sugerida: ' + i.reference : ''}
              </p>
              {i.kind === 'objetiva' && (
                <ol type="A">
                  {i.choices.map((c, j) => (
                    <li key={j}>
                      {c}
                      {j === i.correct ? ' — correta' : ''}
                    </li>
                  ))}
                </ol>
              )}
              <p>
                <b>Critério:</b> {i.guide}
              </p>
              {i.explanation && (
                <p>
                  <b>Explicação ao estudante:</b> {i.explanation}
                </p>
              )}
              <a className="text-link adapt-bank-link" href={schoolHref('adaptar/' + i.id)}>
                <Icon name="spark" size={15} /> Adaptar questão e explicação
              </a>
            </div>
          </details>
        ))}
        {!rows.length && <Blank title="Nenhuma questão nesta seleção." />}
      </Box>
    </>
  );
}
function QuestionForm({ act, busy }: { act: Act; busy: boolean }) {
  const [kind, setKind] = useState('objetiva'),
    [stage, setStage] = useState<StageId>('iniciais'),
    [choices, setChoices] = useState(['', '', '']),
    [correct, setCorrect] = useState(0);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    void act('/questao', { ...f, kind, stage, choices, correct }, () => {
      location.hash = schoolHref('banco');
    });
  };
  return (
    <>
      <Back to="banco">Voltar ao banco</Back>
      <Heading kicker="FICHA DE AUTORIA" title="Criar questão">
        O item ficará no banco desta escola para reutilização em diferentes turmas.
      </Heading>
      <form className="campus-form standalone-form form-grid" onSubmit={submit}>
        <Field label="Etapa">
          <select value={stage} onChange={(e) => setStage(e.target.value as StageId)}>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tipo de resposta">
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="objetiva">Objetiva</option>
            <option value="aberta">Aberta · correção docente</option>
          </select>
        </Field>
        <Field label="Disciplina">
          <input name="subject" minLength={2} maxLength={60} required />
        </Field>
        <Field label="Habilidade observada">
          <input name="skill" required minLength={2} maxLength={90} />
        </Field>
        <Field label="Referência curricular (opcional)" wide>
          <input
            name="reference"
            maxLength={80}
            placeholder="Código BNCC ou referência do currículo da escola"
          />
        </Field>
        <Field label="Enunciado" wide>
          <textarea required name="prompt" minLength={6} maxLength={2000} rows={3} />
        </Field>
        {kind === 'objetiva' && (
          <>
            <div className="span-all author-choices">
              {choices.map((c, i) => (
                <Field key={i} label={`Alternativa ${String.fromCharCode(65 + i)}`}>
                  <input
                    required
                    maxLength={350}
                    value={c}
                    onChange={(e) =>
                      setChoices((v) => v.map((x, j) => (j === i ? e.target.value : x)))
                    }
                  />
                </Field>
              ))}
            </div>
            <Field label="Alternativa correta">
              <select value={correct} onChange={(e) => setCorrect(Number(e.target.value))}>
                {choices.map((_, i) => (
                  <option value={i} key={i}>
                    {String.fromCharCode(65 + i)}
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}
        <Field label="Critério de correção ou explicação" wide>
          <textarea name="guide" minLength={4} maxLength={2000} rows={3} required />
        </Field>
        <button className="btn btn-green" disabled={busy}>
          Guardar questão <Icon name="check" size={16} />
        </button>
      </form>
    </>
  );
}
