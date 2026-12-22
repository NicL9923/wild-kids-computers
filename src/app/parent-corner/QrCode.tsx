import { useMemo } from 'react';
import { qrCode } from '../../core/qr/qrCode.ts';

/** The light border a scanner needs around the symbol, in modules. */
const QUIET = 4;

/** A QR code drawn as one path, dark on white whatever the page looks like, so it scans. */
export function QrCode({ text, label }: { text: string; label: string }) {
  const matrix = useMemo(() => qrCode(text), [text]);
  const side = matrix.length + QUIET * 2;
  const path = matrix
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + QUIET} ${y + QUIET}h1v1h-1z` : '')))
    .join('');
  return (
    <svg className='wk-parent-qr' viewBox={`0 0 ${side} ${side}`} role='img' aria-label={label}>
      <rect width={side} height={side} fill='#ffffff' />
      <path d={path} fill='#000000' />
    </svg>
  );
}
