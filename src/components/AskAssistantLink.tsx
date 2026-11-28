import { areaHref } from '../navigation';
import { Icon } from './Marks';

export function AskAssistantLink() {
  return (
    <a className="btn ask-assistant" href={areaHref('assistente')}>
      <Icon name="spark" size={16} /> Perguntar à IA
    </a>
  );
}
