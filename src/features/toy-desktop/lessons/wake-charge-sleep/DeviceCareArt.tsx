/**
 * Original picture-book SVGs for Wake, charge, and sleep: a friendly laptop and tablet that wake
 * up, charge with a plug and socket, and close or shut down.
 */
const INK = '#1f2b3a';

export type CarePhase = 'asleep' | 'charge' | 'finish' | 'done';

/** Draws individual rows of keys on the laptop keyboard deck so children press the real keys. */
function LaptopKeys({ lit }: { readonly lit: boolean }) {
  const rows = [
    { y: 192, x0: 94, step: 23.5, count: 10, w: 19, h: 12 },
    { y: 208, x0: 88, step: 24.5, count: 10, w: 20, h: 12 },
    { y: 224, x0: 132, step: 156, count: 1, w: 156, h: 12 },
  ];
  return (
    <g>
      {rows.map((row) =>
        Array.from({ length: row.count }, (_, index) => (
          <rect
            key={`${String(row.y)}-${String(index)}`}
            x={row.x0 + index * row.step}
            y={row.y}
            width={row.w}
            height={row.h}
            rx='3'
            fill={lit ? '#fff3c4' : '#fbfcfd'}
            stroke={lit ? '#d99100' : '#7a8796'}
            strokeWidth={lit ? '2.5' : '1.8'}
          />
        )),
      )}
    </g>
  );
}

export function LaptopPicture({
  phase,
  charged,
  shutDown,
  theme = 'meadow',
  highlightKeys = false,
}: {
  readonly phase: CarePhase;
  readonly charged: boolean;
  readonly shutDown: boolean;
  readonly theme?: 'meadow' | 'hills';
  readonly highlightKeys?: boolean;
}) {
  const closed = phase === 'done' && !shutDown;
  const dark = phase === 'asleep' || phase === 'done';
  if (closed) {
    return (
      <svg className='wcs-device-svg' viewBox='0 0 420 260' aria-hidden='true'>
        <rect x='50' y='136' width='320' height='26' rx='12' fill='#5b6878' stroke={INK} strokeWidth='6' />
        <rect x='40' y='158' width='340' height='28' rx='12' fill='#c9d2dc' stroke={INK} strokeWidth='6' />
        <circle cx='210' cy='100' r='28' fill='#2a333e' opacity='0.14' />
        <path
          d='M214 78 A22 22 0 1 0 232 114 A17 17 0 1 1 214 78 Z'
          fill='#f5c542'
          stroke={INK}
          strokeWidth='4'
          strokeLinejoin='round'
        />
        <path
          d='M246 74 H260 L246 92 H260 M264 60 H274 L264 73 H274'
          fill='none'
          stroke='#2c5fae'
          strokeWidth='4.5'
          strokeLinecap='round'
          strokeLinejoin='round'
        />
      </svg>
    );
  }
  return (
    <svg className='wcs-device-svg' viewBox='0 0 420 260' aria-hidden='true'>
      {/* Lid frame */}
      <rect x='62' y='16' width='296' height='162' rx='20' fill='#38424f' stroke={INK} strokeWidth='6' />
      {/* Screen face */}
      <rect x='80' y='32' width='260' height='130' rx='10' fill={dark ? '#1d2939' : '#9fd3f5'} />
      {phase === 'asleep' && (
        <g>
          <path
            d='M216 64 A28 28 0 1 0 238 112 A21 21 0 1 1 216 64 Z'
            fill='#f5c542'
            stroke='#f5c542'
            strokeWidth='2'
          />
          <path
            d='M244 62 H258 L244 79 H258 M265 46 H276 L265 59 H276'
            fill='none'
            stroke='#cfe8ff'
            strokeWidth='4.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </g>
      )}
      {!dark && (
        <g>
          {theme === 'hills' ? (
            <path d='M80 132 Q140 78 210 124 Q280 76 340 126 V162 H80 Z' fill='#5cb86f' />
          ) : (
            <path d='M80 124 Q150 86 220 118 T340 110 V162 H80 Z' fill='#7cc46e' />
          )}
          <circle cx='294' cy='62' r='20' fill='#ffd54a' />
          {/* Battery badge inside screen */}
          <rect x='110' y='52' width='86' height='42' rx='8' fill='#ffffff' stroke={INK} strokeWidth='4' />
          <rect x='196' y='63' width='8' height='20' rx='3' fill={INK} />
          <rect
            x='118'
            y='60'
            width={charged || phase === 'finish' ? '70' : '22'}
            height='26'
            rx='4'
            fill={charged || phase === 'finish' ? '#2f7a45' : '#d55e00'}
          />
        </g>
      )}
      {phase === 'done' && shutDown && (
        <g>
          <circle cx='210' cy='97' r='26' fill='none' stroke='#6b7b8e' strokeWidth='6' />
          <path d='M210 66 V94' stroke='#6b7b8e' strokeWidth='6' strokeLinecap='round' />
        </g>
      )}
      {/* Hinge and keyboard deck */}
      <rect x='74' y='176' width='272' height='12' rx='5' fill='#2a333e' stroke={INK} strokeWidth='4' />
      <path d='M68 186 H352 L390 244 H30 Z' fill='#c9d2dc' stroke={INK} strokeWidth='6' strokeLinejoin='round' />
      <LaptopKeys lit={highlightKeys} />
    </svg>
  );
}

