// MIT glyph geometry and notice live together in the local, fingerprinted sprite.
// Vite emits it as one public asset; the offline pack includes it as well.
import glyphs from './glyphs.svg';
export type ChatGlyph =
  | 'close'
  | 'compose'
  | 'sidebar'
  | 'mobileMenu'
  | 'search'
  | 'plus'
  | 'up'
  | 'stop'
  | 'mic'
  | 'voice'
  | 'globe'
  | 'down'
  | 'copy'
  | 'book'
  | 'trash'
  | 'talk'
  | 'grid'
  | 'back'
  | 'file'
  | 'check'
  | 'compass'
  | 'calendar'
  | 'spark'
  | 'pencil'
  | 'play'
  | 'lamp'
  | 'context'
  | 'arrow'
  | 'user'
  | 'layers'
  | 'attach'
  | 'folders'
  | 'lock';
export function ChatIcon({
  name,
  size = 20,
  className,
}: {
  name: ChatGlyph;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <use href={`${glyphs}#${name}`} />
    </svg>
  );
}
