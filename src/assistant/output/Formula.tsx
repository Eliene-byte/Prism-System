import { useRef, useEffect } from 'react';
import katex from 'katex';
export default function Formula({ value, block }: { value: string; block: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = el.current!;
    try {
      if (value.length > 512 || !('MathMLElement' in window)) throw Error();
      katex.render(value, host, {
        output: 'mathml',
        displayMode: block,
        trust: false,
        strict: 'error',
        throwOnError: true,
        maxExpand: 80,
        maxSize: 12,
        macros: {},
      });
    } catch {
      host.textContent = value;
    }
  }, [value, block]);
  return <span className={block ? 'output-math block' : 'output-math'} ref={el} />;
}
