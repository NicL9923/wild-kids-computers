import type { ContrastOptionId, ContrastSound } from './musicContrasts.ts';

function noteBarY(hz: number): number {
  const clamped = Math.max(240, Math.min(540, hz));
  const t = (clamped - 240) / 300;
  return Math.round(76 - t * 52);
}

/** A sound with nothing said about it. */
function SpeakerPicture() {
  return (
    <svg className='wk-lab-sound-svg' viewBox='0 0 120 96' aria-hidden='true'>
      <path
        d='M26 38H44L66 20V76L44 58H26C22 58 20 55 20 52V44C20 41 22 38 26 38Z'
        fill='var(--wk-color-primary)'
        stroke='var(--wk-color-primary-base)'
        strokeWidth='3'
        strokeLinejoin='round'
      />
      <path
        d='M76 34C83 41 83 55 76 62M87 24C99 36 99 60 87 72'
        fill='none'
        stroke='var(--wk-color-primary-base)'
        strokeWidth='4.5'
        strokeLinecap='round'
      />
    </svg>
  );
}

/**
 * The picture on one sound card in Music Lab "Listen and compare". It shows what the sound is like,
 * which answers the question, so until `revealed` every card has the same speaker.
 */
export function SoundCardVisual({
  sound,
  part,
  revealed,
}: {
  readonly sound: ContrastSound;
  readonly part: 'first' | 'second';
  readonly revealed: boolean;
}) {
  if (!revealed) return <SpeakerPicture />;
  switch (sound.kind) {
    case 'pitch': {
      const hz = part === 'first' ? sound.firstHz : sound.secondHz;
      const otherHz = part === 'first' ? sound.secondHz : sound.firstHz;
      const isHigh = hz > otherHz;
      const y = isHigh ? 24 : 68;
      return (
        <svg className='wk-lab-sound-svg' viewBox='0 0 120 96' aria-hidden='true'>
          <g stroke='var(--wk-color-divider)' strokeWidth='2' strokeLinecap='round'>
            <line x1='16' y1='24' x2='104' y2='24' />
            <line x1='16' y1='46' x2='104' y2='46' />
            <line x1='16' y1='68' x2='104' y2='68' />
          </g>
          <rect
            x='44'
            y={y}
            width='32'
            height={84 - y}
            rx='10'
            fill={isHigh ? 'var(--wk-color-primary)' : 'var(--wk-profile-sky)'}
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3'
          />
          <circle
            cx='60'
            cy={y}
            r='12'
            fill={isHigh ? 'var(--wk-color-accent)' : 'var(--wk-color-surface)'}
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3'
          />
        </svg>
      );
    }
    case 'volume': {
      const gain = part === 'first' ? sound.firstGain : sound.secondGain;
      const other = part === 'first' ? sound.secondGain : sound.firstGain;
      const isLoud = gain > other;
      return (
        <svg className='wk-lab-sound-svg' viewBox='0 0 120 96' aria-hidden='true'>
          <circle
            cx='60'
            cy='48'
            r={isLoud ? '16' : '11'}
            fill='var(--wk-color-primary)'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3'
          />
          <circle
            cx='60'
            cy='48'
            r={isLoud ? '29' : '20'}
            fill='none'
            stroke='var(--wk-color-primary)'
            strokeWidth={isLoud ? '4' : '2.5'}
            opacity={isLoud ? '0.85' : '0.45'}
          />
          {isLoud && (
            <circle
              cx='60'
              cy='48'
              r='41'
              fill='none'
              stroke='var(--wk-color-primary)'
              strokeWidth='3.5'
              strokeDasharray='10 7'
              opacity='0.65'
            />
          )}
        </svg>
      );
    }
    case 'tempo': {
      const ms = part === 'first' ? sound.firstMs : sound.secondMs;
      const other = part === 'first' ? sound.secondMs : sound.firstMs;
      const isFast = ms < other;
      const xs = isFast ? [40, 60, 80] : [22, 60, 98];
      return (
        <svg className='wk-lab-sound-svg' viewBox='0 0 120 96' aria-hidden='true'>
          <line
            x1='14'
            y1='48'
            x2='106'
            y2='48'
            stroke='var(--wk-color-divider)'
            strokeWidth='4'
            strokeLinecap='round'
          />
          {xs.map((cx) => (
            <circle
              key={cx}
              cx={cx}
              cy='48'
              r={isFast ? '9' : '12'}
              fill={isFast ? 'var(--wk-profile-marigold)' : 'var(--wk-color-primary)'}
              stroke='var(--wk-color-text)'
              strokeWidth='2.8'
            />
          ))}
        </svg>
      );
    }
    case 'same-diff': {
      const notes = part === 'first' ? sound.firstNotes : sound.secondNotes;
      return (
        <svg className='wk-lab-sound-svg' viewBox='0 0 120 96' aria-hidden='true'>
          <g stroke='var(--wk-color-divider)' strokeWidth='2' strokeLinecap='round'>
            <line x1='16' y1='26' x2='104' y2='26' />
            <line x1='16' y1='50' x2='104' y2='50' />
            <line x1='16' y1='74' x2='104' y2='74' />
          </g>
          {notes.map((hz, index) => {
            const x = index === 0 ? 40 : 80;
            const y = noteBarY(hz);
            return (
              <g key={index}>
                <rect
                  x={x - 13}
                  y={y}
                  width='26'
                  height={84 - y}
                  rx='8'
                  fill={index === 0 ? 'var(--wk-profile-sky)' : 'var(--wk-color-primary)'}
                  stroke='var(--wk-color-primary-base)'
                  strokeWidth='2.8'
                />
                <circle
                  cx={x}
                  cy={y}
                  r='9'
                  fill='var(--wk-color-accent)'
                  stroke='var(--wk-color-primary-base)'
                  strokeWidth='2.5'
                />
              </g>
            );
          })}
        </svg>
      );
    }
    case 'instrument':
      return <SpeakerPicture />;
  }
}

