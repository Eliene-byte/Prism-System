import ChatDialog from './ChatDialog';
import { LocalVoice } from '../output/LocalVoice';
import { ChatIcon } from './ChatIcon';

const welcome =
  'Como posso ajudar? Você pode digitar uma pergunta ou ditar o texto e conferir antes de enviar.';
export function ChatVoice({
  reply,
  dictate,
  close,
}: {
  reply?: string;
  dictate: () => void;
  close: () => void;
}) {
  return (
    <ChatDialog title="Voz e leitura" className="chat-dictation" onDismiss={close}>
      <p>
        {reply ? 'Ouça a última resposta' : 'Ouça a apresentação do chat'} com uma voz em português
        deste aparelho. A leitura não liga o microfone.
      </p>
      <div className="room-voice-controls">
        <LocalVoice text={reply || welcome} />
      </div>
      <hr />
      <button type="button" className="chat-menu-row" onClick={dictate}>
        <ChatIcon name="mic" />
        Ditar uma mensagem
      </button>
    </ChatDialog>
  );
}
