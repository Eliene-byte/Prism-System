import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Icon, PrismMark } from './Marks';

export default function Dialog({
  children,
  onDismiss,
  title,
  describedBy,
  className = '',
  plainHeader = false,
  closeIcon,
  style,
}: {
  children: ReactNode;
  onDismiss: () => void;
  title: string;
  describedBy?: string;
  className?: string;
  plainHeader?: boolean;
  closeIcon?: ReactNode;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const originalOverflow = document.body.style.overflow;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = originalOverflow;
      trigger?.focus({ preventScroll: true });
    };
  }, []);
  // Applies after showModal(), including when a drawer becomes a confirmation in place.
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-dialog-focus]')?.focus({ preventScroll: true });
  }, [title]);
  return (
    <dialog
      ref={ref}
      style={style}
      className={`dialog ${className}`}
      aria-label={title}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-top">
          <span>
            {!plainHeader && (
              <>
                <PrismMark /> Sistema Prisma <i>/</i>
              </>
            )}{' '}
            {title}
          </span>
          <button
            className="icon-button close-button"
            type="button"
            aria-label="Fechar janela"
            onClick={onDismiss}
          >
            {closeIcon ?? <Icon name="close" size={19} />}
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
