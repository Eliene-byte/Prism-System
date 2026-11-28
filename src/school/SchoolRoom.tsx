import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '../components/Marks';
import {
  api,
  roles,
  schoolHref,
  staff,
  type Act,
  type Campus,
  type Result,
  type Role,
  type User,
} from './model';
import Gate from './Gate';
import { Agenda, Mural, Reports } from './Boards';
import { Bank, Planner } from './Planning';
import { LessonStudio, templateFor } from './LessonStudio';
import { AdaptQuestion } from './AdaptQuestion';
import { Assignment } from './Assignment';
import { Projection } from './Projection';
import { Office } from './Office';
import { Blank } from './Shared';
import type { AtlasState } from '../learning/useAtlas';
import { WeeklyStudy, SavedEdition, StudyArchive } from './WeeklyStudy';
import { FreePractice } from './FreePractice';
import { GuidedPractice } from './GuidedPractice';
import './weekly-study.css';
import { PersonalPlan } from './PersonalPlan';
import { Conversations, CommunityCare } from './Conversations';
import './school.css';
import './community.css';
import './study-entry.css';
import type { Route } from '../navigation';
type Snapshot = Campus | { me: null };
export default function SchoolRoom({
  detail,
  practice,
  identity,
  atlas,
  onIdentity,
}: {
  detail: string;
  practice?: Route['practice'];
  atlas: AtlasState;
  identity: User | null;
  onIdentity: (u: User | null) => void;
}) {
  const [data, setData] = useState<Snapshot>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const active = useRef(false),
    locked = useRef(false),
    version = useRef(0),
    alert = useRef<HTMLDivElement>(null);
  const refresh = useCallback(async () => {
    const epoch = ++version.current;
    const fresh = await api<Snapshot>('');
    if (active.current && epoch === version.current) {
      if (
        fresh.me?.id !== identity?.id ||
        fresh.me?.year !== identity?.year ||
        fresh.me?.noClass !== identity?.noClass
      )
        onIdentity(fresh.me);
      setData(fresh);
      setError('');
    }
    return fresh;
  }, [identity?.id, identity?.year, identity?.noClass, onIdentity]);
  useEffect(() => {
    active.current = true;
    const read = () => {
      if (!locked.current && !document.hidden)
        void refresh().catch(() => {
          if (active.current)
            setError(
              'A escola precisa de conexão para abrir turmas, entregas e notas. O estudo livre continua disponível no menu.',
            );
        });
    };
    read();
    const timer = window.setInterval(read, 30000);
    window.addEventListener('focus', read);
    return () => {
      active.current = false;
      version.current++;
      clearInterval(timer);
      window.removeEventListener('focus', read);
    };
  }, [refresh]);
  useEffect(() => {
    if (error) alert.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  useEffect(() => {
    setError('');
    setNotice('');
  }, [detail]);
  const act: Act = async (path, body, done) => {
    if (locked.current) return false;
    locked.current = true;
    version.current++;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<Result>(path, body, undefined, identity?.id);
      const state = await refresh();
      if (result.me && state.me?.id !== result.me.id)
        throw Error(
          'A sessão não foi mantida. Permita cookies da escola ou abra a prévia em uma nova aba.',
        );
      if (active.current) setNotice('Alteração registrada na escola.');
      done?.(result);
      return true;
    } catch (e) {
      if (active.current) {
        setError(e instanceof Error ? e.message : 'Não foi possível concluir.');
        if ((e as { status?: number }).status === 401 && identity) onIdentity(null);
      }
      return false;
    } finally {
      locked.current = false;
      if (active.current) setBusy(false);
    }
  };
  const [section = '', param = ''] = detail.split('/');
  const s = data?.me ? (data as Campus) : null;
  const team = s && staff(s.me);
  const tabs: [string, string, IconName][] = [
    ['', 'Mural', 'desk'],
    ...(s?.me.role === 'estudante'
      ? [['ritmo', 'Meu plano', 'compass'] as [string, string, IconName]]
      : []),
    ['agenda', 'Agenda', 'calendar'],
    ...(s && ['docente', 'estudante'].includes(s.me.role)
      ? [['conversas', 'Conversas', 'talk'] as [string, string, IconName]]
      : []),
    ...(team
      ? ([
          ['planejar', 'Planejar', 'pencil'],
          ['banco', 'Questões', 'books'],
        ] as [string, string, IconName][])
      : []),
    ['relatorios', 'Relatórios', 'chart'],
    ...(s?.me.role === 'coordenacao'
      ? ([
          ['secretaria', 'Secretaria', 'cap'],
          ['convivencia', 'Convivência', 'shield'],
        ] as [string, string, IconName][])
      : []),
  ];
  const question = s?.bank.find((q) => q.id === param);
  const work = s?.works.find((w) => w.id === param);
  const seed =
    team && section === 'modelo'
      ? templateFor(param)
      : team && section === 'reutilizar' && work
        ? { ...work, title: `Cópia: ${work.title}`.slice(0, 120) }
        : undefined;
  if (s && team && work && section === 'projetar')
    return (
      <div className="campus-page">
        <Projection key={work.id} s={s} w={work} />
      </div>
    );
  return (
    <div className="campus-page">
      {s && (
        <>
          <div className="campus-session">
            <div>
              <span className="session-icon">
                <Icon name="school" size={20} />
              </span>
              <span>
                <strong>{s.school.name}</strong>
                <small>
                  {roles[s.me.role]} · {s.me.name} · {s.school.code}
                </small>
              </span>
            </div>
            <div>
              {s.school.demo && (
                <label className="demo-selector">
                  <span>Escola fictícia</span>
                  <select
                    aria-label="Personagem da demonstração"
                    value={s.me.role === 'estudante' && s.me.name === 'Caio' ? 'colega' : s.me.role}
                    disabled={busy}
                    onChange={(e) =>
                      void act('/papel', { role: e.target.value }, () => {
                        location.hash = schoolHref();
                      })
                    }
                  >
                    {(Object.keys(roles) as Role[]).map((r) => (
                      <option value={r} key={r}>
                        {r === 'estudante' ? 'Estudante · Lia' : roles[r]}
                      </option>
                    ))}
                    <option value="colega">Colega · Caio</option>
                  </select>
                </label>
              )}
              <button
                className="session-out"
                disabled={busy}
                onClick={() =>
                  void act('/sair', {}, () => {
                    location.hash = schoolHref();
                  })
                }
              >
                Sair
              </button>
            </div>
          </div>
          <nav className="campus-tabs" aria-label="Salas da escola">
            {tabs.map(([id, title, icon]) => (
              <a
                href={schoolHref(id)}
                key={id}
                aria-current={
                  section === id ||
                  (id === 'banco' && section === 'adaptar') ||
                  (id === 'planejar' && ['modelo', 'modelos', 'reutilizar'].includes(section)) ||
                  (id === 'ritmo' &&
                    ['estudo', 'edicao', 'treino', 'praticar', 'arquivo'].includes(section))
                    ? 'page'
                    : undefined
                }
              >
                <Icon name={icon} size={15} />
                {title}
                {id === 'conversas' && section !== 'conversas' && !!s.unread && (
                  <small className="tab-unread" aria-label={`${s.unread} não lidas`}>
                    {s.unread}
                  </small>
                )}
              </a>
            ))}
          </nav>
        </>
      )}
      {error && (
        <div className="campus-alert" role="alert" ref={alert}>
          <span>{error}</span>
          <button
            onClick={() =>
              void refresh().catch(() =>
                setError(
                  'Não foi possível consultar a escola. Confira a conexão e tente novamente.',
                ),
              )
            }
          >
            Tentar atualizar
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="campus-notice">
          <Icon name="check" size={14} />
          {notice}
        </p>
      )}
      {(!identity || identity.noClass) && (
        <aside className="free-access-note">
          <Icon name="book" size={19} />
          <span>
            <b>Quer usar só o material?</b> Livros e práticas não exigem turma nem convite.
          </span>
          <a className="btn btn-outline" href="#/estudo-livre">
            Estudar sem turma <Icon name="arrow" size={15} />
          </a>
        </aside>
      )}
      {!data ? (
        !error && (
          <p role="status" className="school-loading">
            Abrindo a secretaria…
          </p>
        )
      ) : !s ? (
        <Gate key={section} part={section} next={param} act={act} busy={busy} />
      ) : section === 'ritmo' && s.me.role === 'estudante' && s.rhythm ? (
        <PersonalPlan key={s.me.id} s={s} atlas={atlas} act={act} busy={busy} />
      ) : section === 'estudo' && s.me.role === 'estudante' ? (
        <WeeklyStudy key={s.me.id + detail} s={s} exam={param} />
      ) : section === 'arquivo' && s.me.role === 'estudante' ? (
        <StudyArchive key={s.me.id} s={s} />
      ) : section === 'praticar' && s.me.role === 'estudante' ? (
        <FreePractice
          key={[s.me.id, detail, practice?.focus, practice?.mode].join(':')}
          s={s}
          chapter={param}
          hint={practice}
        />
      ) : section === 'edicao' && s.me.role === 'estudante' ? (
        <SavedEdition key={s.me.id + detail} s={s} id={param} />
      ) : section === 'treino' && s.me.role === 'estudante' ? (
        <GuidedPractice key={s.me.id + detail} s={s} id={param} />
      ) : section === 'conversas' && ['docente', 'estudante'].includes(s.me.role) ? (
        <Conversations key={param} s={s} param={param} />
      ) : section === 'convivencia' && s.me.role === 'coordenacao' ? (
        <CommunityCare s={s} />
      ) : section === 'agenda' ? (
        <Agenda key={param} s={s} date={param} />
      ) : section === 'relatorios' ? (
        <Reports s={s} />
      ) : section === 'atividade' ? (
        work ? (
          <Assignment key={work.id} s={s} w={work} act={act} busy={busy} />
        ) : (
          <Blank title="Esta publicação não está disponível para este acesso.">
            <a className="text-link" href={schoolHref('agenda')}>
              Ver minha agenda
            </a>
          </Blank>
        )
      ) : section === 'modelos' && team ? (
        <LessonStudio />
      ) : (section === 'modelo' || section === 'reutilizar') && team ? (
        seed ? (
          <Planner key={detail} s={s} act={act} busy={busy} seed={seed} />
        ) : (
          <Blank title="Base de planejamento indisponível para este acesso.">
            <a href={schoolHref('planejar')}>Abrir planejamento</a>
          </Blank>
        )
      ) : section === 'planejar' && team ? (
        !param || work?.phase === 'rascunho' ? (
          <Planner key={param || 'novo'} s={s} work={work} act={act} busy={busy} />
        ) : (
          <Blank title="Esse rascunho não está disponível para edição." />
        )
      ) : section === 'adaptar' && team ? (
        question ? (
          <AdaptQuestion key={s.me.id + question.id} s={s} q={question} act={act} busy={busy} />
        ) : (
          <Blank title="Questão indisponível nesta escola.">
            <a href={schoolHref('banco')}>Voltar ao banco</a>
          </Blank>
        )
      ) : section === 'banco' && team ? (
        <Bank s={s} selected={param} author={param === 'criar'} act={act} busy={busy} />
      ) : section === 'secretaria' && s.me.role === 'coordenacao' ? (
        <Office s={s} act={act} busy={busy} />
      ) : (
        <Mural s={s} />
      )}
      {s && (
        <div className="campus-sync">
          <Icon name="monitor" size={15} />
          <span>
            {section === 'conversas'
              ? 'As mensagens se atualizam enquanto você está na conversa.'
              : 'As atividades se atualizam enquanto você está nesta página.'}
          </span>
          <button
            disabled={busy}
            className="text-link"
            onClick={() => {
              window.dispatchEvent(new Event('prisma:sync-escola'));
              void refresh()
                .then(() => setNotice('Dados da escola atualizados.'))
                .catch(() =>
                  setError(
                    'Não foi possível atualizar os dados. Confira a conexão e tente novamente.',
                  ),
                );
            }}
          >
            Atualizar agora
          </button>
        </div>
      )}
    </div>
  );
}
