import { Icon, type IconName } from '../components/Marks';
export type Mode = 'conversa' | 'criar' | 'plano';
const modes: { id: Mode; icon: IconName; label: string }[] = [
  { id: 'conversa', icon: 'talk', label: 'Conversar' },
  { id: 'criar', icon: 'spark', label: 'Criar por mim' },
  { id: 'plano', icon: 'calendar', label: 'Ajustar plano' },
];
export function ModeSwitch({
  mode,
  change,
  busy,
  teacher,
}: {
  mode: Mode;
  change: (v: Mode) => void;
  busy: boolean;
  teacher: boolean;
}) {
  return (
    <div className="chat-spaces" role="group" aria-label="Modo do assistente">
      {modes
        .filter(
          (m) => (teacher || m.id !== 'criar') && (mode !== 'conversa' || m.id !== 'conversa'),
        )
        .map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            disabled={busy}
            onClick={() => change(m.id)}
          >
            <Icon name={m.icon} size={16} />
            {m.label}
          </button>
        ))}
    </div>
  );
}
export function StudioHero({
  mode,
  linked,
  example,
}: {
  mode: Mode;
  linked?: boolean;
  example?: () => void;
}) {
  if (mode === 'conversa')
    return (
      <header className="conversation-intro">
        <svg className="conversation-prism" viewBox="0 0 120 74" fill="none" aria-hidden="true">
          <path d="M7 48 50 35" stroke="#9cafa6" strokeWidth="2" strokeLinecap="round" />
          <path d="M1 51 24 44" stroke="#d6e0d9" strokeLinecap="round" />
          <path
            d="m54 6 28 48-33 11-24-10z"
            fill="#e3f0e8"
            stroke="#375c4d"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="m54 6-5 59 33-11z"
            fill="#8eafa0"
            fillOpacity=".78"
            stroke="#375c4d"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="m39 32 33 5m-35 0 36 2m-39 3 41-1" stroke="white" strokeWidth="1.2" />
          <g strokeWidth="2" strokeLinecap="round">
            <path d="m72 36 40-11" stroke="#ad8b62" />
            <path d="m74 39 42-2" stroke="#79a78c" />
            <path d="m75 42 39 7" stroke="#879eb3" />
            <path d="m77 45 29 12" stroke="#ae9cbf" />
          </g>
        </svg>
        <span className="gen-eyebrow gen-hero-label">Chat Prisma</span>
        <h1>O que vamos explorar hoje?</h1>
        <p>
          {linked
            ? 'Seu capítulo está vinculado. Por onde você quer começar?'
            : 'Traga sua pergunta. A resposta pode incluir um dos 70 miniapps: simule um desconto, misture cores ou pratique com cartões aqui mesmo.'}
        </p>
      </header>
    );
  const isPlan = mode === 'plano';
  return (
    <div className={'studio-hero hero-' + mode}>
      <div className="studio-hero-copy">
        <p className="studio-overline">
          <i aria-hidden="true" />
          {isPlan ? 'PLANEJAMENTO PESSOAL' : 'OFICINA DE ARTEFATOS'}
        </p>
        <h1>
          {isPlan ? (
            <>
              Sua semana, <em>do seu jeito.</em>
            </>
          ) : (
            <>
              O que vamos <em>criar hoje?</em>
            </>
          )}
        </h1>
        <p>
          {isPlan
            ? 'Peça um ajuste de ritmo ou uma atividade nova. A IA prepara; você decide o que entra na semana.'
            : 'Conte a ideia. A IA escolhe o formato e entrega a peça pronta para abrir, usar e baixar.'}
        </p>
        {example && (
          <button onClick={example} className="hero-example">
            <Icon name="book" size={15} /> Abrir um exemplo <Icon name="diagonal" size={13} />
          </button>
        )}
      </div>
      <div className="studio-plate" aria-hidden="true">
        <img src="/images/atelie-prisma.webp" alt="" width="770" height="517" />
        <span>
          FIG. 01 <i /> ESTUDO DE FORMA
        </span>
      </div>
    </div>
  );
}
export const chatStarters: [IconName, string, string][] = [
  ['lamp', 'Entender uma ideia', 'Como uma música pode contar uma história sem usar palavras?'],
  [
    'pencil',
    'Praticar com uma pista',
    'Faça uma pergunta de lógica e me dê uma pista sem revelar a resposta.',
  ],
  [
    'compass',
    'Revisar meu percurso',
    'Considerando os indícios que eu autorizar, o que vale revisar e como posso conferir se aprendi?',
  ],
  ['search', 'Pesquisar com fontes', 'Pesquise o que é a Caatinga e cite a fonte.'],
];
export const artStarters: [IconName, string, string][] = [
  [
    'monitor',
    'Um cartaz cultural',
    'Crie um cartaz poético para uma feira de troca de livros na praça.',
  ],
  [
    'layers',
    'Uma apresentação',
    'Crie uma apresentação curta sobre como nasce uma batida de samba.',
  ],
  [
    'feather',
    'Um minizine',
    'Crie um minizine de ficção sobre uma cidade em que as sombras mudam de cor.',
  ],
];
