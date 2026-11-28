import { useMemo, useState } from 'react';
import Dialog from '../../components/Dialog';
import { Icon } from '../../components/Marks';
import { appendTurn, firstPageTurn, turnCount, type Thread } from './archive';
import { historyPacket } from './history';

// Only mounted on request. Exercise the actual archive and retrieval pipeline
// without reading a real thread, saving a question, or contacting a provider.
function notebook() {
  let thread: Thread = { id: 'caderno-ficticio', turns: [] };
  const milestones: Record<number, [string, string]> = {
    7: [
      'Guarde a decisão: batizamos o relógio de sol de Girassol.',
      'O nome escolhido para a peça é Girassol.',
    ],
    24: [
      'Nosso orçamento para a mostra é de 45 reais.',
      'Podemos aproveitar o papelão e reservar o dinheiro para a base.',
    ],
    87: [
      'Combinamos o prazo da montagem para quinta-feira.',
      'Vamos conferir as marcações antes da montagem.',
    ],
    253: [
      'Correção do prazo: a montagem passou para sexta-feira.',
      'Sexta-feira substitui a data anterior.',
    ],
  };
  for (let i = 1; i <= 320; i++) {
    const [ask, reply] = milestones[i] ?? [
      `Observação ${i}: risquei outra sombra no papel.`,
      'Compare a direção e o comprimento com a marca anterior.',
    ];
    thread = appendTurn(thread, {
      kind: 'livre',
      aiMode: 'auto',
      ask,
      reply,
      device: false,
      schoolStamp: '',
    });
  }
  return thread;
}
const prompts = [
  ['Nome da peça', 'Qual foi o nome escolhido?'],
  ['Orçamento', 'Quanto podemos gastar?'],
  ['Prazo corrigido', 'Quando é o prazo da montagem?'],
] as const;
export default function MemorySample({ close }: { close: () => void }) {
  const [t] = useState(notebook),
    [ask, search] = useState<string>(prompts[0][1]),
    [draft, write] = useState(ask);
  const m = t.memory!;
  const packet = useMemo(
    () =>
      historyPacket(ask, t.turns, m, { kind: 'livre', device: false, schoolStamp: '' }, 6200, true),
    [ask, t, m],
  );
  return (
    <Dialog title="Memória da conversa" className="ai-review memory-sample" onDismiss={close}>
      <p className="ai-label">
        <Icon name="books" size={16} /> CADERNO FICTÍCIO · SEM ENVIO
      </p>
      <h2>O que ficou do primeiro combinado?</h2>
      <p>
        Uma turma montou um relógio de sol ao longo de <b>{turnCount(t)} trocas fictícias</b>.
        Procure um detalhe do projeto: a busca usa a mesma memória do chat, sem ler suas conversas
        nem chamar a IA.
      </p>
      <dl className="memory-ledger">
        <div>
          <dt>Em trechos</dt>
          <dd>{firstPageTurn(m) - 1}</dd>
        </div>
        <div>
          <dt>Comprimidas</dt>
          <dd>{m.folded - firstPageTurn(m) + 1}</dd>
        </div>
        <div>
          <dt>Recentes</dt>
          <dd>{t.turns.length}</dd>
        </div>
      </dl>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) search(draft.trim());
        }}
      >
        <label htmlFor="sample-memory-query">Pergunta para o caderno</label>
        <div className="memory-query">
          <input
            id="sample-memory-query"
            value={draft}
            maxLength={200}
            onChange={(e) => write(e.target.value)}
          />
          <button type="submit" className="ai-primary" disabled={!draft.trim()}>
            Buscar
          </button>
        </div>
        <div className="memory-presets">
          {prompts.map(([label, value]) => (
            <button
              type="button"
              key={label}
              onClick={() => {
                write(value);
                search(value);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </form>
      <section className="memory-result" aria-label="Seleção local">
        <h3 aria-live="polite" aria-atomic="true">
          {packet.selected.length === 1
            ? '1 trecho recuperado'
            : `${packet.selected.length} trechos recuperados`}
        </h3>
        {packet.selected.map((p) => (
          <div className="memory-entry" key={p.n}>
            <small>Troca {p.n}</small>
            <p>
              <b>Você · </b>
              {p.ask}
            </p>
            <p>
              <b>Prisma · </b>
              {p.reply}
            </p>
          </div>
        ))}
        <p>
          Além desses trechos, caberiam {packet.pairs} trocas recentes inteiras. O restante do
          caderno não acompanharia a pergunta.
        </p>
      </section>
      <div className="ai-review-actions">
        <button className="ai-secondary" type="button" onClick={close}>
          Fechar exemplo
        </button>
      </div>
    </Dialog>
  );
}
