import { useState } from 'react';
import { exampleCopy } from './example';
import Reader from './Reader';

export default function ReaderSample({ close }: { close: () => void }) {
  const [copy] = useState(exampleCopy);
  return <Reader copy={copy} sample close={close} />;
}
