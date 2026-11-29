import type { ComponentProps } from 'react';
import Dialog from '../../components/Dialog';
import { ChatIcon } from './ChatIcon';

// Reuse native focus trapping and dismissal without loading chat glyphs in
// the school portal. The shell commands share one restrained, unbranded header.
export default function ChatDialog({
  className = '',
  ...rest
}: Omit<ComponentProps<typeof Dialog>, 'closeIcon' | 'plainHeader'>) {
  return (
    <Dialog
      {...rest}
      className={'shell-panel ' + className}
      plainHeader
      closeIcon={<ChatIcon name="close" size={20} />}
    />
  );
}
