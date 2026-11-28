import Dialog from '../../components/Dialog';
import { Icon } from '../../components/Marks';
import { salesSampleUrl } from './content';
import type { OutputChoice } from './folio';

export function OutputSettings({
  choice,
  change,
  example,
  close,
}: {
  choice: OutputChoice;
  change: (o: 'direct' | 'content' | 'page') => void;
  example: () => void;
  close: () => void;
}) {
  return (
    <Dialog className="ai-review output-settings" title="Saída da mensagem" onDismiss={close}>
      <p className="ai-label">
        <Icon name="notes" size={16} /> FORMATO DA RESPOSTA
      </p>
      <h2>Como você quer receber a resposta?</h2>
      <p>
        {typeof choice === 'object'
          ? `Está preparada a parte ${choice.part + 1}. Trocar de saída não apaga a parte anterior.`
          : 'A escolha vale para o próximo envio.'}{' '}
        Seu rascunho fica como está.
      </p>
      <div className="output-choices">
        <button type="button" aria-pressed={choice === 'direct'} onClick={() => change('direct')}>
          <Icon name="talk" size={21} />
          <span>
            <b>Resposta direta</b>
            <small>Converse normalmente. A IA pode entregar texto, código ou uma interface.</small>
          </span>
        </button>
        <button type="button" aria-pressed={choice === 'content'} onClick={() => change('content')}>
          <Icon name="notes" size={21} />
          <span>
            <b>Texto ou arquivo</b>
            <small>
              Receba texto, código ou dados para copiar e baixar. Sem miniapp nem pesquisa na web.
            </small>
          </span>
        </button>
        <button type="button" aria-pressed={choice === 'page'} onClick={() => change('page')}>
          <Icon name="books" size={21} />
          <span>
            <b>Iniciar caderno em partes</b>
            <small>
              Desenvolva um assunto por etapas. Cada envio pede uma parte completa, sem pesquisa na
              web.
            </small>
          </span>
        </button>
      </div>
      <p>
        Depois de uma parte, use <b>Preparar próxima parte</b>. Confira em Contexto o pedido
        inicial, os últimos títulos e o final anterior. Só o botão de enviar ou a tecla Enter faz
        outro pedido à IA.
      </p>
      <p>
        <a href={salesSampleUrl} target="_blank" rel="noopener noreferrer">
          Ver página de vendas em HTML
        </a>{' '}
        · Exemplo pronto, sem IA (abre em outra aba).
      </p>
      <button type="button" className="text-link" onClick={example}>
        Experimentar o leitor sem IA <Icon name="arrow" size={15} />
      </button>
    </Dialog>
  );
}
