import { Icon, type IconName } from '../components/Marks';
import { ChatIcon, type ChatGlyph } from './interface/ChatIcon';
export type Mode = 'conversa' | 'criar' | 'plano';
const modes: { id: Mode; icon: ChatGlyph; label: string }[] = [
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
            <ChatIcon name={m.icon} />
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
        <h1>{linked ? 'O que vamos estudar?' : 'Como posso ajudar?'}</h1>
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
export const chatStarters: [ChatGlyph, string, string][] = [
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
