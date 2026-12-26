/**
 * Original picture-book SVGs for In and out: microphone, printer, touch screen, warm-up input
 * pictures (key press, play button, print picture button), and clear direction diagrams for Goes
 * in, Comes out, and Does both. Existing parts reuse PartArt directly.
 */
import { PartArt } from '../parts-of-a-computer/ComputerArt.tsx';
import type { IoPartId, WarmupKind } from './level.ts';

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
      <rect x='34' y='12' width='52' height='28' rx='4' fill='#ffffff' stroke={INK} strokeWidth='4.5' />
      <rect x='14' y='36' width='92' height='46' rx='12' fill='#c9d2dc' stroke={INK} strokeWidth='5' />
      <circle cx='90' cy='52' r='5' fill='#2f7a45' />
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

/** Input pictures for the three warm-up rounds, each matching its spoken line. */
export function WarmupInputArt({ kind }: { readonly kind: WarmupKind }) {
  switch (kind) {
    case 'key':
      return (
        <svg viewBox='0 0 128 110' aria-hidden='true'>
          {/* Keyboard base */}
          <rect x='8' y='24' width='112' height='74' rx='14' fill='#c9d2dc' stroke={INK} strokeWidth='5' />
          <rect x='18' y='34' width='22' height='18' rx='4' fill='#fbfcfd' stroke='#7a8796' strokeWidth='2.5' />
          <rect x='88' y='34' width='22' height='18' rx='4' fill='#fbfcfd' stroke='#7a8796' strokeWidth='2.5' />
          <rect x='18' y='60' width='22' height='18' rx='4' fill='#fbfcfd' stroke='#7a8796' strokeWidth='2.5' />
          <rect x='88' y='60' width='22' height='18' rx='4' fill='#fbfcfd' stroke='#7a8796' strokeWidth='2.5' />
          <rect x='34' y='84' width='60' height='8' rx='3' fill='#fbfcfd' stroke='#7a8796' strokeWidth='2' />
          {/* Highlighted key A being pressed */}
          <rect x='43' y='16' width='42' height='46' rx='9' fill='#f5c542' stroke={INK} strokeWidth='4.5' />
          <path
            d='M55 48 L64 26 L73 48 M58 41 H70'
            fill='none'
            stroke={INK}
            strokeWidth='4.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'song':
      return (
        <svg viewBox='0 0 128 110' aria-hidden='true'>
          {/* Friendly Play button with a music note badge */}
          <circle cx='58' cy='58' r='42' fill='#2c5fae' stroke={INK} strokeWidth='5' />
          <path d='M48 38 L82 58 L48 78 Z' fill='#ffffff' stroke={INK} strokeWidth='4' strokeLinejoin='round' />
          <circle cx='100' cy='28' r='18' fill='#f5c542' stroke={INK} strokeWidth='4' />
          <path
            d='M96 34 V20 L108 17 V31'
            fill='none'
            stroke={INK}
            strokeWidth='3.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
          <circle cx='93' cy='34' r='4' fill={INK} />
          <circle cx='105' cy='31' r='4' fill={INK} />
        </svg>
      );
    case 'print':
      return (
        <svg viewBox='0 0 128 110' aria-hidden='true'>
          {/* A picture page with a sunny hill and a print arrow badge */}
          <rect x='22' y='10' width='68' height='84' rx='8' fill='#ffffff' stroke={INK} strokeWidth='5' />
          <rect x='30' y='20' width='52' height='48' rx='4' fill='#9fd3f5' stroke={INK} strokeWidth='3' />
          <path d='M30 56 Q46 38 62 52 T82 48 V68 H30 Z' fill='#7cc46e' />
          <circle cx='68' cy='32' r='7' fill='#ffd54a' />
          <path d='M34 78 H76' stroke='#7a8796' strokeWidth='4' strokeLinecap='round' />
          {/* Print button badge */}
          <rect x='64' y='52' width='54' height='46' rx='10' fill='#2f7a45' stroke={INK} strokeWidth='4.5' />
          <rect x='76' y='59' width='30' height='10' rx='2' fill='#ffffff' />
          <rect x='72' y='67' width='38' height='16' rx='4' fill='#e8f0f6' stroke={INK} strokeWidth='2.5' />
          <rect x='78' y='78' width='26' height='13' rx='2' fill='#ffffff' stroke={INK} strokeWidth='2' />
        </svg>
      );
    default:
      return kind satisfies never;
  }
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

/** Bold, unmistakable direction diagrams so each bin reads differently even without text. */
export function DirectionArrow({ direction }: { readonly direction: 'in' | 'out' | 'both' }) {
  if (direction === 'in') {
    return (
      <svg className='io-bin-arrow' viewBox='0 0 180 76' aria-hidden='true'>
        {/* Big blue arrow on the left entering the computer on the right */}
        <path
          d='M10 27 H56 V10 L96 38 L56 66 V49 H10 Z'
          fill='#2c5fae'
          stroke={INK}
          strokeWidth='4'
          strokeLinejoin='round'
        />
        <rect x='104' y='10' width='66' height='56' rx='10' fill='#38424f' stroke={INK} strokeWidth='4.5' />
        <rect x='112' y='18' width='50' height='40' rx='5' fill='#9fd3f5' />
      </svg>
    );
  }
  if (direction === 'out') {
    return (
      <svg className='io-bin-arrow' viewBox='0 0 180 76' aria-hidden='true'>
        {/* Computer on the left with a big green arrow coming out to the right */}
        <rect x='10' y='10' width='66' height='56' rx='10' fill='#38424f' stroke={INK} strokeWidth='4.5' />
        <rect x='18' y='18' width='50' height='40' rx='5' fill='#9fd3f5' />
        <path
          d='M84 27 H130 V10 L170 38 L130 66 V49 H84 Z'
          fill='#2f7a45'
          stroke={INK}
          strokeWidth='4'
          strokeLinejoin='round'
        />
      </svg>
    );
  }
  return (
    <svg className='io-bin-arrow' viewBox='0 0 180 76' aria-hidden='true'>
      {/* Two clearly separate arrows: blue going IN on the left, green coming OUT on the right */}
      <path
        d='M6 28 H32 V14 L58 38 L32 62 V48 H6 Z'
        fill='#2c5fae'
        stroke={INK}
        strokeWidth='3.5'
        strokeLinejoin='round'
      />
      <rect x='62' y='10' width='56' height='56' rx='10' fill='#38424f' stroke={INK} strokeWidth='4.5' />
      <rect x='70' y='18' width='40' height='40' rx='5' fill='#9fd3f5' />
      <path
        d='M122 28 H148 V14 L174 38 L148 62 V48 H122 Z'
        fill='#2f7a45'
        stroke={INK}
        strokeWidth='3.5'
        strokeLinejoin='round'
      />
    </svg>
  );
}

export function FlowArrow() {
  return (
    <svg className='io-arrow' viewBox='0 0 48 34' aria-hidden='true'>
      <path
        d='M4 17 H40 M26 5 L42 17 L26 29'
        fill='none'
        stroke='currentColor'
        strokeWidth='5.5'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

export function QuestionMark() {
  return (
    <svg className='io-question' viewBox='0 0 44 56' aria-hidden='true'>
      <path
        d='M10 18 C10 7 34 7 34 19 C34 28 22 28 22 37'
        fill='none'
        stroke='currentColor'
        strokeWidth='6.5'
        strokeLinecap='round'
      />
      <circle cx='22' cy='48' r='4.5' fill='currentColor' />
    </svg>
  );
}
