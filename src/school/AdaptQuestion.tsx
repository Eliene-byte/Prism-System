import { AIChooser, useAIChoice } from '../assistant/AIChooser';
import { aiModes, type AIMode } from '../assistant/aiMode';
import { useRef, useState } from 'react';
import { Back, Box, Heading, Field } from './Shared';
import { getStage } from '../content';
import { Icon } from '../components/Marks';
import {
  api,
  classCaption,
  fmt,
  roster,
  schoolHref,
  type Act,
  type BankItem,
  type Campus,
} from './model';
import { useSchoolFeed } from './useSchoolFeed';
import { useGeneration } from '../assistant/useGeneration';
import { complete, type AIMessage } from '../assistant/provider';
import { levels, type Level } from '../assistant/study';
import {
  adaptationMessages,
  reviewVariant,
  type AdaptContext,
  type Variant,
} from '../assistant/adapt';
import { SendReview } from '../assistant/SendReview';
import './adaptation.css';

type Approval = {
  aiMode: AIMode;
  context: AdaptContext;
  path: string;
  level: Level;
  messages: AIMessage[];
};
export function AdaptQuestion({
  s,
  q,
  act,
  busy,
}: {
  s: Campus;
  q: BankItem;
  act: Act;
  busy: boolean;
}) {
  const { mode: aiMode } = useAIChoice();
  const [cid, setCid] = useState(''),
    [uid, setUid] = useState(''),
    [choice, setChoice] = useState<Level | null>(null),
    [seed, setSeed] = useState(q.explanation || ''),
    [sheet, setSheet] = useState<Approval | null>(null),
    [draft, setDraft] = useState<Variant | null>(null),
    [reviewed, check] = useState(false);
  const params = new URLSearchParams({
      questao: q.id,
      ...(cid ? { turma: cid } : {}),
      ...(uid ? { aluno: uid } : {}),
    }),
    path = '/adaptacao?' + params;
  const feed = useSchoolFeed<AdaptContext>(path, s.me.id, 60000),
    context = feed.error ? undefined : feed.data,
    level = choice || context?.suggested || 'consolidar';
  const generate = useGeneration(),
    lock = busy || !!generate.busy,
    reviewTitle = useRef<HTMLHeadingElement>(null);
  function show(v: Variant) {
    setDraft(v);
    check(false);
    requestAnimationFrame(() => reviewTitle.current?.focus());
  }
  function edit(v: Partial<Variant>) {
    setDraft((d) => (d ? { ...d, ...v } : d));
    check(false);
  }
  function send() {
    const a = sheet;
    if (!a) return;
    setSheet(null);
    void generate.run(async (signal, progress) => {
      const verify = async () => {
        const fresh = await api<AdaptContext>(a.path, undefined, signal, s.me.id);
        if (JSON.stringify(fresh) !== JSON.stringify(a.context))
          throw new Error('Os indícios ou o material mudaram. Confira novamente antes de enviar.');
      };
      try {
        const { content } = await complete(a.messages, signal, {
          aiMode: a.aiMode,
          json: true,
          verify,
          onDispatch: () => progress('Aguardando a sugestão da AI Horde…'),
        });
        await verify();
        return reviewVariant(content, q, a.level, a.aiMode, seed);
      } catch (e) {
        if (!signal.aborted) void feed.refresh();
        throw e;
      }
    }, show);
  }
  // Do not render a cached bank item or roster on entry before this viewer has been verified.
  if (!cid && !context && !draft)
    return (
      <div className="adapt-page">
        <Back to="banco">Voltar ao banco</Back>
        {feed.error ? (
          <p role="alert">
            {feed.error}{' '}
            <button className="text-link" onClick={() => void feed.refresh()}>
              Conferir acesso novamente
            </button>
          </p>
        ) : (
          <p role="status">Conferindo o acesso ao material…</p>
        )}
      </div>
    );
  return (
    <div className="adapt-page">
      <Back to="banco">Voltar ao banco</Back>
      <Heading kicker="OFICINA DOCENTE · ADAPTAÇÃO ASSISTIDA" title="Adaptar questão e explicação">
        Escolha o nível de apoio e revise as duas partes. Você guarda uma nova versão no banco; a
        questão de origem e as atividades publicadas não mudam.
      </Heading>
      <div className="adapt-layout">
        <Box title="Questão de origem" label="01 / MATERIAL SELECIONADO">
          <div className="adapt-copy">
            <small>
              {getStage(q.stage).name} · {q.subject} · {q.skill}
            </small>
            <p className="adapt-original">{q.prompt}</p>
            {q.choices.length > 0 && (
              <ol type="A">
                {q.choices.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ol>
            )}
            <details>
              <summary>Conferir correção de origem</summary>
              {q.kind === 'objetiva' && (
                <p>
                  <b>Correta:</b> {q.choices[q.correct!]}
                </p>
              )}
              <p>
                <b>Critério docente:</b> {q.guide}
              </p>
              {q.explanation && (
                <p>
                  <b>Explicação ao estudante:</b> {q.explanation}
                </p>
              )}
            </details>
          </div>
        </Box>
        <Box title="Para quem estou adaptando?" label="02 / ESCOLHA DO APOIO">
          <div className="campus-form">
            <Field label="Referência para o nível">
              <select
                value={cid}
                disabled={lock}
                onChange={(e) => {
                  setCid(e.target.value);
                  setUid('');
                  setChoice(null);
                }}
              >
                <option value="">Minha observação, sem usar notas</option>
                {s.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {classCaption(c)}
                  </option>
                ))}
              </select>
            </Field>
            {cid && (
              <Field label="Considerar devolutivas de">
                <select
                  value={uid}
                  disabled={lock}
                  onChange={(e) => {
                    setUid(e.target.value);
                    setChoice(null);
                  }}
                >
                  <option value="">Turma inteira</option>
                  {roster(s, cid).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {cid && context?.score && (
              <p className="adapt-evidence">
                {context.score.max ? (
                  <>
                    <b>
                      {fmt(context.score.got)} de {fmt(context.score.max)} pontos
                    </b>{' '}
                    em {context.score.items}{' '}
                    {context.score.items === 1 ? 'questão já devolvida' : 'questões já devolvidas'}{' '}
                    nesta habilidade. Apoio sugerido: {levels[context.suggested!].label}.
                  </>
                ) : (
                  'Não há pontos devolvidos nesta habilidade para esta seleção. Escolha com base na sua observação; ausência não é dificuldade.'
                )}
              </p>
            )}
            {feed.error ? (
              <p role="alert">
                {feed.error}{' '}
                <button className="text-link" onClick={() => void feed.refresh()}>
                  Conferir acesso novamente
                </button>
              </p>
            ) : (
              !context && <p role="status">Consultando o material…</p>
            )}
            <Field label="Nível da adaptação">
              <select
                value={level}
                disabled={lock}
                onChange={(e) => setChoice(e.target.value as Level)}
              >
                {(Object.keys(levels) as Level[]).map((k) => (
                  <option value={k} key={k}>
                    {levels[k].label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Explicação de partida (opcional)">
              <textarea
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                maxLength={1800}
                rows={2}
                disabled={lock}
                placeholder="Uma explicação didática que a IA deve adaptar, sem dados de estudantes."
              />
            </Field>
            <p className="adapt-hint">
              A IA recebe o nível escolhido, não quem o motivou. Nomes, notas, gabarito e critério
              docente não são anexados.
            </p>
            <AIChooser disabled={lock || !!sheet} />
            <div className="adapt-actions">
              <button
                className="ai-primary"
                disabled={lock || !context}
                onClick={() =>
                  context &&
                  setSheet({
                    aiMode,
                    context,
                    path,
                    level,
                    messages: adaptationMessages(context.material, level, seed),
                  })
                }
              >
                <Icon name="spark" size={16} /> Preparar sugestão com IA
              </button>
              {!draft && (
                <button
                  className="ai-secondary"
                  disabled={lock}
                  onClick={() =>
                    show({
                      prompt: q.prompt,
                      explanation: seed,
                      choices: [...q.choices],
                      correct: q.correct ?? null,
                      guide: q.guide || '',
                      level,
                      aiMode: null,
                    })
                  }
                >
                  Editar sem IA
                </button>
              )}
            </div>
          </div>
        </Box>
      </div>
      {(generate.error || generate.busy) && (
        <div className="adapt-feedback">
          <p role="status">{generate.error || generate.busy}</p>
          {generate.busy && (
            <button className="ai-secondary" onClick={generate.cancel}>
              Cancelar espera
            </button>
          )}
        </div>
      )}
      {draft && (
        <section className="adapt-review">
          <div>
            <p className="ai-label">03 / REVISÃO DOCENTE</p>
            <h2 ref={reviewTitle} tabIndex={-1}>
              Revisar a nova versão
            </h2>
            <p>
              {draft.aiMode
                ? `Rascunho com IA · ${aiModes[draft.aiMode].label}`
                : 'Rascunho manual · sem IA'}{' '}
              · {levels[draft.level].label}. Confira o raciocínio, a linguagem e a resposta antes de
              guardar.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (reviewed && !lock)
                void act(
                  '/questao/adaptar',
                  {
                    sourceId: q.id,
                    prompt: draft.prompt,
                    explanation: draft.explanation,
                    guide: draft.guide,
                    choices: draft.choices,
                    correct: draft.correct,
                    level: draft.level,
                    reviewed: true,
                  },
                  (r) => {
                    location.hash = schoolHref('banco/' + r.id);
                  },
                );
            }}
          >
            <fieldset className="campus-form form-grid" disabled={lock}>
              <legend className="sr-only">Revisão da nova questão</legend>
              <Field label="Enunciado adaptado" wide>
                <textarea
                  required
                  rows={3}
                  minLength={6}
                  maxLength={2000}
                  value={draft.prompt}
                  onChange={(e) => edit({ prompt: e.target.value })}
                />
              </Field>
              {q.kind === 'objetiva' && (
                <>
                  <div className="author-choices span-all">
                    {draft.choices.map((c, i) => (
                      <Field key={i} label={'Alternativa ' + String.fromCharCode(65 + i)}>
                        <input
                          required
                          maxLength={350}
                          value={c}
                          onChange={(e) =>
                            edit({
                              choices: draft.choices.map((x, j) => (i === j ? e.target.value : x)),
                            })
                          }
                        />
                      </Field>
                    ))}
                  </div>
                  <Field label="Alternativa correta da versão">
                    <select
                      value={draft.correct ?? ''}
                      onChange={(e) => edit({ correct: Number(e.target.value) })}
                    >
                      {draft.choices.map((_, i) => (
                        <option key={i} value={i}>
                          {String.fromCharCode(65 + i)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </>
              )}
              <Field label="Explicação adaptada para o estudante" wide>
                <textarea
                  required
                  minLength={6}
                  maxLength={1800}
                  rows={3}
                  value={draft.explanation}
                  onChange={(e) => edit({ explanation: e.target.value })}
                />
              </Field>
              <Field label="Critério de correção (somente docente)" wide>
                <textarea
                  required
                  minLength={4}
                  maxLength={2000}
                  rows={2}
                  value={draft.guide}
                  onChange={(e) => edit({ guide: e.target.value })}
                />
              </Field>
              <p className="span-all">
                A explicação fica disponível na atividade somente depois da devolutiva individual.
                Guardar a versão não publica uma atividade.
              </p>
              <label className="ai-check span-all">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => check(e.target.checked)}
                />{' '}
                Revisei o enunciado, a resposta e a explicação.
              </label>
              <button
                className="ai-primary"
                disabled={lock || !reviewed || draft.prompt.trim() === q.prompt}
              >
                Guardar como nova questão <Icon name="check" size={16} />
              </button>
            </fieldset>
          </form>
        </section>
      )}
      {sheet && (
        <SendReview
          aiMode={sheet.aiMode}
          title="Enviar este material para adaptação?"
          messages={sheet.messages}
          onDismiss={() => setSheet(null)}
          onSend={send}
        >
          <p>
            <b>
              {q.skill} · {levels[sheet.level].label}.
            </b>{' '}
            Vai apenas o material de origem mostrado abaixo, sua explicação de partida (se
            preenchida) e o apoio escolhido. Use a edição sem IA para questões reservadas.
          </p>
          {draft && <p>Uma sugestão completa substituirá o rascunho desta tela, não o banco.</p>}
        </SendReview>
      )}
    </div>
  );
}
