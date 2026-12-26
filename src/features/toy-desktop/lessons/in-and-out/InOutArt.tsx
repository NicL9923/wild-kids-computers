/**
 * Original picture-book SVGs for the three parts added by In and out (microphone, printer, and
 * touch screen), matching parts-of-a-computer's thick ink outline style. Existing parts reuse
 * PartArt directly.
 */
import { PartArt } from '../parts-of-a-computer/ComputerArt.tsx';
import type { IoPartId } from './level.ts';

const INK = '#1f2b3a';

function MicrophoneArt() {
  return (
    <svg viewBox='0 0 120 120' aria-hidden='true'>
      <rect x='42' y='16' width='36' height='54' rx='18' fill='#5b6878' stroke={INK} strokeWidth='5' />
      <path d='M44 34 H76 M44 46 H76 M44 58 H76' stroke='#2a333e' strokeWidth='3.5' strokeLinecap='round' />
      <path d='M28 52 A32 32 0 0 0 92 52' fill='none' stroke={INK} strokeWidth='5.5' strokeLinecap='round' />
      <path d='M60 84 V104 M40 104 H80' stroke={INK} strokeWidth='6' strokeLinecap='round' />
    </svg>
  );
}

function PrinterArt() {
  return (
    <svg viewBox='0 0 120 120' aria-hidden='true'>
      {/* Paper tray on top */}
      <rect x='34' y='12' width='52' height='28' rx='4' fill='#ffffff' stroke={INK} strokeWidth='4.5' />
      {/* Printer body */}
      <rect x='14' y='36' width='92' height='46' rx='12' fill='#c9d2dc' stroke={INK} strokeWidth='5' />
      <circle cx='90' cy='52' r='5' fill='#2f7a45' />
      {/* Paper coming out */}
      <rect x='32' y='66' width='56' height='42' rx='4' fill='#ffffff' stroke={INK} strokeWidth='4.5' />
      <path d='M42 78 H78 M42 88 H74 M42 98 H64' stroke='#7a8796' strokeWidth='3.5' strokeLinecap='round' />
    </svg>
  );
}

function TouchScreenArt() {
  return (
    <svg viewBox='0 0 120 120' aria-hidden='true'>
      <rect x='16' y='14' width='88' height='92' rx='16' fill='#38424f' stroke={INK} strokeWidth='5' />
      <rect x='26' y='24' width='68' height='72' rx='8' fill='#9fd3f5' />
      <circle cx='56' cy='52' r='14' fill='none' stroke='#f5c542' strokeWidth='4.5' />
      {/* Friendly tap pointer finger */}
      <path
        d='M56 52 V82 C56 90 70 92 76 84 L80 68 C80 62 72 60 68 65 L64 68 V52 C64 46 56 46 56 52 Z'
        fill='#fbfcfd'
        stroke={INK}
        strokeWidth='4'
        strokeLinejoin='round'
      />
    </svg>
  );
}

export function IoPartArt({ part }: { readonly part: IoPartId }) {
  switch (part) {
    case 'microphone':
      return <MicrophoneArt />;
    case 'printer':
      return <PrinterArt />;
    case 'touch-screen':
      return <TouchScreenArt />;
    case 'keyboard':
    case 'mouse':
    case 'camera':
    case 'screen':
    case 'speaker':
      return <PartArt part={part} scene='desktop' />;
    default:
      return part satisfies never;
  }
}

export function DirectionArrow({ direction }: { readonly direction: 'in' | 'out' | 'both' }) {
  return (
    <svg className='io-bin-arrow' viewBox='0 0 64 40' aria-hidden='true'>
      <rect x='24' y='6' width='32' height='28' rx='6' fill='#38424f' stroke={INK} strokeWidth='3.5' />
      <rect x='29' y='11' width='22' height='18' rx='3' fill='#9fd3f5' />
      {direction === 'in' && (
        <path
          d='M4 20 H34 M26 12 L35 20 L26 28'
          fill='none'
          stroke='#2c5fae'
          strokeWidth='5'
          strokeLinecap='round'
          strokeLinejoin='round'
        />
      )}
      {direction === 'out' && (
        <path
          d='M34 20 H6 M14 12 L5 20 L14 28'
          fill='none'
          stroke='#2f7a45'
          strokeWidth='5'
          strokeLinecap='round'
          strokeLinejoin='round'
        />
      )}
      {direction === 'both' && (
        <path
          d='M6 20 H36 M14 12 L5 20 L14 28 M28 12 L37 20 L28 28'
          fill='none'
          stroke='#6b2d8f'
          strokeWidth='4.5'
          strokeLinecap='round'
          strokeLinejoin='round'
        />
      )}
    </svg>
  );
}

export function FlowArrow() {
  return (
    <svg className='io-arrow' viewBox='0 0 36 28' width='36' height='28' aria-hidden='true'>
      <path
        d='M4 14 H30 M20 5 L31 14 L20 23'
        fill='none'
        stroke='currentColor'
        strokeWidth='4.5'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

export function QuestionMark() {
  return (
    <svg className='io-question' viewBox='0 0 36 44' width='36' height='44' aria-hidden='true'>
      <path
        d='M9 14 C9 7 27 7 27 15 C27 22 18 22 18 29'
        fill='none'
        stroke='currentColor'
        strokeWidth='5'
        strokeLinecap='round'
      />
      <circle cx='18' cy='38' r='3.5' fill='currentColor' />
    </svg>
  );
}
