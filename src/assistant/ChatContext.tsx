import { useEffect, useState } from 'react';
import Dialog from '../components/Dialog';
import { Icon } from '../components/Marks';
import type { Evidence, SchoolEvidence } from '../trail/evidence';
import type { DraftFile } from './attachments/useDraftFiles';
import { stamp, type chatMessages } from './chat';
import { chatTasks } from './chatTask';
import type { AIMessage } from './provider';
import './review.css';

// These are compose-time choices, not profile preferences. Capture only the
// selected projections; never write a school or device summary to storage.
export type ChatSources = {
  device: Omit<Evidence, 'escola'> | null;
  school: { record: SchoolEvidence; key: string } | null;
  history: boolean;
  recall: boolean;
};
export const conversationOnly: ChatSources = {
  device: null,
  school: null,
  history: true,
  recall: true,
};

export function ChatContext({
  sources,
  files,
  removeFile,
  change,
  school,
  evidence,
  pupil,
  hasPrior,
  stale,
  preview,
  shortPreview,
  contentPreview,
  example,
  close,
}: {
  sources: ChatSources;
  files: DraftFile[];
  removeFile: (id: string) => void;
  change: (next: ChatSources) => void;
  school: SchoolEvidence | null;
  evidence: Evidence;
  pupil: boolean;
  hasPrior: boolean;
  stale: boolean;
  preview: ReturnType<typeof chatMessages>;
  shortPreview?: AIMessage[];
  contentPreview?: AIMessage[];
  example: () => void;
  close: () => void;
}) {
  const [signed, setSigned] = useState<{ record: SchoolEvidence; key: string } | null>(null);
  useEffect(() => {
    if (!school) return;
    let live = true;
    void stamp(school)
      .then((key) => {
        if (live) setSigned({ record: school, key });
      })
      .catch(() => {
        if (live) setSigned({ record: school, key: '' });
      });
    return () => {
      live = false;
    };
  }, [school]);
  const available = signed?.record === school && signed.key ? signed : null;
  return (
    <Dialog className="ai-review" title="Contexto da mensagem" onDismiss={close}>
      <p className="ai-label">
        <Icon name="shield" size={15} /> COMPARTILHAMENTO OPCIONAL
      </p>
      <h2>O que acompanha a sua pergunta?</h2>
      <p>
        Quando você envia uma mensagem, a AI Horde recebe o texto e seu endereço de internet. Essa
        rede usa computadores de voluntários. Evite nomes, contatos e informações sigilosas. Abrir
        estas opções não envia nada.
      </p>
      <fieldset>
        <legend>Registros só para o próximo envio</legend>
        <label className="ai-check">
          <input
            type="checkbox"
            checked={!!sources.device}
            onChange={(e) =>
              change({
                ...sources,
                device: e.target.checked
                  ? {
                      cadernos: evidence.cadernos,
                      atlas: evidence.atlas,
                      montagens: evidence.montagens,
                    }
                  : null,
              })
            }
          />{' '}
          Incluir meu estudo no aparelho ({evidence.cadernos.length} cadernos,{' '}
          {evidence.atlas.length} habilidades e {evidence.montagens.length} montagens).
        </label>
        {(school || sources.school) && (
          <label className="ai-check">
            <input
              type="checkbox"
              disabled={!available && !sources.school}
              checked={!!sources.school}
              onChange={(e) => change({ ...sources, school: e.target.checked ? available : null })}
            />{' '}
            Incluir meu histórico escolar de todos os períodos: participação, pontos devolvidos,
            treinos e organizador.
          </label>
        )}
        {pupil && !school && (
          <p>Os registros escolares estão indisponíveis. Você ainda pode conversar sem eles.</p>
        )}
        {signed?.record === school && !signed.key && (
          <p>Não foi possível verificar os registros escolares neste navegador.</p>
        )}
        {stale && (
          <p role="status">
            O histórico escolar mudou. Desmarque essa fonte ou selecione-a novamente para usar os
            dados atuais.
          </p>
        )}
      </fieldset>
      {files.map((f) => (
        <fieldset key={f.id}>
          <legend>Trecho de arquivo neste envio</legend>
          <p>
            O nome {f.name} fica no aparelho.{' '}
            {f.status === 'ready'
              ? 'Apenas o texto abaixo acompanha a pergunta à AI Horde.'
              : 'Este arquivo ainda não está pronto para enviar.'}
          </p>
          {f.status === 'ready' && <pre className="excerpt-inspect">{f.text}</pre>}
          <button type="button" className="text-link" onClick={() => removeFile(f.id)}>
            Remover trecho de arquivo
          </button>
        </fieldset>
      ))}
      {hasPrior && (
        <fieldset>
          <legend>Continuidade só para o próximo envio</legend>
          <label className="ai-check">
            <input
              type="checkbox"
              checked={sources.history}
              onChange={(e) => change({ ...sources, history: e.target.checked })}
            />{' '}
            Incluir mensagens recentes desta conversa.
          </label>
          <label className="ai-check">
            <input
              type="checkbox"
              disabled={!sources.history}
              checked={sources.history && sources.recall}
              onChange={(e) => change({ ...sources, recall: e.target.checked })}
            />{' '}
            Recuperar trechos de trocas mais antigas.
          </label>
          {preview.issue ? (
            <p role="status">{preview.issue}</p>
          ) : preview.parent ? (
            <p>
              <b>Retomada da parte {preview.parent.folio.part}.</b> Vão o pedido inicial, até seis
              títulos e os últimos 720 caracteres da parte anterior, além da sua orientação. Veja o
              conteúdo em “Ver as mensagens de base”. O restante do caderno não será enviado.
            </p>
          ) : (
            <p>
              {preview.pairs === 0
                ? preview.recalled.length
                  ? 'Nenhuma troca recente completa.'
                  : 'Nenhuma troca anterior no envio.'
                : preview.pairs === 1
                  ? 'Uma troca anterior no envio.'
                  : `${preview.pairs} trocas anteriores no envio.`}{' '}
              {preview.recalled.length
                ? `Memória selecionada: ${preview.recalled.map((n) => `troca ${n}`).join(', ')}.`
                : 'Nenhum trecho antigo selecionado.'}
            </p>
          )}
          {!stale && preview.selected.length > 0 && (
            <details className="ai-inspect">
              <summary>Ler os trechos recuperados</summary>
              {preview.selected.map((p) => (
                <div className="memory-entry" key={p.n}>
                  <b>Troca {p.n}</b>
                  <p>Você: {p.ask}</p>
                  <p>Prisma: {p.reply}</p>
                </div>
              ))}
            </details>
          )}
          {preview.page && (preview.parent || preview.issue) ? (
            <p>
              O ponto de retomada é necessário para continuar este caderno. Para escrever sem ele,
              escolha outra saída.
            </p>
          ) : (
            <p>
              O histórico continua na tela ao alternar entre Chat e Estudo. Para o envio, a busca
              usa só trocas desta conversa no mesmo modo, com fontes autorizadas. Desmarque a
              primeira opção para enviar sem histórico. Se o modelo tiver pouco espaço, pode receber
              menos trocas que as da prévia.
              {preview.page && ' No caderno, parte da janela é reservada para a resposta longa.'}
            </p>
          )}
        </fieldset>
      )}
      <button type="button" className="text-link" onClick={example}>
        Experimentar a memória com um exemplo fictício <Icon name="arrow" size={14} />
      </button>
      <section className="web-disclosure" aria-label="Consulta a fontes públicas">
        <h3>
          <Icon name="globe" size={16} /> Pesquisa na web
        </h3>
        {preview.plan.query ? (
          <>
            <p>
              Se faltar um fato ou você pedir fontes, a busca usa apenas termos desta pergunta. O
              histórico nunca vai aos sites de pesquisa.
            </p>
            <p>
              <b>Wikipédia:</b> {preview.plan.query}
              {preview.plan.ibge && (
                <>
                  <br />
                  <b>Agência IBGE Notícias:</b> {preview.plan.ibge}
                </>
              )}
            </p>
            <p>
              Se a primeira resposta indicar incerteza, pode haver um segundo pedido à IA, agora com
              até três trechos públicos. Os sites consultados também recebem seu endereço de
              internet.
            </p>
          </>
        ) : (
          <p>
            {preview.plan.pause === 'desligada'
              ? 'Desligada para esta mensagem.'
              : preview.plan.pause === 'privada'
                ? 'Pausada para não pesquisar dados pessoais, registros ou trechos de arquivo.'
                : 'Escreva um tema público para ver os termos que poderão ser pesquisados.'}
          </p>
        )}
      </section>
      {preview.passage && (
        <details className="ai-inspect">
          <summary>Trecho do material Prisma neste envio</summary>
          <p>{preview.passage}</p>
        </details>
      )}
      {preview.task && (
        <p>
          <b>Seleção para esta pergunta:</b> {chatTasks[preview.task].label}. Ao enviar, o Prisma
          compara os modelos disponíveis pelo espaço e pelos recursos que o pedido exige.
        </p>
      )}
      {preview.contentOnly && (
        <p>
          <b>Texto ou arquivo.</b> O modelo recebe o pedido sem ferramentas. O conteúdo pode ser
          lido, copiado e baixado; código recebido não roda no Prisma.
        </p>
      )}
      {preview.interfaces && (
        <p>
          <b>Interface na conversa.</b> Quando o modelo comporta ferramentas ou JSON, pode criar um
          recurso interativo aqui ou responder em prosa. O contrato de formato não acrescenta dados
          da pessoa ao envio. Ajustes, respostas de formulários e código de interfaces anteriores
          não acompanham a conversa.
        </p>
      )}
      {!stale && (
        <>
          <details className="ai-inspect">
            <summary>Ver as mensagens de base</summary>
            <pre tabIndex={0} role="region" aria-label="Mensagens do envio à IA">
              {JSON.stringify(preview.messages, null, 2)}
            </pre>
          </details>
          {contentPreview && (
            <details className="ai-inspect">
              <summary>Ver a base de Gerar como texto ou arquivo</summary>
              <pre tabIndex={0} role="region" aria-label="Mensagens da tentativa sem interface">
                {JSON.stringify(contentPreview, null, 2)}
              </pre>
            </details>
          )}
          {shortPreview && (
            <details className="ai-inspect">
              <summary>Ver a base da tentativa curta</summary>
              <pre tabIndex={0} role="region" aria-label="Mensagens da tentativa curta">
                {JSON.stringify(shortPreview, null, 2)}
              </pre>
            </details>
          )}
        </>
      )}
      <p>A pergunta e a resposta concluída ficam no histórico deste perfil, nesta aba.</p>
      <div className="ai-review-actions">
        <button type="button" className="ai-secondary" onClick={close}>
          Voltar à mensagem
        </button>
      </div>
    </Dialog>
  );
}
