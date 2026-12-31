import type { ToyClip } from './level.ts';

/**
 * Original drawn vector scenes for the offline Toy Video player so each nature clip looks like a
 * real video frame rather than a single flat icon. Purely decorative (`aria-hidden`); the clip
 * title next to the player names it for screen readers.
 */
export function ToyClipScene({ clipId, className }: { readonly clipId: ToyClip['id']; readonly className?: string }) {
  return (
    <svg
      className={className}
      viewBox='0 0 640 360'
      preserveAspectRatio='xMidYMid slice'
      aria-hidden='true'
      data-clip-scene={clipId}
    >
      {renderScene(clipId)}
    </svg>
  );
}

function renderScene(clipId: ToyClip['id']) {
  switch (clipId) {
    case 'otters':
      return (
        <>
          <rect width='640' height='360' fill='#b9e3f5' />
          <circle cx='530' cy='68' r='34' fill='#fde68a' />
          <path d='M0 165 Q160 120 340 155 T640 140 L640 360 L0 360 Z' fill='#82be71' />
          <path d='M0 205 Q180 185 360 212 T640 198 L640 360 L0 360 Z' fill='#3e98c7' />
          <path
            d='M45 255 Q120 245 195 255 M290 295 Q385 282 475 295 M440 240 Q515 230 590 240'
            stroke='#8cd2f0'
            strokeWidth='6'
            strokeLinecap='round'
            fill='none'
          />
          <ellipse cx='540' cy='280' rx='38' ry='14' fill='#4fa858' />
          <path d='M540 280 L578 273 L576 287 Z' fill='#3e98c7' />
          <g stroke='#5c452d' strokeWidth='5' strokeLinecap='round'>
            <line x1='74' y1='215' x2='68' y2='128' />
            <line x1='96' y1='212' x2='100' y2='142' />
          </g>
          <rect x='62' y='118' width='12' height='28' rx='6' fill='#7c4a2d' />
          <rect x='94' y='132' width='11' height='24' rx='5.5' fill='#7c4a2d' />
          {/* Two swimming otters */}
          <g transform='translate(215 225)'>
            <ellipse cx='58' cy='26' rx='54' ry='24' fill='#8b5e3c' />
            <ellipse cx='56' cy='31' rx='34' ry='14' fill='#d6b493' />
            <circle cx='18' cy='10' r='22' fill='#8b5e3c' />
            <circle cx='4' cy='-4' r='6' fill='#6d462a' />
            <circle cx='30' cy='-5' r='6' fill='#6d462a' />
            <ellipse cx='16' cy='15' rx='12' ry='9' fill='#e4c9ad' />
            <ellipse cx='16' cy='12' rx='5' ry='3.5' fill='#3b2718' />
            <circle cx='9' cy='6' r='3' fill='#1f160e' />
            <circle cx='24' cy='6' r='3' fill='#1f160e' />
            <path d='M108 26 Q135 20 144 30 Q124 38 106 34 Z' fill='#754d30' />
          </g>
          <g transform='translate(382 260) scale(0.76)'>
            <ellipse cx='54' cy='24' rx='48' ry='21' fill='#9b6b47' />
            <ellipse cx='52' cy='29' rx='30' ry='12' fill='#dfc2a4' />
            <circle cx='18' cy='8' r='20' fill='#9b6b47' />
            <circle cx='5' cy='-5' r='5.5' fill='#754d30' />
            <circle cx='30' cy='-5' r='5.5' fill='#754d30' />
            <ellipse cx='17' cy='13' rx='11' ry='8' fill='#ead3bc' />
            <ellipse cx='17' cy='10' rx='4.5' ry='3' fill='#3b2718' />
            <circle cx='10' cy='5' r='2.8' fill='#1f160e' />
            <circle cx='24' cy='5' r='2.8' fill='#1f160e' />
          </g>
        </>
      );

    case 'clouds':
      return (
        <>
          <rect width='640' height='360' fill='#8ccdf2' />
          <circle cx='110' cy='76' r='38' fill='#fde068' />
          <circle cx='110' cy='76' r='52' fill='#fde068' opacity='0.28' />
          {/* Whale-shaped cloud */}
          <g transform='translate(200 72)' fill='#ffffff'>
            <ellipse cx='90' cy='52' rx='66' ry='34' />
            <circle cx='52' cy='38' r='30' />
            <circle cx='98' cy='28' r='34' />
            <circle cx='138' cy='46' r='24' />
            <ellipse cx='168' cy='34' rx='18' ry='11' transform='rotate(-22 168 34)' />
            <ellipse cx='168' cy='56' rx='18' ry='11' transform='rotate(22 168 56)' />
          </g>
          {/* Bunny-shaped cloud */}
          <g transform='translate(430 118)' fill='#ffffff'>
            <ellipse cx='58' cy='48' rx='44' ry='24' />
            <circle cx='36' cy='34' r='22' />
            <ellipse cx='26' cy='6' rx='8' ry='24' transform='rotate(-12 26 6)' />
            <ellipse cx='44' cy='6' rx='8' ry='24' transform='rotate(10 44 6)' />
            <circle cx='96' cy='50' r='12' />
          </g>
          <path d='M0 265 Q160 212 340 250 T640 232 L640 360 L0 360 Z' fill='#70b26d' />
          <path d='M0 296 Q200 258 410 292 T640 278 L640 360 L0 360 Z' fill='#5a9e59' />
        </>
      );

    case 'frogs':
      return (
        <>
          <rect width='640' height='360' fill='#c5e7f7' />
          <path d='M0 155 Q190 130 380 158 T640 142 L640 360 L0 360 Z' fill='#85be6c' />
          <ellipse cx='320' cy='272' rx='280' ry='92' fill='#4ea2cf' />
          {/* Lily pads */}
          <ellipse cx='178' cy='276' rx='62' ry='22' fill='#3e964b' />
          <path d='M178 276 L236 266 L236 286 Z' fill='#4ea2cf' />
          <ellipse cx='468' cy='282' rx='68' ry='24' fill='#3e964b' />
          <path d='M468 282 L404 274 L406 290 Z' fill='#4ea2cf' />
          <circle cx='498' cy='268' r='12' fill='#f6a8c6' />
          <circle cx='498' cy='268' r='5' fill='#f9db6d' />
          {/* Leaping arc */}
          <path
            d='M195 250 Q315 135 430 248'
            stroke='#ffffff'
            strokeWidth='4'
            strokeDasharray='8 8'
            fill='none'
            opacity='0.75'
          />
          {/* Leaping frog */}
          <g transform='translate(292 152) rotate(-14)'>
            <ellipse cx='42' cy='38' rx='36' ry='22' fill='#4ca944' />
            <ellipse cx='44' cy='44' rx='22' ry='12' fill='#c5e99b' />
            <circle cx='60' cy='18' r='11' fill='#4ca944' />
            <circle cx='74' cy='22' r='10' fill='#4ca944' />
            <circle cx='62' cy='16' r='5' fill='#ffffff' />
            <circle cx='75' cy='20' r='4.5' fill='#ffffff' />
            <circle cx='63' cy='16' r='2.5' fill='#1a2417' />
            <circle cx='76' cy='20' r='2.3' fill='#1a2417' />
            <path d='M12 44 Q-12 58 -24 44' stroke='#3d8e36' strokeWidth='10' strokeLinecap='round' fill='none' />
            <path d='M68 44 Q88 52 96 42' stroke='#3d8e36' strokeWidth='8' strokeLinecap='round' fill='none' />
          </g>
        </>
      );

    case 'bread':
      return (
        <>
          <rect width='640' height='360' fill='#f7e6c9' />
          {/* Sunny kitchen window */}
          <rect x='420' y='28' width='168' height='136' rx='10' fill='#bfe4f7' stroke='#c49a6c' strokeWidth='10' />
          <line x1='504' y1='28' x2='504' y2='164' stroke='#c49a6c' strokeWidth='8' />
          <line x1='420' y1='96' x2='588' y2='96' stroke='#c49a6c' strokeWidth='8' />
          <circle cx='548' cy='62' r='18' fill='#fde068' />
          {/* Table */}
          <rect x='0' y='212' width='640' height='148' fill='#d6a36e' />
          <rect x='0' y='212' width='640' height='12' fill='#b9824d' />
          {/* Wooden cutting board */}
          <rect x='132' y='246' width='368' height='74' rx='18' fill='#a96f3f' />
          <rect x='146' y='254' width='340' height='58' rx='12' fill='#be8250' />
          {/* Warm sourdough loaf */}
          <path d='M188 286 Q192 178 318 176 Q444 178 448 286 Z' fill='#d98a3b' />
          <path d='M196 286 Q204 206 318 202 Q432 206 440 286 Z' fill='#e8a556' />
          <path
            d='M254 202 Q278 228 300 202 M316 196 Q340 226 364 200 M372 212 Q390 236 408 214'
            stroke='#fff4dc'
            strokeWidth='6'
            strokeLinecap='round'
            fill='none'
          />
          {/* Gentle steam */}
          <path
            d='M262 152 Q248 128 264 104 M318 144 Q304 118 320 92 M374 154 Q360 130 376 106'
            stroke='#ffffff'
            strokeWidth='6'
            strokeLinecap='round'
            fill='none'
            opacity='0.82'
          />
        </>
      );

    case 'kites':
      return (
        <>
          <rect width='640' height='360' fill='#9ed6f5' />
          <circle cx='548' cy='70' r='34' fill='#fde068' />
          <path
            d='M48 122 Q132 104 214 124 M360 88 Q438 72 510 92'
            stroke='#ffffff'
            strokeWidth='5'
            strokeLinecap='round'
            fill='none'
            opacity='0.65'
          />
          {/* Rolling grassy hill */}
          <path d='M0 280 Q190 232 390 272 T640 256 L640 360 L0 360 Z' fill='#75b865' />
          {/* Kite strings */}
          <path d='M218 178 Q195 245 154 316' stroke='#465b6b' strokeWidth='3' fill='none' />
          <path d='M428 142 Q405 225 362 318' stroke='#465b6b' strokeWidth='3' fill='none' />
          {/* Left diamond kite */}
          <g transform='translate(218 122) rotate(-14)'>
            <polygon points='0,-48 38,0 0,56 -38,0' fill='#e66c2c' />
            <polygon points='0,-48 38,0 0,0' fill='#f5c542' />
            <polygon points='0,0 -38,0 0,56' fill='#2c5fae' />
            <line x1='0' y1='-48' x2='0' y2='56' stroke='#ffffff' strokeWidth='3' />
            <line x1='-38' y1='0' x2='38' y2='0' stroke='#ffffff' strokeWidth='3' />
          </g>
          {/* Right diamond kite */}
          <g transform='translate(428 96) rotate(12)'>
            <polygon points='0,-42 32,0 0,48 -32,0' fill='#2f8a68' />
            <polygon points='0,-42 32,0 0,0' fill='#cc79a7' />
            <polygon points='0,0 -32,0 0,48' fill='#f5c542' />
            <line x1='0' y1='-42' x2='0' y2='48' stroke='#ffffff' strokeWidth='3' />
            <line x1='-32' y1='0' x2='32' y2='0' stroke='#ffffff' strokeWidth='3' />
          </g>
        </>
      );

    case 'snails':
      return (
        <>
          <rect width='640' height='360' fill='#d6f0d8' />
          {/* Garden leaves */}
          <ellipse cx='92' cy='168' rx='78' ry='36' transform='rotate(-26 92 168)' fill='#66ad5b' />
          <ellipse cx='550' cy='148' rx='84' ry='38' transform='rotate(24 550 148)' fill='#5ca352' />
          {/* Garden path */}
          <path d='M0 246 Q210 226 430 248 T640 236 L640 360 L0 360 Z' fill='#b9a082' />
          <ellipse cx='160' cy='304' rx='74' ry='22' fill='#9f8a70' />
          <ellipse cx='486' cy='312' rx='82' ry='24' fill='#9f8a70' />
          {/* Flower */}
          <line x1='520' y1='255' x2='520' y2='176' stroke='#3d7f3e' strokeWidth='6' strokeLinecap='round' />
          <circle cx='520' cy='166' r='22' fill='#f5c542' />
          <circle cx='520' cy='166' r='9' fill='#b35c2a' />
          {/* Garden snail */}
          <g transform='translate(206 170)'>
            <path d='M18 96 Q58 68 170 76 Q212 78 214 96 Q212 112 140 112 L34 112 Q12 112 18 96 Z' fill='#d8b786' />
            <circle cx='104' cy='58' r='48' fill='#c97a3d' />
            <path
              d='M104 58 m-32 0 a32 32 0 1 0 64 0 a22 22 0 1 0 -44 0 a12 12 0 1 0 24 0'
              fill='none'
              stroke='#7d431d'
              strokeWidth='7'
              strokeLinecap='round'
            />
            <line x1='186' y1='78' x2='202' y2='44' stroke='#b9925c' strokeWidth='5' strokeLinecap='round' />
            <line x1='200' y1='80' x2='220' y2='52' stroke='#b9925c' strokeWidth='5' strokeLinecap='round' />
            <circle cx='202' cy='42' r='6' fill='#3b2718' />
            <circle cx='220' cy='50' r='6' fill='#3b2718' />
          </g>
        </>
      );
  }
}