/** Big, unmistakable vector pictures for every answer option in Listen and compare. */
export function ContrastOptionArt({ id }: { readonly id: ContrastOptionId }) {
  switch (id) {
    case 'higher':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <rect
            x='16'
            y='56'
            width='20'
            height='26'
            rx='6'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <rect
            x='52'
            y='24'
            width='24'
            height='58'
            rx='7'
            fill='var(--wk-color-primary)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <path
            d='M30 44L48 22M48 22H34M48 22V36'
            fill='none'
            stroke='var(--wk-color-success)'
            strokeWidth='5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'lower':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <rect
            x='16'
            y='24'
            width='24'
            height='58'
            rx='7'
            fill='var(--wk-color-primary)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <rect
            x='56'
            y='56'
            width='20'
            height='26'
            rx='6'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <path
            d='M46 28L64 50M64 50H50M64 50V36'
            fill='none'
            stroke='var(--wk-profile-poppy)'
            strokeWidth='5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'louder':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <path
            d='M14 38H28L48 20V76L28 58H14C11 58 10 56 10 53V43C10 40 11 38 14 38Z'
            fill='var(--wk-profile-marigold)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
            strokeLinejoin='round'
          />
          <path
            d='M58 35C64 41 64 55 58 61M68 25C79 36 79 60 68 71M78 16C92 31 92 65 78 80'
            fill='none'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='4.5'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'softer':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <path
            d='M24 41H35L50 28V68L35 55H24C22 55 21 53 21 51V45C21 43 22 41 24 41Z'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
            strokeLinejoin='round'
          />
          <path
            d='M60 40C65 44 65 52 60 56'
            fill='none'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='4'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'faster':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <path
            d='M12 34H30M8 48H26M12 62H30'
            stroke='var(--wk-profile-marigold)'
            strokeWidth='4.5'
            strokeLinecap='round'
          />
          <circle cx='44' cy='48' r='10' fill='var(--wk-color-primary)' stroke='var(--wk-color-text)' strokeWidth='3' />
          <circle cx='64' cy='48' r='10' fill='var(--wk-color-primary)' stroke='var(--wk-color-text)' strokeWidth='3' />
          <circle cx='84' cy='48' r='10' fill='var(--wk-color-accent)' stroke='var(--wk-color-text)' strokeWidth='3' />
        </svg>
      );
    case 'slower':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <line x1='12' y1='48' x2='84' y2='48' stroke='var(--wk-color-border)' strokeWidth='4' strokeDasharray='6 6' />
          <circle cx='20' cy='48' r='12' fill='var(--wk-profile-sky)' stroke='var(--wk-color-text)' strokeWidth='3' />
          <circle cx='76' cy='48' r='12' fill='var(--wk-profile-sky)' stroke='var(--wk-color-text)' strokeWidth='3' />
        </svg>
      );
    case 'same':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <circle cx='21' cy='48' r='14' fill='var(--wk-color-primary)' stroke='var(--wk-color-text)' strokeWidth='3' />
          <circle cx='75' cy='48' r='14' fill='var(--wk-color-primary)' stroke='var(--wk-color-text)' strokeWidth='3' />
          <path d='M42 42H54M42 54H54' stroke='var(--wk-color-text)' strokeWidth='4.5' strokeLinecap='round' />
        </svg>
      );
    case 'different':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <circle cx='20' cy='48' r='13' fill='var(--wk-color-primary)' stroke='var(--wk-color-text)' strokeWidth='3' />
          <polygon
            points='76,32 90,62 62,62'
            fill='var(--wk-profile-marigold)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
            strokeLinejoin='round'
          />
          <path
            d='M40 42H54M40 54H54M51 35L43 61'
            stroke='var(--wk-color-danger)'
            strokeWidth='4'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'drum':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <path d='M22 18L44 38M74 18L52 38' stroke='var(--wk-color-text)' strokeWidth='4' strokeLinecap='round' />
          <circle
            cx='44'
            cy='38'
            r='4.5'
            fill='var(--wk-profile-marigold)'
            stroke='var(--wk-color-text)'
            strokeWidth='2'
          />
          <circle
            cx='52'
            cy='38'
            r='4.5'
            fill='var(--wk-profile-marigold)'
            stroke='var(--wk-color-text)'
            strokeWidth='2'
          />
          <path
            d='M18 42V70C18 78 32 82 48 82C64 82 78 78 78 70V42Z'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
            strokeLinejoin='round'
          />
          <ellipse
            cx='48'
            cy='42'
            rx='30'
            ry='10'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <path
            d='M24 52L36 74L48 54L60 74L72 52'
            fill='none'
            stroke='var(--wk-color-accent)'
            strokeWidth='3.5'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'bell':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <path
            d='M48 16C34 16 26 28 26 44C26 57 20 64 16 68H80C76 64 70 57 70 44C70 28 62 16 48 16Z'
            fill='var(--wk-color-accent)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
            strokeLinejoin='round'
          />
          <circle
            cx='48'
            cy='74'
            r='7'
            fill='var(--wk-profile-marigold)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <path
            d='M14 34C10 42 10 50 14 58M82 34C86 42 86 50 82 58'
            fill='none'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3.5'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'flute':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <rect
            x='10'
            y='44'
            width='76'
            height='14'
            rx='7'
            transform='rotate(-22 48 51)'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <g fill='var(--wk-color-surface)' stroke='var(--wk-color-text)' strokeWidth='2'>
            <circle cx='34' cy='57' r='3.2' />
            <circle cx='46' cy='52' r='3.2' />
            <circle cx='58' cy='47' r='3.2' />
            <circle cx='70' cy='42' r='3.2' />
          </g>
          <path
            d='M20 26C26 18 36 18 42 26'
            fill='none'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3.5'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'piano':
      return (
        <svg className='wk-lab-option-svg' viewBox='0 0 96 96' aria-hidden='true'>
          <rect
            x='12'
            y='22'
            width='72'
            height='54'
            rx='8'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <g stroke='var(--wk-color-text)' strokeWidth='2.5'>
            <line x1='30' y1='22' x2='30' y2='76' />
            <line x1='48' y1='22' x2='48' y2='76' />
            <line x1='66' y1='22' x2='66' y2='76' />
          </g>
          <rect x='23' y='22' width='12' height='32' rx='2' fill='var(--wk-color-text)' />
          <rect x='42' y='22' width='12' height='32' rx='2' fill='var(--wk-color-text)' />
          <rect x='61' y='22' width='12' height='32' rx='2' fill='var(--wk-color-text)' />
        </svg>
      );
  }
}
