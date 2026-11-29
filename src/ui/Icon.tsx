import type { CSSProperties } from 'react';
// MIT glyph geometry and notice live together in the local, fingerprinted sprite.
// Vite emits it as one public asset; the offline pack includes it as well.
import glyphs from './glyphs.svg';
export type Glyph =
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
  | 'lock'
  | 'tune'
  | 'speaker'
  | 'pause'
  | 'shield'
  | 'school'
  | 'flask'
  | 'map'
  | 'sprout'
  | 'flag'
  | 'books'
  | 'practice'
  | 'notes'
  | 'cap'
  | 'target'
  | 'chart'
  | 'sun'
  | 'diagonal'
  | 'forward'
  | 'replay'
  | 'left'
  | 'right'
  | 'feather'
  | 'minus'
  | 'bookmark'
  | 'saved'
  | 'clock'
  | 'download'
  | 'monitor';
export function Icon({
  name,
  size = 20,
  className,
  style,
}: {
  name: Glyph;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      style={style}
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
