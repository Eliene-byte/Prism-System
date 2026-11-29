import { AIChooser, useAIChoice } from './AIChooser';
import type { AIMode } from './aiMode';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from 'react';
import type { View } from './generative/schema';
import type { ToolName } from './generative/kinds';
import { InterfacePayloadError, InterfaceFormatError } from './generative/wireJson';
import type { ToolProgress } from './generative/stream';
import Dialog from '../components/Dialog';
import { Brand, Icon, PrismMark } from '../components/Marks';
import type { AtlasState } from '../learning/useAtlas';
import { preferredStage } from '../navigation';
import { api, roles, staff, type User } from '../school/model';
import { useSchoolFeed } from '../school/useSchoolFeed';
import { summarize, type SchoolEvidence } from '../trail/evidence';
import { useScopedRecord } from '../useScopedRecord';
import type { ReadingState } from '../useReading';
import { ChatContext, conversationOnly, type ChatSources } from './ChatContext';
import {
  chatMessages,
  maxQuestion,
  maxThreads,
  restoreThreads,
  type Thread,
  type Turn,
} from './chat';
import { appendTurn, compactOnQuota, studioFull, turnCount } from './memory/archive';
import { ChatCatalogue } from './modelRoute';
import { OutputBudgetError, ProviderUnavailable } from './provider';
import { answerInquiry, ReadingIssue } from './answerInquiry';
import { SourceNotes } from './SourceNotes';
import type { Readings } from './research';
import { topics, levels, restorePrefs, suggestion, suggestedLevel, topicReason } from './study';
import { StudyControls, StudyLinks } from './StudyControls';
import { finishPart, outputMode, type OutputChoice, type Leaf } from './output/folio';
import { readingCopy, type ReadingCopy } from './output/library';
import { asksForSalesPage, salesSampleUrl } from './output/content';
import { OutputSettings } from './output/OutputSettings';
import { Transcript } from './Transcript';
import {
  DeleteThreadPrompt,
  ThreadList,
  historyButtonId,
  type DeleteRequest,
  type HistorySurface,
} from './ThreadHistory';
import { ReplySample } from './ReplySample';
import { useGeneration } from './useGeneration';
import './chat.css';

import { example, formats, type Artifact, type FormatChoice } from './artifacts';
import { Piece } from './Piece';
import { ArtifactTile } from './ArtifactTile';
import { ModeSwitch, StudioHero, artStarters, chatStarters, type Mode } from './StudioChrome';
import { WeekStudio } from './WeekStudio';
import CreationReview from './CreationReview';
import {
  creationSheet,
  generatePiece,
  creationPath,
  type Recipe,
  type Creation,
  type Strategy,
} from './creation';
import './studio.css';
import './motion.css';
import './research.css';
import './conversation.css';
import './generative/interface.css';
import { ChatIcon } from './interface/ChatIcon';
import { ChatSearch } from './interface/ChatSearch';
import { ChatTools, type ToolPage } from './interface/ChatTools';
import ChatDialog from './interface/ChatDialog';
import { ChatRail } from './interface/ChatRail';
import { ChatVoice } from './interface/ChatVoice';
import { AudioInput } from './voice/AudioInput';
import { acceptFiles, maxFiles } from './attachments/document';
import { AttachmentRack } from './attachments/AttachmentRack';
import { useDraftFiles } from './attachments/useDraftFiles';
import { DraftDictation } from './interface/DraftDictation';
import { useNarrowChat } from './interface/useNarrowChat';
import './interface/shell.css';
import './interface/organization.css';
import './interface/composer-media.css';
import { pinnedFirst } from './memory/organization';
import { ThreadOrganizer } from './interface/ThreadOrganizer';
const FileWorkbench = lazy(() =>
  import('./attachments/FileWorkbench').catch(() => ({
    default: ({ close }: { close: () => void }) => (
      <ChatDialog title="Anexar arquivo" onDismiss={close}>
        <p>
          O leitor local não está disponível nesta edição. Reabra com conexão ou escreva a pergunta.
        </p>
      </ChatDialog>
    ),
  })),
);
const MiniappIdeas = lazy(() => import('./generative/apps/Ideas'));
function ReaderUnavailable({ copy, close }: { copy?: ReadingCopy; close: () => void }) {
  return (
    <Dialog title="Leitor de respostas" onDismiss={close}>
      <p role="status">Não foi possível carregar o leitor neste navegador.</p>
      {copy && <p className="reply-prose">{copy.pages[copy.index].reply}</p>}
      <button type="button" className="ai-secondary" onClick={close}>
        Voltar
      </button>
    </Dialog>
  );
}
const Reader = lazy<ComponentType<{ copy: ReadingCopy; close: () => void }>>(() =>
  import('./output/Reader').catch(() => ({ default: ReaderUnavailable })),
);
const ReaderSample = lazy(() =>
  import('./output/ReaderSample').catch(() => ({ default: ReaderUnavailable })),
);
const MemorySample = lazy(() => import('./memory/MemorySample'));
const evidencePath = '/trilha/indicios';
const removedNotice = 'Conversa excluída desta aba.';
const last = (t?: Thread) => t?.turns.at(-1);
const modeOf = (t?: Thread) => (last(t)?.kind === 'artefato' ? 'criar' : 'conversa');
// A retry option lives only with the current failed draft; it contains no model output.
type Retry = 'short' | ToolName;
type Attempt = Retry | 'content';
const attemptTool = (attempt?: Attempt) =>
  attempt === 'content' || attempt === 'short' ? undefined : attempt;
