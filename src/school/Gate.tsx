import { useState } from 'react';
import { Geometry, Icon, type IconName } from '../components/Marks';
import { Back, Field, Heading } from './Shared';
import { schoolHref, type Act } from './model';
const desks: [IconName, string, string][] = [
  ['pencil', 'Docência', 'Planeje a aula, monte a prova e devolva comentários.'],
  ['books', 'Estudante', 'Monte seu plano e converse com docentes e colegas.'],
  ['chart', 'Coordenação', 'Conecte turmas, acompanhe habilidades e intervenha.'],
  ['person', 'Família', 'Consulte os prazos e as devolutivas do estudante vinculado.'],
];
export function Courtyard() {
  return (
    <figure className="courtyard">
      <img
        src="/images/patio-da-escola.webp"
        width="1050"
        height="586"
        alt="Gravura do pátio de uma escola com salas, horta e um cajueiro."
      />
      <figcaption>
        <i />
        FIG. 01 <b>·</b> Pátio de aprendizagem
      </figcaption>
    </figure>
  );
}
export default function Gate({
  part,
  next,
  act,
  busy,
}: {
  part: string;
  next: string;
  act: Act;
  busy: boolean;
}) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const change = (k: string, v: string) => setDraft((p) => ({ ...p, [k]: v }));
  const mode = ['entrar', 'cadastrar', 'aceitar'].includes(part) ? part : '';
  const input = (
    key: string,
    label: string,
    opts: {
      min?: number;
      max?: number;
      type?: string;
      auto?: string;
      placeholder?: string;
    } = {},
  ) => (
    <Field label={label}>
      <input
        type={opts.type || 'text'}
        required
        minLength={opts.min || 1}
        maxLength={opts.max || 90}
        autoComplete={opts.auto || 'off'}
        placeholder={opts.placeholder}
        value={draft[key] || ''}
        onChange={(e) => change(key, e.target.value)}
      />
    </Field>
  );
  if (mode)
    return (
      <>
        <Back>Voltar à entrada da escola</Back>
        <Heading
          kicker="SECRETARIA · ACESSO ESCOLAR"
          title={
            mode === 'entrar'
              ? 'Entrar na escola'
              : mode === 'cadastrar'
                ? 'Abrir uma escola'
                : 'Aceitar convite'
          }
        >
          {mode === 'entrar'
            ? 'Use o código da escola e o usuário criados no primeiro acesso.'
            : mode === 'cadastrar'
              ? 'Esta será a conta da coordenação. Depois, crie uma turma e convide as pessoas.'
              : 'O convite da coordenação já define sua função e seu vínculo.'}
        </Heading>
        <div className="campus-access-layout">
          <form
            className="campus-form access-form"
            onSubmit={(e) => {
              e.preventDefault();
              void act('/' + mode, draft, (r) => {
                const dest =
                  (['ritmo', 'estudo', 'praticar'].includes(next) && r.me?.role === 'estudante') ||
                  (next === 'conversas' && ['estudante', 'docente'].includes(r.me?.role || ''))
                    ? next
                    : '';
                location.hash = schoolHref(dest);
              });
            }}
          >
            {mode === 'cadastrar' && input('school', 'Nome da escola', { min: 3 })}
            {mode === 'entrar' &&
              input('code', 'Código da escola', {
                max: 20,
                placeholder: 'PR-…',
              })}
            {mode === 'aceitar' && input('invite', 'Código do convite', { max: 100 })}
            {mode !== 'entrar' &&
              input('name', 'Nome de exibição', {
                min: 2,
                max: 60,
                placeholder: 'Pode ser um apelido',
              })}
            {input('handle', 'Usuário', {
              min: 3,
              max: 40,
              auto: 'username',
              placeholder: 'Letras sem acento, números, ponto ou traço',
            })}
            {input('password', 'Senha', {
              min: mode === 'entrar' ? 1 : 10,
              max: 128,
              type: 'password',
              auto: mode === 'entrar' ? 'current-password' : 'new-password',
              placeholder: mode === 'entrar' ? 'Sua senha' : 'Pelo menos dez caracteres',
            })}
            <button disabled={busy} className="btn btn-green">
              {mode === 'entrar'
                ? 'Entrar na minha escola'
                : mode === 'cadastrar'
                  ? 'Criar escola e entrar'
                  : 'Ativar meu acesso'}
              <Icon name="arrow" size={16} />
            </button>
            <div className="gate-links">
              {mode !== 'entrar' && <a href={schoolHref('entrar')}>Já tenho acesso</a>}
              {mode !== 'aceitar' && <a href={schoolHref('aceitar')}>Tenho um convite</a>}
              {mode !== 'cadastrar' && <a href={schoolHref('cadastrar')}>Criar uma escola</a>}
            </div>
          </form>
          <aside className="access-note">
            <Icon name="cap" size={26} />
            <h2>Acesso por vínculo</h2>
            <p>
              Estudantes veem as próprias entregas. A família acompanha somente quem a escola
              vinculou. Professores trabalham nas suas turmas.
            </p>
            <p>
              Na prévia, use dados fictícios. Nenhum e-mail é enviado: a coordenação entrega os
              convites pelo canal da escola.
            </p>
          </aside>
        </div>
      </>
    );
  if (['estudo', 'edicao', 'treino', 'praticar', 'arquivo'].includes(part)) {
    const dest = part === 'praticar' ? part : 'estudo';
    return (
      <div className="study-gate">
        <Back>Voltar à entrada da escola</Back>
        <header className="diagnosis-heading">
          <h1 id="page-title">Estudo personalizado.</h1>
          <p>As devolutivas da turma ajudam você a escolher um capítulo para praticar.</p>
        </header>
        <section className="example-list" aria-labelledby="sample-title">
          <div>
            <p className="example-origin">Lista de sala da Lia</p>
            <h2 id="sample-title">Contornos no papel quadriculado</h2>
            <p>
              Na escola fictícia do Ipê, Lia comparou as medidas de dois jardins. Veja o que a
              professora devolveu e qual treino o Prisma sugere para ela.
            </p>
            <button
              className="study-primary"
              disabled={busy}
              onClick={() =>
                void act('/demo', { role: 'estudante' }, () => {
                  if (part !== dest) location.hash = schoolHref(dest);
                })
              }
            >
              Experimentar como estudante
            </button>
          </div>
          <figure className="example-diagram">
            <Geometry kind="medidas" />
            <figcaption>
              Do caderno <cite>Formas e medidas</cite>
            </figcaption>
          </figure>
        </section>
        <section className="school-signin">
          <div>
            <h2>Estudar com a minha turma</h2>
            <p>Entre com o código da escola e seu usuário para consultar suas próprias listas.</p>
          </div>
          <a className="study-secondary" href={schoolHref('entrar/' + dest)}>
            Entrar na minha escola
          </a>
        </section>
      </div>
    );
  }
  if (['ritmo', 'conversas'].includes(part))
    return (
      <>
        <Back>Voltar à entrada da escola</Back>
        <Heading
          kicker="ESCOLA CONECTADA · ACESSO DO ESTUDANTE"
          title={part === 'ritmo' ? 'Meu plano de estudos' : 'Conversas da escola'}
        >
          {part === 'ritmo'
            ? 'Um plano que combina suas escolhas com o trabalho da turma.'
            : 'Uma sala compartilhada e conversas diretas com professores e colegas da mesma turma.'}
        </Heading>
        <section className="rhythm-cover">
          <div>
            <span className="community-kicker">VISITA À ESCOLA DO IPÊ</span>
            <h2>
              Experimente com a Lia<span>.</span>
            </h2>
            <p>
              Visite uma turma fictícia. Para usar sua própria conta, entre com o código da escola.
            </p>
            <div className="gate-community-actions">
              <button
                className="btn btn-green"
                disabled={busy}
                onClick={() => void act('/demo', { role: 'estudante' })}
              >
                Experimentar como estudante <Icon name="arrow" size={15} />
              </button>
              <a className="text-link" href={schoolHref('entrar/' + part)}>
                Entrar na minha escola
              </a>
            </div>
          </div>
          <figure>
            <img src="/images/ritmo-de-estudos.webp" alt="" width="900" height="502" />
          </figure>
        </section>
      </>
    );
  return (
    <>
      <Heading kicker="SISTEMA PRISMA · COMUNIDADE ESCOLAR" title="Escola conectada">
        Turmas, planejamento e aprendizagem no mesmo lugar.
      </Heading>
      <section className="campus-gate-cover">
        <div>
          <span className="cover-catalog">
            <Icon name="cap" size={15} /> CADERNETA ESCOLAR <i /> Nº 01
          </span>
          <h2>
            Entre pelo pátio
            <br />
            da escola.
          </h2>
          <p>
            Visite uma turma de exemplo. Publique uma tarefa como docente, responda como estudante e
            abra a devolutiva da família.
          </p>
          <button disabled={busy} className="btn btn-green" onClick={() => void act('/demo', {})}>
            Explorar escola de exemplo <Icon name="arrow" size={16} />
          </button>
          <small>Dados fictícios · uma escola separada por visita inicial</small>
        </div>
        <Courtyard />
      </section>
      <section className="secretary-strip">
        <span className="school-seal">
          <Icon name="cap" size={23} />
        </span>
        <div>
          <h2>Secretaria de acesso</h2>
          <p>Entre na sua escola ou use um convite da coordenação.</p>
        </div>
        <a className="btn btn-outline" href={schoolHref('entrar')}>
          Entrar na minha escola
        </a>
        <a className="text-link" href={schoolHref('aceitar')}>
          Tenho um convite <Icon name="right" size={14} />
        </a>
      </section>
      <div className="folio-heading">
        <span className="paper-label">GUIA DE SALAS</span>
        <h2>Quatro olhares sobre a mesma aula</h2>
      </div>
      <div className="role-desks">
        {desks.map(([icon, title, body], i) => (
          <article key={title}>
            <div>
              <Icon name={icon} size={21} />
              <small>0{i + 1}</small>
            </div>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </div>
      <p className="campus-footnote">
        Vai iniciar um piloto?{' '}
        <a href={schoolHref('cadastrar')}>Criar escola com conta de coordenação</a>. Use apenas
        dados fictícios nesta prévia.
      </p>
    </>
  );
}
