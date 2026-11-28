import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { Icon } from '../components/Marks';
import { useScopedRecord } from '../useScopedRecord';
import { aiModes, readAIMode, type AIMode } from './aiMode';
import './choice.css';

const Choice = createContext<{
  mode: AIMode;
  persistent: boolean;
  choose: (v: AIMode) => void;
} | null>(null);
export function AISettings({ scope, children }: { scope: string; children: ReactNode }) {
  const [drafts] = useState(() => new Map<string, unknown>());
  const store = useScopedRecord(
    drafts,
    `sistema-prisma:ia:modo:v1:${scope}`,
    'localStorage',
    readAIMode,
  );
  return (
    <Choice.Provider
      value={{
        mode: store.value,
        persistent: store.persistent,
        choose: (v) => store.update(() => v),
      }}
    >
      {children}
    </Choice.Provider>
  );
}
export function useAIChoice() {
  const choice = useContext(Choice);
  if (!choice) throw Error('Preferência de IA fora do perfil atual.');
  return choice;
}
export function AIChooser({ disabled = false }: { disabled?: boolean }) {
  const { mode, choose, persistent } = useAIChoice(),
    help = useId();
  return (
    <div className="ai-choice">
      <label>
        <span>
          <Icon name="spark" size={14} /> Modo de IA
        </span>
        <select
          value={mode}
          onChange={(e) => choose(readAIMode(e.target.value))}
          aria-describedby={help}
          disabled={disabled}
        >
          {Object.entries(aiModes).map(([id, v]) => (
            <option key={id} value={id}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <small id={help}>
        {aiModes[mode].hint}
        {!persistent && ' Escolha válida só nesta sessão.'}
      </small>
    </div>
  );
}