export function TabletPicture({
  phase,
  charged,
  shutDown,
  theme = 'meadow',
  showTopButton = false,
}: {
  readonly phase: CarePhase;
  readonly charged: boolean;
  readonly shutDown: boolean;
  readonly theme?: 'meadow' | 'hills';
  readonly showTopButton?: boolean;
}) {
  const dark = phase === 'asleep' || phase === 'done';
  return (
    <svg className='wcs-device-svg' viewBox='0 0 420 260' aria-hidden='true'>
      {/* Physical sleep/wake button flush on the top-right edge of the tablet bezel */}
      {!showTopButton && (
        <rect x='262' y='13' width='56' height='14' rx='6' fill='#5b6878' stroke={INK} strokeWidth='4' />
      )}
      {/* Tablet body */}
      <rect x='72' y='24' width='276' height='214' rx='28' fill='#38424f' stroke={INK} strokeWidth='6' />
      {/* Screen face */}
      <rect x='94' y='46' width='232' height='170' rx='14' fill={dark ? '#1d2939' : '#9fd3f5'} />
      {phase === 'asleep' && (
        <g>
          <path
            d='M216 98 A28 28 0 1 0 238 146 A21 21 0 1 1 216 98 Z'
            fill='#f5c542'
            stroke='#f5c542'
            strokeWidth='2'
          />
          <path
            d='M244 96 H258 L244 113 H258 M265 80 H276 L265 93 H276'
            fill='none'
            stroke='#cfe8ff'
            strokeWidth='4.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </g>
      )}
      {!dark && (
        <g>
          {theme === 'hills' ? (
            <path d='M94 172 Q155 118 210 164 Q270 116 326 168 V216 H94 Z' fill='#5cb86f' />
          ) : (
            <path d='M94 166 Q160 124 220 156 T326 146 V216 H94 Z' fill='#7cc46e' />
          )}
          <circle cx='280' cy='80' r='22' fill='#ffd54a' />
          <rect x='122' y='68' width='90' height='44' rx='8' fill='#ffffff' stroke={INK} strokeWidth='4' />
          <rect x='212' y='80' width='8' height='20' rx='3' fill={INK} />
          <rect
            x='130'
            y='76'
            width={charged || phase === 'finish' ? '74' : '22'}
            height='28'
            rx='4'
            fill={charged || phase === 'finish' ? '#2f7a45' : '#d55e00'}
          />
        </g>
      )}
      {phase === 'done' && (
        <g>
          {shutDown ? (
            <>
              <circle cx='210' cy='131' r='26' fill='none' stroke='#6b7b8e' strokeWidth='6' />
              <path d='M210 100 V128' stroke='#6b7b8e' strokeWidth='6' strokeLinecap='round' />
            </>
          ) : (
            <path
              d='M216 98 A28 28 0 1 0 238 146 A21 21 0 1 1 216 98 Z'
              fill='#f5c542'
              stroke='#f5c542'
              strokeWidth='2'
            />
          )}
        </g>
      )}
    </svg>
  );
}

export function PlugArt() {
  return (
    <svg className='wcs-plug-svg' viewBox='0 0 100 72' aria-hidden='true'>
      <path d='M4 36 H30' stroke={INK} strokeWidth='8' strokeLinecap='round' />
      <rect x='26' y='16' width='44' height='40' rx='10' fill='#f2f5f8' stroke={INK} strokeWidth='5' />
      <rect x='70' y='24' width='22' height='8' rx='3' fill='#aeb9c6' stroke={INK} strokeWidth='3.5' />
      <rect x='70' y='40' width='22' height='8' rx='3' fill='#aeb9c6' stroke={INK} strokeWidth='3.5' />
      <path d='M46 25 L41 37 H48 L44 48 L54 35 H47 Z' fill='#e6a800' />
    </svg>
  );
}

export function SocketArt({ plugged }: { readonly plugged: boolean }) {
  return (
    <svg className='wcs-socket-svg' viewBox='0 0 92 92' aria-hidden='true'>
      <rect x='10' y='10' width='72' height='72' rx='14' fill='#fbfcfd' stroke={INK} strokeWidth='5' />
      <circle cx='46' cy='46' r='22' fill={plugged ? '#2f7a45' : '#dce8f8'} stroke={INK} strokeWidth='4' />
      {plugged ? (
        <path d='M48 30 L40 48 H48 L44 62 L56 44 H48 Z' fill='#f5c542' />
      ) : (
        <>
          <rect x='34' y='34' width='7' height='16' rx='3' fill={INK} />
          <rect x='51' y='34' width='7' height='16' rx='3' fill={INK} />
          <circle cx='46' cy='58' r='4' fill={INK} />
        </>
      )}
    </svg>
  );
}

export function LidCloseGlyph() {
  return (
    <svg className='wcs-action-svg' viewBox='0 0 64 64' aria-hidden='true'>
      <path d='M12 44 H52' stroke={INK} strokeWidth='5' strokeLinecap='round' />
      <path d='M18 22 L46 36' stroke='#2c5fae' strokeWidth='6' strokeLinecap='round' />
      <path d='M32 10 V28 M24 21 L32 29 L40 21' fill='none' stroke='#2c5fae' strokeWidth='5' strokeLinecap='round' />
    </svg>
  );
}

export function PowerOffGlyph() {
  return (
    <svg className='wcs-action-svg' viewBox='0 0 64 64' aria-hidden='true'>
      <circle cx='32' cy='34' r='18' fill='none' stroke='#b3322a' strokeWidth='5.5' />
      <path d='M32 12 V30' stroke='#b3322a' strokeWidth='5.5' strokeLinecap='round' />
    </svg>
  );
}