type PieceRef = { art: Artifact; id: string | null; aiMode?: AIMode };
type Props = {
  entry: string;
  drafts: Map<string, unknown>;
  user: User | null;
  reading: ReadingState;
  atlas: AtlasState;
};
export default function AssistantRoom(props: Props) {
  // Preserve old bookmarks, without mounting a demo or preparing a draft.
  useEffect(() => {
    if (props.entry === 'bancada') location.replace('#/assistente');
  }, [props.entry]);
  if (props.entry === 'bancada') return null;
  // The direct public example does not mount the real conversation store or
  // school feed (or leave an editable draft behind the example dialog).
  if (props.entry === 'saida')
    return (
      <main className="worktable">
        <h1 className="sr-only">Leitor de respostas do Chat Prisma</h1>
        <Suspense fallback={<p role="status">Abrindo o caderno de exemplo…</p>}>
          <ReaderSample close={() => location.replace('#/assistente')} />
        </Suspense>
      </main>
    );
  if (props.entry === 'memoria')
    return (
      <main className="worktable memory-desk">
        <h1 className="sr-only">Exemplo local de memória do Chat Prisma</h1>
        <Suspense fallback={<p role="status">Abrindo o caderno fictício…</p>}>
          <MemorySample close={() => location.replace('#/assistente')} />
        </Suspense>
      </main>
    );
  if (props.entry === 'criar' && props.user?.role !== 'docente')
    return (
      <main className="worktable creation-gate">
        <div>
          <Brand />
          <p className="studio-overline">OFICINA DOCENTE</p>
          <h1>Criar por mim é exclusivo de professores.</h1>
          <p>
            O material Prisma Online está aberto para você explorar as fotografias, usar a lupa e
            fazer a prática. A conversa com o assistente continua disponível.
          </p>
          <nav>
            <a className="ai-primary" href="#/prisma-online">
              Abrir o material Prisma Online <Icon name="arrow" size={15} />
            </a>
            <a className="ai-secondary" href="#/assistente">
              Conversar com o assistente
            </a>
            <a className="text-link" href="#/escola">
              {props.user ? 'Voltar à escola' : 'Acessar a escola como professor'}
            </a>
          </nav>
        </div>
      </main>
    );
  return <Room {...props} />;
}
function Room({ entry, drafts, user, reading, atlas }: Props) {
  const { mode: aiMode } = useAIChoice();
  const narrow = useNarrowChat();
  const teacher = user?.role === 'docente';
  const scope = `sistema-prisma:assistente:v1:${user?.id || 'estudo-livre'}`;
  const book = useScopedRecord(drafts, scope + ':conversas', 'sessionStorage', restoreThreads),
    prefs = useScopedRecord(drafts, scope + ':preferencias', 'localStorage', restorePrefs);
  const [entryTopic, setEntryTopic] = useState(() => topics.find((t) => t.id === entry));
  const initial = entry ? undefined : book.value[0],
    first = last(initial);
  const [mode, setMode] = useState<Mode>(() =>
    entry === 'plano'
      ? 'plano'
      : !teacher
        ? 'conversa'
        : entry === 'criar'
          ? 'criar'
          : modeOf(initial),
  );
  const [threadId, setThreadId] = useState<string | null>(() => initial?.id || null),
    [linked, link] = useState(
      !!entryTopic || (!!first && first.kind !== 'livre' && first.kind !== 'artefato'),
    ),
    [texts, setTexts] = useState<Record<string, string>>(() => ({
      'conversa:nova': entryTopic
        ? `Como posso revisar “${entryTopic.label}” e verificar o que aprendi?`
        : '',
    }));
  const thread = book.value.find((t) => t.id === threadId),
    textKey = mode + ':' + (thread?.id || 'nova'),
    text = texts[textKey] || '';
  const [railHidden, setRailHidden] = useState(() => mode === 'conversa' && !book.value.length);
  const [panel, setPanel] = useState<
      | ToolPage
      | 'historico'
      | 'organizar'
      | 'buscar'
      | 'ferramentas'
      | 'voz'
      | 'acervo'
      | 'leitor-exemplo'
      | 'memoria'
      | DeleteRequest
      | null
    >(entry === 'exemplo' ? 'amostra' : null),
    [output, setOutput] = useState<OutputChoice>('direct'),
    [copy, setCopy] = useState<ReadingCopy | null>(null),
    [shape, setShape] = useState<ToolProgress>(),
    [sources, setSources] = useState<ChatSources>(conversationOnly),
    [fileSpent, setFileSpent] = useState(false),
    [creation, setCreation] = useState<Creation | null>(null),
    [view, setView] = useState<PieceRef | null>(null),
    [choice, setChoice] = useState<FormatChoice>('auto'),
    [base, setBase] = useState<Artifact | undefined>(() =>
      first?.kind === 'artefato' ? first.artifact : undefined,
    ),
    [planBusy, setPlanBusy] = useState(false),
    [arrival, setArrival] = useState<{ token: string; miniapp?: View } | null>(null),
    [recovery, offerRetry] = useState<Retry | null>(null),
    [looseReadings, setLooseReadings] = useState<Readings | null>(null),
    [notice, setNotice] = useState('');
  const attachments = useDraftFiles(),
    hasFiles = !!attachments.files.length;
  const [editingFile, editFile] = useState<string>(),
    [dragging, drag] = useState(false),
    [audioActive, setAudioActive] = useState(false),
    [draftEpoch, nextDraftEpoch] = useState(0);
  const picker = useRef<HTMLInputElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null),
    main = useRef<HTMLElement>(null),
    toolButton = useRef<HTMLButtonElement>(null),
    searchFromDrawer = useRef(false),
    organizeFromDrawer = useRef(false);
  const [catalogue] = useState(() => new ChatCatalogue());
  const generate = useGeneration(),
    busy = !!generate.busy || planBusy;
  const permission = useSchoolFeed<Recipe>(
      creationPath,
      teacher && mode === 'criar' ? user.id : null,
      60000,
    ),
    recipe = permission.error ? undefined : permission.data;
  const pieces = book.value.flatMap((t) =>
    [...t.turns]
      .reverse()
      .flatMap((v) =>
        v.kind === 'artefato' ? [{ id: t.id, art: v.artifact, aiMode: v.aiMode }] : [],
      ),
  );
  const pupil = user?.role === 'estudante' && !user.noClass,
    feed = useSchoolFeed<SchoolEvidence>(
      evidencePath,
      pupil && mode === 'conversa' ? user.id : null,
      60000,
    ),
    school = pupil && !feed.error ? feed.data || null : null;
  const evidence = summarize(reading.shelf.progress, atlas.state, atlas.today, school),
    stage =
      school?.stages[0] || preferredStage('all', atlas.state.current, reading.shelf.profile.stage),
    topic =
      entryTopic || topics.find((t) => t.id === prefs.value.topic) || suggestion(stage, evidence),
    level = prefs.value.level || suggestedLevel(topicReason(topic, evidence));
  const schoolPractice = pupil && !!school?.stages.length;
  const schoolState = pupil
    ? feed.error || 'Consultando suas turmas…'
    : user?.noClass
      ? 'Sem turma vinculada, o estudo usa os registros deste aparelho.'
      : 'O histórico da escola só está disponível no acesso individual de estudante.';
  const limit = thread ? studioFull(thread, mode === 'criar') : book.value.length >= maxThreads;
  useEffect(() => {
    if (generate.error) composer.current?.focus({ preventScroll: true });
  }, [generate.error]);
  const focus = useCallback(() => {
    requestAnimationFrame(() => composer.current?.focus({ preventScroll: true }));
  }, []);
  // Chat and Estudo are two ways to ask the next question in THIS thread,
  // not rooms. Don't use choose() here: it resets the one-send context.
  function setStudyFocus(on: boolean) {
    link(on);
    composer.current?.focus({ preventScroll: true });
  }
  function openSearch(fromDrawer = false) {
    searchFromDrawer.current = fromDrawer;
    setPanel('buscar');
  }
  useEffect(() => {
    if (busy || panel || view || copy || creation || mode !== 'conversa') return;
    const shortcut = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        !e.repeat &&
        !e.isComposing &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [busy, panel, view, copy, creation, mode]);
  function openOrganizer(drawer = false) {
    organizeFromDrawer.current = drawer;
    setPanel('organizar');
  }
  function closeOrganizer() {
    setPanel(organizeFromDrawer.current ? 'historico' : null);
    if (organizeFromDrawer.current)
      requestAnimationFrame(() =>
        document.querySelector<HTMLButtonElement>('.chat-drawer .thread-organize-trigger')?.focus(),
      );
  }
  function expandRail() {
    setRailHidden(false);
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>('.chat-brand-row button')?.focus(),
    );
  }
  function choose(id: string | null, next: Mode = mode) {
    if (busy) return;
    const t = book.value.find((x) => x.id === id),
      tail = last(t);
    attachments.clear();
    editFile(undefined);
    drag(false);
    setAudioActive(false);
    nextDraftEpoch((n) => n + 1);
    setThreadId(id);
    setOutput('direct');
    setCopy(null);
    setShape(undefined);
    setArrival(null);
    const target = t ? modeOf(t) : next;
    setMode(target === 'criar' && !teacher ? 'conversa' : target);
    setPanel(null);
    setSources(conversationOnly);
    setFileSpent(false);
    setView(null);
    setBase(tail?.kind === 'artefato' ? tail.artifact : undefined);
    setChoice('auto');
    link(tail ? tail.kind !== 'artefato' && tail.kind !== 'livre' : !!entryTopic);
    generate.clear();
    offerRetry(null);
    setLooseReadings(null);
    setNotice('');
    focus();
  }
  const deletion = typeof panel === 'string' ? null : panel;
  const feedback =
    notice === removedNotice && !book.persistent
      ? 'Conversa removida desta sessão. O navegador bloqueou a gravação; uma cópia anterior pode reaparecer ao recarregar.'
      : notice;
  function askDelete(request: DeleteRequest) {
    if (!busy) setPanel(request);
  }
  function focusHistory(surface: HistorySurface, action: 'open' | 'delete', id?: string) {
    requestAnimationFrame(() => {
      const button = id && document.getElementById(historyButtonId(surface, action, id));
      (button || document.getElementById(historyButtonId(surface, 'new')))?.focus();
    });
  }
  function keepConversation() {
    if (deletion?.from === 'drawer') {
      setPanel('historico');
      focusHistory('drawer', 'delete', deletion.id);
    } else setPanel(null);
  }
  function deleteConversation() {
    if (!deletion || busy) return;
    const { id, from } = deletion;
    const index = pinnedFirst(book.value).findIndex((t) => t.id === id);
    const remaining = book.update((threads) => threads.filter((t) => t.id !== id));
    setTexts((old) => {
      const next = { ...old };
      delete next[`conversa:${id}`];
      delete next[`criar:${id}`];
      return next;
    });
    if (id === threadId) choose(null);
    else {
      // Leave the open transcript, its draft and its one-send context alone.
      setPanel(from === 'drawer' ? 'historico' : null);
      if (from !== 'conversation')
        focusHistory(
          from,
          'open',
          pinnedFirst(remaining)[Math.min(index, remaining.length - 1)]?.id,
        );
    }
    setNotice(removedNotice);
  }
  function switchMode(next: Mode) {
    if (next !== mode) choose(null, next);
  }
  function draft(value: string) {
    offerRetry(null);
    setLooseReadings(null);
    setTexts((old) => ({ ...old, [textKey]: value }));
    setNotice('');
    generate.clear();
  }
  function addFiles(files: File[]) {
    if (!files.length || mode !== 'conversa' || busy || audioActive || panel || limit) return;
    offerRetry(null);
    generate.clear();
    setFileSpent(false);
    setNotice(attachments.add(files));
  }
  function removeFile(id: string) {
    attachments.remove(id);
    setFileSpent(false);
    generate.clear();
    setNotice('Arquivo removido.');
  }
  function reviewFile(id?: string) {
    editFile(id);
    setPanel('arquivo');
  }
  function insertSpeech(s: string) {
    draft(text + (text && !/\s$/.test(text) ? ' ' : '') + s);
    setPanel(null);
    focus();
  }
  const speechRoom = maxQuestion - text.length - Number(!!text && !/\s$/.test(text));
  const staleSchool =
    !!sources.school &&
    (!pupil || JSON.stringify(sources.school.record) !== JSON.stringify(school));
  const sourceCount =
    Number(!!sources.device) + Number(!!sources.school) + attachments.files.length;
  const question = text.trim() || (hasFiles ? 'Resuma os trechos anexados.' : '');
  const sendMode = outputMode(output, question);
  function payload(ask: string, attempt?: Attempt) {
    return chatMessages(
      ask,
      linked ? topic : null,
      level,
      { ...(sources.device || evidence), escola: evidence.escola },
      !!sources.device,
      staleSchool ? '' : sources.school?.key || '',
      thread || [],
      sources.history,
      attempt === 'short',
      {
        web: prefs.value.web,
        attached: hasFiles || !!sources.school || !!sources.device,
        recall: sources.recall,
        excerpts: attachments.files.filter((f) => f.status === 'ready').map((f) => f.text),
      },
      aiMode,
      attempt === 'content' ? 'content' : output,
      attemptTool(attempt),
    );
  }
  function chooseOutput(next: OutputChoice) {
    setOutput(next);
    offerRetry(null);
    generate.clear();
    setNotice('');
    setPanel(null);
    focus();
  }
  function prepareNext(t: Leaf) {
    if (busy || t !== last(thread)) return;
    chooseOutput({ series: t.folio.series, part: t.folio.part });
    if (!text.trim()) draft(`Desenvolva a parte ${t.folio.part + 1} sem repetir a anterior.`);
    setNotice(
      'Próxima parte preparada, ainda não enviada. Você pode mudar a orientação e conferir o ponto de retomada em Contexto.',
    );
  }
  const retryTool = recovery && recovery !== 'short' ? recovery : undefined;
  // Enter, the send arrow and the explicit retry action agree for this unchanged draft.
  function submitDraft(attempt: Attempt | undefined = retryTool) {
    const ask = question;
    if (
      audioActive ||
      attachments.blocked ||
      busy ||
      panel ||
      copy ||
      creation ||
      limit ||
      !ask ||
      ask.length > maxQuestion
    )
      return;
    if (
      attempt &&
      (!recovery ||
        (attemptTool(attempt) && recovery !== attempt) ||
        (attempt === 'content' && sendMode !== 'direct'))
    )
      return;
    const id = thread?.id || crypto.randomUUID();
    if (mode === 'criar') {
      if (!teacher || !recipe) return;
      const format = choice === 'auto' && base ? base.tipo : choice;
      setCreation(creationSheet(ask, id, format, recipe, aiMode, base));
    } else if (mode === 'conversa') {
      if (!text.trim()) setTexts((old) => ({ ...old, [textKey]: ask }));
      sendChat(ask, id, attempt);
    }
  }
  function store(id: string, turn: Turn) {
    const saved = book.update((old) => {
      const t = old.find((t) => t.id === id);
      if (!t && old.length >= maxThreads)
        throw new Error('O histórico chegou ao limite. Nada foi substituído.');
      return [appendTurn(t ?? { id, turns: [] }, turn), ...old.filter((t) => t.id !== id)];
    }, compactOnQuota);
    // A one-visit presentation cue, never serialized with the conversation.
    // Object identity binds autostart to this accepted definition, not a position
    // in (potentially replaced) session storage. Archived definitions never match.
    setArrival({
      token: `${id}:${turnCount(saved[0]) - 1}`,
      miniapp: turn.kind !== 'artefato' && turn.view?.tool === 'miniapp' ? turn.view : undefined,
    });
    setThreadId(id);
    setTexts((old) => ({ ...old, [textKey]: '' }));
  }
  function sendChat(ask: string, id: string, attempt?: Attempt) {
    // Materialize the request before clearing the one-send choices. Retries
    // must not reuse attachments or a fragment of an incomplete answer.
    const { messages, plan, task, interfaces, priorities, page, contentOnly, parent, issue } =
        payload(ask, attempt),
      selectedSchool = sources.school,
      device = !!sources.device;
    if (issue) {
      setFileSpent(false);
      generate.report(issue);
      return;
    }
    setFileSpent(hasFiles);
    attachments.clear();
    if (attempt === 'content') setOutput('content');
    setShape(undefined);
    const changed =
      'O histórico escolar mudou. Se quiser incluí-lo, selecione a fonte novamente em Contexto.';
    setSources(conversationOnly);
    setArrival(null);
    offerRetry(null);
    setLooseReadings(null);
    setNotice('');
    void generate.run(
      async (signal, progress) => {
        const verify = async () => {
          if (selectedSchool) {
            if (!user || staleSchool) throw new Error(changed);
            const fresh = await api<SchoolEvidence>(evidencePath, undefined, signal, user.id);
            if (JSON.stringify(selectedSchool.record) !== JSON.stringify(fresh))
              throw new Error(changed);
          } else if (user) await api('/sessao', undefined, signal, user.id);
        };
        try {
          return await answerInquiry({
            messages,
            priorities,
            interfaces,
            onShape: (s) => {
              if (!signal.aborted) setShape(s);
            },
            catalogue,
            aiMode,
            plan,
            task,
            compact: attempt === 'short',
            retryTool: attemptTool(attempt),
            contentOnly,
            page,
            signal,
            verify,
            progress,
          });
        } catch (e) {
          if (!signal.aborted && e instanceof ReadingIssue) setLooseReadings(e.readings);
          if (
            !signal.aborted &&
            attempt !== 'short' &&
            (e instanceof InterfaceFormatError ||
              (attemptTool(attempt) && e instanceof ProviderUnavailable) ||
              e instanceof OutputBudgetError ||
              (e instanceof ReadingIssue && e.cause instanceof OutputBudgetError))
          ) {
            setSources({ ...conversationOnly, history: false });
            offerRetry(e instanceof InterfacePayloadError ? e.tool : 'short');
          }
          if (!signal.aborted && user) void feed.refresh();
          throw e;
        }
      },
      ({ aiMode, content, asContent, extendedAnalysis, highlights, readings, view }) => {
        const folio = page ? finishPart(ask, content, parent) : undefined;
        store(id, {
          ...(folio ? { folio } : {}),
          ...(asContent ? { asContent } : {}),
          ...(extendedAnalysis ? { extendedAnalysis } : {}),
          ...(hasFiles ? { fromFile: true as const } : {}),
          ...(highlights ? { highlights } : {}),
          approach: plan.approach,
          ...(readings ? { readings } : {}),
          ...(view ? { view } : {}),
          ask,
          reply: content,
          aiMode,
          device,
          schoolStamp: selectedSchool?.key || '',
          ...(linked ? { kind: 'estudo', topic: topic.id, level } : { kind: 'livre' }),
        });
        setOutput('direct');
        setShape(undefined);
        setNotice('Resposta recebida.');
      },
    );
  }
  function create(strategy: Strategy) {
    const s = creation;
    if (!s || !teacher || mode !== 'criar') return;
    setCreation(null);
    setArrival(null);
    setNotice('');
    void generate.run(
      (signal, progress) => generatePiece(s, strategy, user.id, signal, progress),
      ({ art, aiMode }) => {
        store(s.id, {
          kind: 'artefato',
          artifact: art,
          reply: art.chamada,
          ask: s.ask,
          aiMode,
          device: false,
          schoolStamp: '',
        });
        setBase(art);
        setView({ art, id: s.id, aiMode });
        setNotice('Artefato pronto. A obra está em Minhas criações.');
      },
    );
  }
  function revise(v: PieceRef) {
    if (!teacher) return;
    choose(v.id, 'criar');
    setBase(v.art);
    setChoice('auto');
    setMode('criar');
    setNotice('Descreva a alteração. A versão anterior será mantida.');
    focus();
  }
  const voiceFirst = mode === 'conversa' && !text && !hasFiles && !busy && !limit;
  const modeSelector = (
    <AIChooser compact chevron={<ChatIcon name="down" size={16} />} disabled={busy} />
  );
  const history = (mobile: boolean) => (
    <div className="chat-history">
      {!mobile && (
        <div className="chat-brand-row">
          <a className="chat-wordmark" href="#/inicio" aria-label="Sistema Prisma, voltar à mesa">
            <PrismMark /> <span>Prisma</span>
          </a>
          <button
            type="button"
            className="rail-toggle"
            aria-controls="chat-sidebar"
            aria-expanded="true"
            aria-label="Recolher barra lateral"
            title="Recolher barra lateral"
            onClick={() => {
              setRailHidden(true);
              requestAnimationFrame(() => document.getElementById('chat-expand')?.focus());
            }}
          >
            <ChatIcon name="sidebar" size={20} />
          </button>
        </div>
      )}
      <button
        className="chat-new"
        id={historyButtonId(mobile ? 'drawer' : 'rail', 'new')}
        disabled={busy}
        onClick={() => choose(null, mode === 'plano' ? 'conversa' : mode)}
      >
        <ChatIcon name="compose" />
        Nova conversa
      </button>
      {mode === 'conversa' && (
        <button
          type="button"
          className="chat-search-trigger"
          disabled={busy}
          onClick={() => openSearch(mobile)}
          aria-haspopup="dialog"
        >
          <ChatIcon name="search" /> Buscar conversas
        </button>
      )}
      <ModeSwitch teacher={teacher} mode={mode} change={switchMode} busy={busy} />
      {(teacher || pieces.length > 0) && (
        <button className="studio-library" disabled={busy} onClick={() => setPanel('acervo')}>
          <ChatIcon name="layers" size={20} /> Minhas criações <b>{pieces.length}</b>
        </button>
      )}
      {!teacher && (
        <a className="studio-library" href="#/prisma-online">
          <ChatIcon name="book" size={20} />
          Material Prisma Online
        </a>
      )}
      <div className="chat-rail-label">
        Histórico desta aba <span className="thread-count">{book.value.length}</span>
        {mode === 'conversa' && book.value.length > 0 && (
          <button
            type="button"
            className="thread-organize-trigger"
            aria-label="Organizar conversas"
            title="Organizar conversas"
            aria-haspopup="dialog"
            disabled={busy}
            onClick={() => openOrganizer(mobile)}
          >
            <ChatIcon name="folders" size={16} /> Organizar
          </button>
        )}
      </div>
      {book.value.length ? (
        <ThreadList
          threads={book.value}
          activeId={threadId}
          surface={mobile ? 'drawer' : 'rail'}
          busy={busy}
          open={choose}
          remove={askDelete}
        />
      ) : (
        <div className="chat-no-threads">
          <p>As conversas que você começar aparecerão aqui.</p>
        </div>
      )}
      {notice === removedNotice && (mobile || mode === 'plano' || generate.error) && (
        <p className="chat-history-notice" role="status">
          {feedback}
        </p>
      )}
      <div className="chat-rail-bottom">
        {user && staff(user) && (
          <a href="#/escola/banco">
            <ChatIcon name="pencil" size={20} /> Adaptar uma questão
          </a>
        )}
        <a href="#/estudo-livre">
          <ChatIcon name="book" size={20} /> Materiais sem turma
        </a>
        <a href="#/inicio">
          <ChatIcon name="back" size={20} /> Voltar à mesa de estudos
        </a>
        <div>
          <span className="chat-avatar" aria-hidden="true">
            {user ? (
              Array.from(user.name.trim())[0]?.toLocaleUpperCase('pt-BR')
            ) : (
              <ChatIcon name="user" size={20} />
            )}
          </span>
          <span>
            {user ? user.name : 'Estudo livre'}
            <small>{user ? roles[user.role] : 'Perfil deste navegador'}</small>
          </span>
        </div>
      </div>
    </div>
  );
  const card = () => (
    <ChatDialog
      className="study-options"
      title="Ficha do material"
      onDismiss={() => setPanel(null)}
    >
      <p className="ai-label">
        <Icon name="book" size={15} /> MATERIAL PRISMA · SEM IA
      </p>
      <h2>{topic.label}</h2>
      <p>
        {topic.lesson.title} · {levels[level].label}
      </p>
      {level === 'base' ? (
        <>
          <p>{topic.skill.teaching}</p>
          <p>
            <b>Experimente.</b> {topic.skill.example}
          </p>
        </>
      ) : level === 'consolidar' ? (
        <>
          <p>
            <b>Primeira pista.</b> {topic.skill.hint}
          </p>
          <p>{topic.skill.example}</p>
        </>
      ) : (
        <>
          <p>
            <b>Outro contexto.</b> {topic.skill.example}
          </p>
          <p>
            O que mudaria no seu raciocínio se uma condição desse exemplo fosse diferente?
            Justifique e confira no capítulo.
          </p>
        </>
      )}
      {topic.skill.stage === 'infantil' && (
        <p>Convide uma pessoa adulta para ler e experimentar com você.</p>
      )}
      <StudyLinks topic={topic} level={level} pupil={schoolPractice} />
    </ChatDialog>
  );
  return (
    <div
      className="chat-shell worktable"
      data-rail={railHidden ? 'closed' : 'open'}
      data-room={mode}
    >
      <a
        className="skip-link"
        href="#study-chat"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        Pular para a conversa
      </a>
      <aside className="chat-rail" id="chat-sidebar" aria-label="Navegação do assistente">
        {history(false)}
      </aside>
      {mode === 'conversa' && railHidden && (
        <ChatRail
          organize={book.value.length ? () => openOrganizer() : undefined}
          busy={busy}
          expand={expandRail}
          search={() => openSearch()}
          create={() => choose(null, 'conversa')}
          ideas={() => setPanel('ideias')}
          workshop={
            teacher
              ? () => {
                  setRailHidden(false);
                  switchMode('criar');
                }
              : undefined
          }
        />
      )}
      <main
        ref={main}
        onDragOver={(e) => {
          if (mode !== 'conversa' || !e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          const allowed = !busy && !audioActive && !panel && !limit;
          e.dataTransfer.dropEffect = allowed ? 'copy' : 'none';
          drag(allowed);
        }}
        onDragLeave={(e) => {
          if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
            drag(false);
        }}
        onDrop={(e) => {
          if (mode !== 'conversa' || !e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          drag(false);
          addFiles(Array.from(e.dataTransfer.files));
        }}
        tabIndex={-1}
        id="study-chat"
        className={
          'chat-main ' +
          (mode === 'plano' ? 'is-week' : thread || generate.busy ? 'in-thread' : 'is-new')
        }
      >
        {mode === 'conversa' && (
          <input
            hidden
            type="file"
            ref={picker}
            key={draftEpoch}
            multiple
            accept={acceptFiles}
            aria-label="Adicionar arquivos à mensagem"
            onChange={(e) => {
              const batch = Array.from(e.target.files ?? []);
              e.target.value = '';
              addFiles(batch);
            }}
          />
        )}
        {dragging && (
          <div className="file-drop-hint" aria-hidden="true">
            <ChatIcon name="attach" size={32} />
            <b>Solte os arquivos na conversa</b>
            <small>PDF, DOCX, TXT, MD, CSV, TSV ou XLSX · até {maxFiles} por mensagem</small>
          </div>
        )}
        <header className="chat-bar">
          <div>
            <button
              className="chat-mobile-history"
              aria-label="Abrir histórico de conversas"
              aria-haspopup="dialog"
              onClick={() => setPanel('historico')}
            >
              <ChatIcon name="mobileMenu" size={22} />
            </button>
            {railHidden && mode !== 'conversa' && (
              <button
                type="button"
                className="rail-toggle rail-expand"
                id="chat-expand"
                aria-label="Mostrar barra lateral"
                aria-expanded="false"
                aria-controls="chat-sidebar"
                title="Mostrar barra lateral"
                onClick={expandRail}
              >
                <Icon name="sidebar" size={18} />
              </button>
            )}
            <span className="chat-rubric">
              {mode === 'conversa'
                ? 'Chat Prisma'
                : mode === 'criar'
                  ? 'Oficina Prisma'
                  : 'Plano de estudo'}
            </span>
            {mode === 'conversa' && narrow && modeSelector}
            {mode !== 'conversa' && (mode !== 'plano' || pupil) && (
              <AIChooser compact disabled={busy || !!creation} />
            )}
          </div>
          {mode === 'conversa' && (
            <div className="room-segments" role="group" aria-label="Foco da conversa">
              <button
                type="button"
                disabled={busy}
                aria-pressed={!linked}
                title="Conversar sobre um tema livre"
                onClick={() => setStudyFocus(false)}
              >
                Chat
              </button>
              <button
                type="button"
                disabled={busy}
                aria-pressed={linked}
                title="Estudar nesta conversa. Para ajustar o foco, abra o menu +."
                onClick={() => setStudyFocus(true)}
              >
                Estudo
              </button>
            </div>
          )}
          <div className="chat-bar-actions">
            {thread && mode !== 'plano' && (
              <button
                type="button"
                className="chat-erase"
                aria-haspopup="dialog"
                title="Excluir esta conversa"
                aria-label="Excluir esta conversa"
                disabled={busy}
                onClick={() => askDelete({ id: thread.id, from: 'conversation' })}
              >
                <ChatIcon name="trash" size={20} />
              </button>
            )}
            {mode === 'conversa' ? (
              <button
                type="button"
                className="room-top-action"
                title="Iniciar conversa"
                aria-label="Iniciar conversa"
                disabled={busy}
                onClick={() => choose(null, 'conversa')}
              >
                <ChatIcon name="compose" size={22} />
              </button>
            ) : mode === 'criar' ? (
              <button className="chat-control" onClick={() => setPanel('acervo')} disabled={busy}>
                <Icon name="layers" size={16} /> <span>Ver criações</span>
              </button>
            ) : pupil ? (
              <a className="chat-control" href="#/escola/ritmo">
                <span>Ver meu plano</span> <Icon name="calendar" size={16} />
              </a>
            ) : (
              <span className="studio-access">Acesso individual</span>
            )}
          </div>
        </header>
        {mode === 'plano' ? (
          <div className="chat-body">
            <div className="chat-measure studio-week">
              <StudioHero mode="plano" />
              <WeekStudio user={user} onBusy={setPlanBusy} />
            </div>
          </div>
        ) : (
          <div className="chat-body">
            {thread || generate.busy ? (
              <Transcript
                thread={thread}
                arrival={arrival?.token ?? null}
                liveMiniapp={arrival?.miniapp}
                pending={text}
                busy={generate.busy}
                shape={shape}
                pupil={schoolPractice}
                read={(t) => setCopy(readingCopy(t, thread))}
                prepare={mode === 'conversa' ? prepareNext : undefined}
                openPiece={(i) => {
                  const t = thread?.turns[i];
                  if (t?.kind === 'artefato' && thread)
                    setView({ art: t.artifact, id: thread.id, aiMode: t.aiMode });
                }}
              />
            ) : mode === 'conversa' && generate.error ? (
              <header className="chat-measure recovery-heading">
                <h1>Seu rascunho está aqui.</h1>
              </header>
            ) : (
              <div className="chat-welcome chat-measure">
                <StudioHero
                  key={mode}
                  mode={mode}
                  linked={linked}
                  example={mode === 'criar' ? () => setView({ art: example, id: null }) : undefined}
                />
              </div>
            )}
            <div className="chat-compose-area chat-measure">
              <form
                className="chat-composer"
                data-recording={audioActive || undefined}
                data-expanded={
                  (mode === 'conversa' && (text.includes('\n') || text.length > 86)) || undefined
                }
                onSubmit={(e) => {
                  e.preventDefault();
                  submitDraft();
                }}
              >
                {mode === 'criar' && base && (
                  <div className="studio-base">
                    <Icon name="layers" size={14} />
                    <span>
                      Obra de base: <b>{base.titulo}</b>
                    </span>
                    <button
                      type="button"
                      aria-label="Remover obra de base"
                      disabled={busy}
                      onClick={() => setBase(undefined)}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                )}
                {mode === 'conversa' && (
                  <AttachmentRack
                    files={attachments.files}
                    review={reviewFile}
                    remove={(id) => {
                      removeFile(id);
                      focus();
                    }}
                  />
                )}
                {mode === 'conversa' && output !== 'direct' && (
                  <div className="output-draft">
                    <ChatIcon name="file" size={15} />
                    <span>
                      {output === 'content' ? (
                        <b>Texto ou arquivo · sem miniapp</b>
                      ) : (
                        <>
                          Caderno em partes ·{' '}
                          <b>Parte {typeof output === 'string' ? 1 : output.part + 1}</b>
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label="Voltar à resposta direta"
                      onClick={() => chooseOutput('direct')}
                    >
                      <ChatIcon name="close" size={14} />
                    </button>
                  </div>
                )}
                {mode === 'conversa' && (
                  <button
                    type="button"
                    className="room-add"
                    ref={toolButton}
                    aria-label={
                      sourceCount
                        ? `Adicionar e ferramentas · ${sourceCount} ${sourceCount === 1 ? 'fonte selecionada' : 'fontes selecionadas'}`
                        : 'Adicionar e ferramentas'
                    }
                    title="Adicionar e ferramentas"
                    aria-haspopup="dialog"
                    aria-expanded={panel === 'ferramentas'}
                    disabled={busy}
                    onClick={() => setPanel('ferramentas')}
                  >
                    <ChatIcon name="plus" size={24} />
                    {sourceCount > 0 && <b aria-hidden="true">{sourceCount}</b>}
                  </button>
                )}
                <label className="sr-only" htmlFor="chat-draft">
                  Sua mensagem ao assistente
                </label>
                <textarea
                  id="chat-draft"
                  ref={composer}
                  rows={mode === 'conversa' ? 1 : thread ? 2 : 3}
                  lang="pt-BR"
                  spellCheck
                  placeholder={
                    mode === 'criar'
                      ? base
                        ? 'O que muda na nova versão?'
                        : 'Descreva o que você quer criar…'
                      : generate.busy
                        ? 'Aguardando…'
                        : hasFiles
                          ? 'Pergunte sobre os arquivos ou envie para resumir…'
                          : thread
                            ? narrow
                              ? 'Sua mensagem…'
                              : 'Continue a conversa…'
                            : narrow
                              ? 'Sua pergunta…'
                              : 'Pergunte ao Prisma'
                  }
                  enterKeyHint={mode === 'conversa' ? 'send' : undefined}
                  aria-describedby={mode === 'conversa' ? 'chat-send-hint' : undefined}
                  maxLength={maxQuestion}
                  value={mode === 'conversa' && generate.busy ? '' : text}
                  disabled={busy}
                  onPaste={(e) => {
                    if (mode === 'conversa' && e.clipboardData.files.length) {
                      e.preventDefault();
                      addFiles(Array.from(e.clipboardData.files));
                    }
                  }}
                  onChange={(e) => draft(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing &&
                      e.keyCode !== 229
                    ) {
                      e.preventDefault();
                      if (!e.repeat) submitDraft();
                    }
                  }}
                />
                {mode === 'conversa' && (
                  <>
                    {!narrow && modeSelector}
                    <AudioInput
                      key={draftEpoch}
                      disabled={busy || !!panel || !!view || !!copy || limit}
                      room={speechRoom}
                      onActive={setAudioActive}
                      insert={insertSpeech}
                      focus={focus}
                      dictate={() => setPanel('ditado')}
                    />
                  </>
                )}
                <div className="chat-compose-tools">
                  {mode === 'criar' && (
                    <label className="studio-format">
                      <Icon name="spark" size={14} />
                      <select
                        aria-label="Formato da criação"
                        value={choice}
                        disabled={busy}
                        onChange={(e) => setChoice(e.target.value as FormatChoice)}
                      >
                        <option value="auto">Automático</option>
                        {Object.entries(formats).map(([id, f]) => (
                          <option key={id} value={id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {voiceFirst ? (
                    <button
                      type="button"
                      className="chat-orb room-voice"
                      aria-label="Voz e leitura"
                      title="Voz e leitura"
                      aria-haspopup="dialog"
                      onClick={() => setPanel('voz')}
                    >
                      <ChatIcon name="voice" size={22} />
                    </button>
                  ) : (
                    <button
                      type={generate.busy ? 'button' : 'submit'}
                      className={'chat-orb' + (generate.busy ? ' is-waiting' : '')}
                      disabled={
                        !generate.busy &&
                        (!question ||
                          audioActive ||
                          attachments.blocked ||
                          busy ||
                          limit ||
                          (mode === 'criar' && !recipe))
                      }
                      onClick={
                        generate.busy
                          ? (e) => {
                              e.preventDefault();
                              generate.cancel();
                            }
                          : undefined
                      }
                      aria-label={
                        generate.busy
                          ? 'Cancelar espera'
                          : mode === 'criar'
                            ? 'Criar artefato: conferir pedido antes de enviar'
                            : 'Enviar mensagem'
                      }
                      title={
                        generate.busy
                          ? 'Cancelar espera'
                          : mode === 'criar'
                            ? 'Conferir pedido de criação'
                            : 'Enviar mensagem (Enter)'
                      }
                    >
                      <ChatIcon name="up" size={24} className="orb-arrow" />
                      <ChatIcon name="stop" size={22} className="orb-stop" />
                    </button>
                  )}
                </div>
              </form>
              {!thread && !busy && mode === 'criar' && (
                <div className="studio-ideas">
                  <p className="studio-overline">PONTOS DE PARTIDA</p>
                  <div className="chat-starters">
                    {artStarters.map(([icon, title, prompt]) => (
                      <button
                        key={title}
                        onClick={() => {
                          setChoice('auto');
                          setBase(undefined);
                          draft(prompt);
                          focus();
                        }}
                      >
                        <Icon name={icon} size={16} />
                        {title}
                        <Icon name="diagonal" size={13} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {mode === 'criar' && !recipe && (
                <p role="status">
                  {permission.error || 'Conferindo o acesso docente…'}{' '}
                  {permission.error && (
                    <button className="text-link" onClick={() => void permission.refresh()}>
                      Conferir acesso novamente
                    </button>
                  )}
                </p>
              )}
              <div
                className={
                  'chat-status' +
                  (generate.busy || (feedback === 'Resposta recebida.' && !generate.error)
                    ? ' sr-only'
                    : '')
                }
                role="status"
                data-tone={generate.error ? 'aviso' : notice ? 'ok' : undefined}
              >
                {generate.busy || generate.error || feedback}
                {generate.error && fileSpent && !hasFiles
                  ? ' O trecho de arquivo não será reutilizado. Para incluí-lo em outra tentativa, anexe-o novamente.'
                  : ''}
              </div>
              {generate.error &&
                mode === 'conversa' &&
                sendMode === 'content' &&
                asksForSalesPage(text) && (
                  <p className="output-sample-link">
                    <a href={salesSampleUrl} download="pagina-de-vendas.html">
                      Baixar modelo de página de vendas em HTML
                    </a>{' '}
                    · Exemplo pronto, não gerado para este pedido.
                  </p>
                )}
              {generate.error && mode === 'conversa' && looseReadings && (
                <SourceNotes pack={looseReadings} />
              )}
              {recovery && generate.error && mode === 'conversa' && (
                <div className="output-retry">
                  {recovery !== 'short' && (
                    <>
                      <p>
                        Você pode receber o conteúdo sem miniapp ou pedir outra versão da interface.
                        O trecho com erro não será reenviado.
                      </p>
                      <button
                        type="button"
                        className="ai-secondary"
                        onClick={() => submitDraft(recovery)}
                      >
                        {recovery === 'miniapp' || recovery === 'aplicativo'
                          ? 'Gerar miniapp novamente'
                          : 'Gerar interface novamente'}
                      </button>
                    </>
                  )}
                  {sendMode === 'direct' && (
                    <button
                      type="button"
                      className="ai-secondary"
                      onClick={() => submitDraft('content')}
                    >
                      Gerar como texto ou arquivo
                    </button>
                  )}
                  {typeof output === 'object' && !sources.history && (
                    <p>
                      Para tentar a mesma parte, autorize a retomada novamente em Contexto. As
                      partes concluídas estão guardadas.
                    </p>
                  )}
                  <button
                    type="button"
                    className="ai-secondary"
                    onClick={() => submitDraft('short')}
                  >
                    {sendMode === 'page'
                      ? 'Tentar parte mais curta'
                      : sendMode === 'content'
                        ? 'Tentar versão menor'
                        : 'Tentar resposta curta'}
                  </button>
                  {recovery === 'short' && output === 'direct' && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => chooseOutput('page')}
                    >
                      Preparar caderno em partes
                    </button>
                  )}
                </div>
              )}
              {limit && (
                <p className="chat-limit">
                  {thread
                    ? 'Esta conversa de criação chegou a 20 trocas. Comece outra para manter todas as obras.'
                    : 'Você já tem 12 conversas nesta aba. Exclua uma para começar outra.'}
                </p>
              )}
              {(!book.persistent || !prefs.persistent) && (
                <p className="chat-limit">
                  O navegador bloqueou o armazenamento. As mudanças duram só até sair deste perfil
                  ou recarregar.
                </p>
              )}
              {mode === 'criar' && (
                <p className="chat-footnote">
                  <Icon name="shield" size={13} />
                  Você confere o que vai à IA antes de enviar.{' '}
                  <a href="#/prisma-online">Abrir material pronto: O que cabe em um pixel?</a>
                </p>
              )}
            </div>
          </div>
        )}
        {mode === 'conversa' ? (
          <footer className="conversation-note" id="chat-send-hint">
            <span>
              {linked && `Foco: ${topic.label}. `}O Prisma pode cometer erros. Confira as respostas.
              Evite dados pessoais ao enviar à AI Horde.
              {thread &&
                sources.history &&
                (typeof output === 'object'
                  ? ' Confira em Contexto os dados da retomada.'
                  : sources.recall
                    ? ' Em + → Contexto, confira o histórico que acompanha o envio.'
                    : ' O envio pode incluir até três trocas recentes.')}
              <span className="sr-only">
                {' '}
                Enter envia; Shift + Enter insere uma nova linha.{' '}
                {hasFiles
                  ? 'Pesquisa na web pausada com trecho de arquivo.'
                  : prefs.value.web && sendMode === 'direct'
                    ? 'A pesquisa automática pode consultar a Wikipédia e o IBGE.'
                    : 'Pesquisa na web desligada.'}
              </span>
            </span>
          </footer>
        ) : (
          <footer className="chat-footer">
            <span>Sistema Prisma</span>
            <span>Respostas da IA podem conter erros.</span>
          </footer>
        )}
      </main>
      {panel === 'organizar' && (
        <ThreadOrganizer
          threads={book.value}
          current={threadId}
          close={closeOrganizer}
          save={(id, changes) => {
            book.update((old) =>
              old.map((t) =>
                t.id !== id
                  ? t
                  : {
                      ...t,
                      label: changes.label,
                      project: changes.project,
                      pinned: changes.pinned,
                    },
              ),
            );
            closeOrganizer();
            setNotice('Organização atualizada nesta aba.');
          }}
        />
      )}
      {panel === 'arquivo' && (
        <Suspense
          fallback={
            <ChatDialog title="Anexar arquivo" onDismiss={() => setPanel(null)}>
              <p role="status">Abrindo leitor local…</p>
            </ChatDialog>
          }
        >
          <FileWorkbench
            current={attachments.files.find((f) => f.id === editingFile)}
            apply={(file) => {
              attachments.apply(file, editingFile);
              offerRetry(null);
              generate.clear();
              setPanel(null);
              setNotice('Trecho pronto para acompanhar a próxima mensagem.');
              focus();
            }}
            close={() => setPanel(null)}
          />
        </Suspense>
      )}
      {panel === 'buscar' && (
        <ChatSearch
          threads={book.value}
          open={choose}
          close={() => {
            setPanel(searchFromDrawer.current ? 'historico' : null);
            if (searchFromDrawer.current)
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLButtonElement>('.chat-drawer .chat-search-trigger')
                  ?.focus(),
              );
          }}
        />
      )}
      {panel === 'ferramentas' && (
        <ChatTools
          anchor={toolButton}
          sources={sourceCount}
          file={hasFiles}
          full={attachments.files.length >= maxFiles}
          pickFiles={() => {
            setPanel(null);
            picker.current?.click();
          }}
          study={linked}
          mode={sendMode}
          web={prefs.value.web}
          open={(p) => {
            if (p === 'arquivo') reviewFile();
            else setPanel(p);
          }}
          close={() => setPanel(null)}
          toggleWeb={() => {
            prefs.update((p) => ({ ...p, web: !p.web }));
            setPanel(null);
            focus();
          }}
        />
      )}
      {panel === 'sugestoes' && (
        <ChatDialog
          title="Sugestões de perguntas"
          className="chat-search-dialog"
          onDismiss={() => setPanel(null)}
        >
          <p>Escolha uma ideia para editar no campo da mensagem.</p>
          {chatStarters.map(([icon, title, prompt], i) => (
            <button
              className="chat-menu-row"
              type="button"
              key={title}
              onClick={() => {
                if (i === 2) link(true);
                draft(
                  linked && i < 2
                    ? `${i ? 'Quero praticar com uma pista sobre' : 'Pode me explicar com um exemplo'} “${topic.label}”?`
                    : prompt,
                );
                setPanel(null);
                focus();
              }}
            >
              <ChatIcon name={icon} />
              {title}
            </button>
          ))}
        </ChatDialog>
      )}
      {panel === 'voz' && (
        <ChatVoice
          reply={last(thread)?.reply}
          dictate={() => setPanel('ditado')}
          close={() => setPanel(null)}
        />
      )}
      {panel === 'ditado' && (
        <DraftDictation room={speechRoom} close={() => setPanel(null)} insert={insertSpeech} />
      )}
      {(panel === 'historico' || deletion) && (
        <Dialog
          plainHeader={!deletion && mode === 'conversa'}
          closeIcon={mode === 'conversa' ? <ChatIcon name="close" size={20} /> : undefined}
          className={deletion ? 'ai-review chat-delete-dialog' : 'chat-drawer'}
          title={deletion ? 'Excluir conversa' : 'Histórico de conversas'}
          describedBy={deletion ? 'chat-delete-summary' : undefined}
          onDismiss={deletion ? keepConversation : () => setPanel(null)}
        >
          {deletion ? (
            <DeleteThreadPrompt
              thread={book.value.find((t) => t.id === deletion.id)}
              busy={busy}
              cancel={keepConversation}
              confirm={deleteConversation}
            />
          ) : (
            history(true)
          )}
        </Dialog>
      )}
      {panel === 'estudo' && linked && (
        <StudyControls
          topic={topic}
          level={level}
          prefs={{ topic: entryTopic?.id || prefs.value.topic, level: prefs.value.level }}
          save={(selection) => {
            setEntryTopic(undefined);
            prefs.update((p) => ({ ...p, ...selection }));
          }}
          e={evidence}
          pupil={schoolPractice}
          schoolState={schoolState}
          retry={feed.error ? () => void feed.refresh() : undefined}
          onDismiss={() => {
            setPanel(null);
            focus();
          }}
        />
      )}
      {panel === 'ficha' && card()}
      {panel === 'saida' && (
        <OutputSettings
          choice={output}
          change={chooseOutput}
          close={() => setPanel(null)}
          example={() => setPanel('leitor-exemplo')}
        />
      )}
      {(copy || panel === 'leitor-exemplo') && (
        <Suspense
          fallback={
            <Dialog
              title="Leitor de respostas"
              onDismiss={() => {
                setCopy(null);
                setPanel(null);
              }}
            >
              <p role="status">Abrindo o leitor…</p>
            </Dialog>
          }
        >
          {copy ? (
            <Reader copy={copy} close={() => setCopy(null)} />
          ) : (
            <ReaderSample close={() => setPanel('saida')} />
          )}
        </Suspense>
      )}
      {panel === 'memoria' && (
        <Suspense
          fallback={
            <Dialog title="Memória da conversa" onDismiss={() => setPanel('contexto')}>
              <p role="status">Abrindo o exemplo…</p>
            </Dialog>
          }
        >
          <MemorySample close={() => setPanel('contexto')} />
        </Suspense>
      )}
      {panel === 'ideias' && (
        <Dialog title="Ideias com miniapps" onDismiss={() => setPanel(null)}>
          <Suspense fallback={<p role="status">Abrindo sugestões…</p>}>
            <MiniappIdeas
              choose={(s) => {
                draft(s);
                setPanel(null);
                focus();
              }}
            />
          </Suspense>
        </Dialog>
      )}
      {panel === 'amostra' && (
        <ReplySample
          close={() => {
            if (entry === 'exemplo') location.replace('#/assistente');
            else setPanel(null);
          }}
        />
      )}
      {panel === 'acervo' && (
        <Dialog
          className="ai-review studio-shelf"
          title="Minhas criações"
          onDismiss={() => setPanel(null)}
        >
          <p className="studio-overline">BIBLIOTECA DESTA ABA</p>
          <h2>Minhas criações</h2>
          {pieces.length ? (
            <>
              <p>Obras e versões deste perfil. Abra uma peça para usar ou baixar.</p>
              <div className="shelf-list">
                {pieces.map((v, i) => (
                  <ArtifactTile
                    key={v.id + ':' + i}
                    art={v.art}
                    open={() => {
                      choose(v.id);
                      setView(v);
                    }}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <p>
                Ainda não há obras neste perfil. Descreva sua ideia e a primeira criação aparecerá
                aqui.
              </p>
              {teacher && (
                <button className="ai-primary" onClick={() => choose(null, 'criar')}>
                  Começar uma criação <Icon name="arrow" size={15} />
                </button>
              )}
            </>
          )}
        </Dialog>
      )}
      {view && (
        <Piece
          art={view.art}
          aiMode={view.aiMode}
          revise={teacher ? () => revise(view) : undefined}
          close={() => setView(null)}
        />
      )}
      {creation && teacher && (
        <CreationReview sheet={creation} close={() => setCreation(null)} send={create} />
      )}
      {panel === 'contexto' && mode === 'conversa' && (
        <ChatContext
          sources={sources}
          files={attachments.files}
          removeFile={removeFile}
          change={setSources}
          school={school}
          evidence={evidence}
          pupil={pupil}
          example={() => setPanel('memoria')}
          hasPrior={!!thread}
          stale={staleSchool}
          preview={payload(question, retryTool)}
          contentPreview={
            recovery && sendMode === 'direct' ? payload(question, 'content').messages : undefined
          }
          shortPreview={recovery ? payload(question, 'short').messages : undefined}
          close={() => setPanel(null)}
        />
      )}
    </div>
  );
}
