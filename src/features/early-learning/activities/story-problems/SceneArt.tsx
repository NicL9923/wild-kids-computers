import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiUrl } from '../../../../registry/emoji.ts';
import { formatInteger } from '../../math/sayNumber.ts';
import { strings as math } from '../../math/strings.ts';
import type { StorySetting, StoryType } from './level.ts';
import { SCENE_HEIGHT, SCENE_WIDTH } from './sceneModel.ts';

/**
 * Original warm SVG illustrations for all eight Story problems settings, matching the gentle
 * palette and rounded ink-line craft of the home map, Animal homes, and Where is it?.
 */

const INK = '#2b2420';

/**
 * Edge-to-edge background layer (sky, horizon, ground) that stretches across wide cards so the
 * picture always fills the stage cleanly with no blank margins.
 */
export function SettingBackdropFill({ setting }: { readonly setting: StorySetting }) {
  switch (setting) {
    case 'pond':
      return (
        <svg
          className='stp-backdrop-svg'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='none'
          aria-hidden='true'
          focusable='false'
        >
          <defs>
            <linearGradient id='stp-pond-sky' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#c9e7f7' />
              <stop offset='1' stopColor='#ebf6fc' />
            </linearGradient>
            <linearGradient id='stp-pond-meadow' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#a9d48c' />
              <stop offset='1' stopColor='#89bf6d' />
            </linearGradient>
          </defs>
          <rect width='1000' height='150' fill='url(#stp-pond-sky)' />
          <path d='M0 112 Q250 86 500 110 T1000 104 L1000 185 L0 185 Z' fill='#c1dfa8' />
          <rect y='136' width='1000' height='284' fill='url(#stp-pond-meadow)' />
        </svg>
      );
    case 'log':
      return (
        <svg
          className='stp-backdrop-svg'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='none'
          aria-hidden='true'
          focusable='false'
        >
          <defs>
            <linearGradient id='stp-log-sky' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#cde8f7' />
              <stop offset='1' stopColor='#eef7ec' />
            </linearGradient>
            <linearGradient id='stp-log-grass' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#b1db94' />
              <stop offset='1' stopColor='#89bf6c' />
            </linearGradient>
          </defs>
          <rect width='1000' height='170' fill='url(#stp-log-sky)' />
          <path d='M0 128 Q260 96 520 126 T1000 118 L1000 190 L0 190 Z' fill='#c5e2ad' />
          <rect y='156' width='1000' height='264' fill='url(#stp-log-grass)' />
        </svg>
      );
    case 'orchard':
      return (
        <svg
          className='stp-backdrop-svg'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='none'
          aria-hidden='true'
          focusable='false'
        >
          <defs>
            <linearGradient id='stp-orchard-sky' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#cfeaf8' />
              <stop offset='1' stopColor='#f3f8ea' />
            </linearGradient>
            <linearGradient id='stp-orchard-hill' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#b4da95' />
              <stop offset='1' stopColor='#8ec371' />
            </linearGradient>
          </defs>
          <rect width='1000' height='185' fill='url(#stp-orchard-sky)' />
          <path d='M0 144 Q280 108 560 142 T1000 132 L1000 220 L0 220 Z' fill='#cbe4b4' />
          <rect y='172' width='1000' height='248' fill='url(#stp-orchard-hill)' />
        </svg>
      );
    case 'kitchen':
      return (
        <svg
          className='stp-backdrop-svg'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='none'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='1000' height='182' fill='#fdf5e6' />
          <line x1='0' y1='64' x2='1000' y2='64' stroke='#efe1c6' strokeWidth='2' />
          <line x1='0' y1='124' x2='1000' y2='124' stroke='#efe1c6' strokeWidth='2' />
          <rect y='182' width='1000' height='238' fill='#dfba8a' />
          <rect y='182' width='1000' height='10' fill='#c69a66' />
        </svg>
      );
    case 'garden':
      return (
        <svg
          className='stp-backdrop-svg'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='none'
          aria-hidden='true'
          focusable='false'
        >
          <defs>
            <linearGradient id='stp-garden-sky' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#cbe8f9' />
              <stop offset='1' stopColor='#edf7fc' />
            </linearGradient>
          </defs>
          <rect width='1000' height='152' fill='url(#stp-garden-sky)' />
          <rect y='142' width='1000' height='278' fill='#9dcf7e' />
        </svg>
      );
    case 'beach':
      return (
        <svg
          className='stp-backdrop-svg'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='none'
          aria-hidden='true'
          focusable='false'
        >
          <defs>
            <linearGradient id='stp-beach-sky' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#c4e6f8' />
              <stop offset='1' stopColor='#eaf6fc' />
            </linearGradient>
            <linearGradient id='stp-beach-sand' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#f6e3b5' />
              <stop offset='1' stopColor='#ebd096' />
            </linearGradient>
          </defs>
          <rect width='1000' height='106' fill='url(#stp-beach-sky)' />
          <rect y='98' width='1000' height='68' fill='#66bcdb' />
          <rect y='152' width='1000' height='268' fill='url(#stp-beach-sand)' />
        </svg>
      );
    case 'picnic':
      return (
        <svg
          className='stp-backdrop-svg'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='none'
          aria-hidden='true'
          focusable='false'
        >
          <defs>
            <linearGradient id='stp-picnic-grass' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#a9d58b' />
              <stop offset='1' stopColor='#87bd6b' />
            </linearGradient>
          </defs>
          <rect width='1000' height='420' fill='url(#stp-picnic-grass)' />
        </svg>
      );
    case 'treehouse':
      return (
        <svg
          className='stp-backdrop-svg'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='none'
          aria-hidden='true'
          focusable='false'
        >
          <defs>
            <linearGradient id='stp-tree-sky' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#bfe2f7' />
              <stop offset='1' stopColor='#eaf5fc' />
            </linearGradient>
          </defs>
          <rect width='1000' height='420' fill='url(#stp-tree-sky)' />
          <path d='M0 374 Q260 356 540 374 T1000 366 L1000 420 L0 420 Z' fill='#a4d088' />
        </svg>
      );
  }
}

/**
 * Focal setting illustration locked to the exact 1000 x 420 coordinate system of the story objects.
 * Nothing important is cropped at any window size.
 */
export function SettingStageProps({ setting, mode }: { readonly setting: StorySetting; readonly mode: StoryType }) {
  const isCompare = mode === 'compare';
  const hasDepart = mode === 'separate' || mode === 'start-left';

  switch (setting) {
    case 'pond':
      return (
        <svg
          className='stp-props-svg stp-scene-art'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='xMidYMid meet'
          aria-hidden='true'
          focusable='false'
        >
          {/* Soft clouds */}
          <g fill='#ffffff' opacity='0.88'>
            <path d='M110 56c0-13 12-22 25-20 6-12 24-16 35-6 12-3 24 5 24 16 10 1 16 7 16 14H110z' />
            <path d='M750 48c0-11 10-18 21-16 5-10 20-13 29-5 10-2 20 4 20 13 8 1 13 6 13 12H750z' />
          </g>
          {/* Wide shimmering pond */}
          {isCompare ? (
            <>
              <rect x='22' y='46' width='956' height='162' rx='54' fill='#7bc5e6' stroke='#4e9ac0' strokeWidth='4' />
              <rect x='22' y='224' width='956' height='164' rx='54' fill='#7bc5e6' stroke='#4e9ac0' strokeWidth='4' />
              <path
                d='M180 120q40-8 80 0m340 16q42-8 84 0m-480 164q40-8 80 0m360 12q40-8 80 0'
                fill='none'
                stroke='#b6e3f6'
                strokeWidth='4'
                strokeLinecap='round'
              />
            </>
          ) : (
            <>
              <ellipse cx='500' cy='256' rx='468' ry='146' fill='#7bc5e6' stroke='#4e9ac0' strokeWidth='4.5' />
              <ellipse cx='486' cy='248' rx='410' ry='112' fill='#93d3ef' opacity='0.55' />
              <path
                d='M150 202q38-8 76 0M420 172q44-8 88 0M690 326q38-8 76 0M250 338q40-8 80 0'
                fill='none'
                stroke='#cdebfb'
                strokeWidth='4'
                strokeLinecap='round'
              />
              {/* Lily pads tucked near corners so ducks stay unobstructed */}
              <g>
                <path d='M92 362a34 14 0 1 0 32-12l-18 10z' fill='#5cb35a' stroke='#3d7d3c' strokeWidth='2.5' />
                <path d='M864 360a32 13 0 1 0 30-11l-17 9z' fill='#5cb35a' stroke='#3d7d3c' strokeWidth='2.5' />
                <circle cx='878' cy='352' r='7' fill='#f38eb4' />
              </g>
            </>
          )}
          {/* Cattails & reeds framing far banks (leave left bank clear in compare for child portraits) */}
          <g stroke='#467e3e' strokeWidth='5' strokeLinecap='round' fill='none'>
            {!isCompare && (
              <>
                <path d='M28 190 Q20 124 34 78' />
                <path d='M42 198 Q50 132 40 90' />
              </>
            )}
            <path d='M968 186 Q976 122 962 76' />
            <path d='M954 196 Q946 134 958 94' />
          </g>
          {!isCompare && <rect x='28' y='74' width='10' height='26' rx='5' fill='#7b4c2a' />}
          <rect x='956' y='72' width='10' height='26' rx='5' fill='#7b4c2a' />
          {hasDepart && (
            <ellipse
              cx='826'
              cy='244'
              rx='136'
              ry='116'
              fill='#a4dcf3'
              fillOpacity='0.45'
              stroke='#5aa8cc'
              strokeWidth='3'
              strokeDasharray='10 8'
            />
          )}
        </svg>
      );

    case 'log':
      return (
        <svg
          className='stp-props-svg stp-scene-art'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='xMidYMid meet'
          aria-hidden='true'
          focusable='false'
        >
          {/* Soft clouds & distant bushes */}
          <g fill='#ffffff' opacity='0.88'>
            <path d='M160 56c0-13 12-22 25-20 6-12 24-16 35-6 12-3 24 5 24 16 10 1 16 7 16 14H160z' />
            <path d='M710 52c0-11 10-18 21-16 5-10 20-13 29-5 10-2 20 4 20 13 8 1 13 6 13 12H710z' />
          </g>
          <g fill='#7fb66c'>
            <circle cx='58' cy='154' r='34' />
            <circle cx='98' cy='160' r='26' />
            <circle cx='918' cy='154' r='32' />
            <circle cx='956' cy='160' r='24' />
          </g>
          {isCompare ? (
            <>
              {/* Two mossy logs stacked cleanly for Nora and Sam */}
              {[158, 334].map((logY) => (
                <g key={logY}>
                  <rect
                    x='144'
                    y={logY}
                    width='824'
                    height='42'
                    rx='21'
                    fill='#9b6b42'
                    stroke='#5f3d20'
                    strokeWidth='3.5'
                  />
                  <ellipse cx='164' cy={logY + 21} rx='12' ry='18' fill='#cfa77d' stroke='#5f3d20' strokeWidth='2.5' />
                  <path
                    d={`M250 ${String(logY + 4)} Q310 ${String(logY - 10)} 370 ${String(logY + 4)} M600 ${String(logY + 4)} Q665 ${String(logY - 10)} 730 ${String(logY + 4)}`}
                    fill='none'
                    stroke='#63a951'
                    strokeWidth='10'
                    strokeLinecap='round'
                  />
                </g>
              ))}
            </>
          ) : (
            <>
              {/* Main big warm mossy log */}
              <rect
                x={hasDepart ? 36 : 42}
                y='252'
                width={hasDepart ? 632 : 916}
                height='74'
                rx='35'
                fill='#9b6b42'
                stroke='#5f3d20'
                strokeWidth='4'
              />
              {/* Wood grain */}
              <path
                d={
                  hasDepart
                    ? 'M140 282 Q260 274 380 284 M220 306 Q360 300 520 308'
                    : 'M150 282 Q320 274 490 284 M360 306 Q560 300 780 308'
                }
                fill='none'
                stroke='#7a502d'
                strokeWidth='3.5'
                strokeLinecap='round'
              />
              {/* Cut end with rings */}
              <ellipse
                cx={hasDepart ? 62 : 70}
                cy='289'
                rx='18'
                ry='32'
                fill='#cfa77d'
                stroke='#5f3d20'
                strokeWidth='3.5'
              />
              <ellipse
                cx={hasDepart ? 62 : 70}
                cy='289'
                rx='9'
                ry='16'
                fill='none'
                stroke='#8a603a'
                strokeWidth='2.5'
              />
              {/* Soft green moss cushions tucked along the front bark rim */}
              <path
                d={
                  hasDepart
                    ? 'M148 262 Q196 254 246 264 M430 262 Q488 254 548 264'
                    : 'M165 262 Q225 254 285 264 M475 262 Q540 254 605 264 M745 262 Q800 254 855 264'
                }
                fill='none'
                stroke='#62aa50'
                strokeWidth='9'
                strokeLinecap='round'
              />
              {/* Meadow grass landing patch on right for hopping frogs */}
              {hasDepart && (
                <g>
                  <ellipse
                    cx='828'
                    cy='330'
                    rx='134'
                    ry='56'
                    fill='#7bb760'
                    stroke='#5d9645'
                    strokeWidth='3'
                    strokeDasharray='10 8'
                  />
                  <path
                    d='M732 364 l-6-18 m8 18 l6-16 M912 362 l-5-16 m7 16 l7-14'
                    stroke='#4a8238'
                    strokeWidth='4'
                    strokeLinecap='round'
                  />
                </g>
              )}
            </>
          )}
          {/* Small meadow wildflowers near bottom edge */}
          <g>
            <circle cx='120' cy='388' r='6' fill='#ffffff' />
            <circle cx='120' cy='388' r='2.5' fill='#f3c74f' />
            <circle cx='490' cy='394' r='6' fill='#ffffff' />
            <circle cx='490' cy='394' r='2.5' fill='#f3c74f' />
            <circle cx='880' cy='392' r='6' fill='#f3c74f' />
          </g>
        </svg>
      );

    case 'orchard':
      return (
        <svg
          className='stp-props-svg stp-scene-art'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='xMidYMid meet'
          aria-hidden='true'
          focusable='false'
        >
          {/* Apple tree canopy framing top corners */}
          <g fill='#6ea858'>
            <circle cx='84' cy='28' r='86' />
            <circle cx='188' cy='18' r='68' />
            <circle cx='906' cy='26' r='84' />
            <circle cx='808' cy='14' r='64' />
          </g>
          <g fill='#85be6b' opacity='0.85'>
            <circle cx='66' cy='22' r='54' />
            <circle cx='922' cy='22' r='52' />
          </g>
          {isCompare ? (
            <>
              {/* Two broad orchard wooden harvest crates */}
              {[52, 226].map((topY) => (
                <g key={topY}>
                  <rect
                    x='148'
                    y={topY}
                    width='820'
                    height='152'
                    rx='22'
                    fill='#e6c38d'
                    stroke='#8a5d2e'
                    strokeWidth='4'
                  />
                  <line x1='154' y1={topY + 76} x2='962' y2={topY + 76} stroke='#cfa468' strokeWidth='3' />
                </g>
              ))}
            </>
          ) : (
            <>
              {/* Wide woven harvest basket */}
              <path
                d={
                  hasDepart
                    ? 'M42 146 L664 146 L632 374 Q352 396 74 374 Z'
                    : 'M48 142 L952 142 L916 376 Q500 400 84 376 Z'
                }
                fill='#e2b473'
                stroke='#8a5a26'
                strokeWidth='4.5'
                strokeLinejoin='round'
              />
              {/* Basket rim */}
              <rect
                x={hasDepart ? 32 : 38}
                y='126'
                width={hasDepart ? 642 : 924}
                height='26'
                rx='13'
                fill='#c9924d'
                stroke='#7b4d1e'
                strokeWidth='4'
              />
              {/* Soft basket weave lines */}
              <line
                x1={hasDepart ? 64 : 74}
                y1='296'
                x2={hasDepart ? 640 : 926}
                y2='296'
                stroke='#c5914f'
                strokeWidth='3'
                opacity='0.6'
              />
              <line
                x1={hasDepart ? 72 : 82}
                y1='340'
                x2={hasDepart ? 632 : 918}
                y2='340'
                stroke='#c5914f'
                strokeWidth='3'
                opacity='0.6'
              />
              {/* Friend's small shared basket on the right */}
              {hasDepart && (
                <g>
                  <path
                    d='M698 164 L962 164 L944 372 Q830 390 716 372 Z'
                    fill='#eed2a4'
                    stroke='#9d6e39'
                    strokeWidth='3.5'
                    strokeDasharray='10 7'
                  />
                  <rect
                    x='690'
                    y='150'
                    width='280'
                    height='20'
                    rx='10'
                    fill='#d6a76a'
                    stroke='#8a5a26'
                    strokeWidth='3'
                  />
                </g>
              )}
            </>
          )}
        </svg>
      );

    case 'kitchen':
      return (
        <svg
          className='stp-props-svg stp-scene-art'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='xMidYMid meet'
          aria-hidden='true'
          focusable='false'
        >
          {/* Sunny kitchen window at top */}
          <rect x='392' y='12' width='216' height='92' rx='10' fill='#d5eefb' stroke='#8a623c' strokeWidth='4' />
          <line x1='500' y1='12' x2='500' y2='104' stroke='#8a623c' strokeWidth='3.5' />
          <line x1='392' y1='58' x2='608' y2='58' stroke='#8a623c' strokeWidth='3.5' />
          {/* Curtain valances */}
          <path d='M392 12 H608 V28 Q572 42 536 28 Q500 42 464 28 Q428 42 392 28 Z' fill='#e88978' />
          {isCompare ? (
            <>
              {[52, 226].map((topY) => (
                <g key={topY}>
                  <rect
                    x='146'
                    y={topY}
                    width='822'
                    height='152'
                    rx='18'
                    fill='#e4eaf0'
                    stroke='#6f7f8e'
                    strokeWidth='4'
                  />
                  <rect
                    x='158'
                    y={topY + 10}
                    width='798'
                    height='132'
                    rx='12'
                    fill='#f3f6f9'
                    stroke='#b9c4cf'
                    strokeWidth='2.5'
                  />
                </g>
              ))}
            </>
          ) : (
            <>
              {/* Big metallic baking sheet on wooden counter */}
              <rect
                x={hasDepart ? 36 : 46}
                y='120'
                width={hasDepart ? 634 : 908}
                height='268'
                rx='22'
                fill='#d6dfe7'
                stroke='#6b7b8a'
                strokeWidth='4.5'
              />
              <rect
                x={hasDepart ? 52 : 64}
                y='136'
                width={hasDepart ? 602 : 872}
                height='236'
                rx='14'
                fill='#eef3f7'
                stroke='#b6c3cf'
                strokeWidth='3'
              />
              {/* Side serving plate for eaten/shared cookies */}
              {hasDepart && (
                <g>
                  <rect
                    x='690'
                    y='116'
                    width='278'
                    height='276'
                    rx='42'
                    fill='#ffffff'
                    stroke='#99a8b6'
                    strokeWidth='3.5'
                    strokeDasharray='10 8'
                  />
                  <rect
                    x='706'
                    y='132'
                    width='246'
                    height='244'
                    rx='32'
                    fill='#fafbfc'
                    stroke='#d3dce3'
                    strokeWidth='2.5'
                  />
                </g>
              )}
            </>
          )}
        </svg>
      );

    case 'garden':
      return (
        <svg
          className='stp-props-svg stp-scene-art'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='xMidYMid meet'
          aria-hidden='true'
          focusable='false'
        >
          {/* Warm sun */}
          <circle cx='922' cy='44' r='26' fill='#f7d154' />
          {/* Crisp white picket fence */}
          <rect x='0' y='88' width='1000' height='12' fill='#ffffff' stroke='#b9c9be' strokeWidth='2' />
          <rect x='0' y='128' width='1000' height='12' fill='#ffffff' stroke='#b9c9be' strokeWidth='2' />
          {Array.from({ length: 17 }, (_, i) => (
            <path
              key={i}
              d={`M${String(16 + i * 60)} 150 V74 L${String(29 + i * 60)} 56 L${String(42 + i * 60)} 74 V150 Z`}
              fill='#ffffff'
              stroke='#b9c9be'
              strokeWidth='2.5'
            />
          ))}
          {isCompare ? (
            <>
              {/* Two raised wooden garden beds */}
              {[52, 226].map((topY) => (
                <g key={topY}>
                  <rect
                    x='146'
                    y={topY}
                    width='822'
                    height='152'
                    rx='18'
                    fill='#b4855c'
                    stroke='#6f4a2b'
                    strokeWidth='4'
                  />
                  <rect x='158' y={topY + 12} width='798' height='128' rx='12' fill='#c59870' />
                </g>
              ))}
            </>
          ) : (
            <>
              {/* Wide garden soil bed */}
              <rect
                x={hasDepart ? 36 : 46}
                y='154'
                width={hasDepart ? 634 : 908}
                height='238'
                rx='24'
                fill='#a97950'
                stroke='#6b4728'
                strokeWidth='4.5'
              />
              <rect x={hasDepart ? 52 : 64} y='170' width={hasDepart ? 602 : 872} height='206' rx='16' fill='#be9067' />
              {/* Little vase table on the right for picked flowers */}
              {hasDepart && (
                <g>
                  <rect
                    x='692'
                    y='122'
                    width='276'
                    height='268'
                    rx='24'
                    fill='#eef6e8'
                    fillOpacity='0.78'
                    stroke='#79a867'
                    strokeWidth='3'
                    strokeDasharray='10 8'
                  />
                  <path d='M798 340 L862 340 L852 382 L808 382 Z' fill='#74a8d8' stroke='#3d6b94' strokeWidth='3' />
                </g>
              )}
            </>
          )}
        </svg>
      );

    case 'beach':
      return (
        <svg
          className='stp-props-svg stp-scene-art'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='xMidYMid meet'
          aria-hidden='true'
          focusable='false'
        >
          {/* Fluffy clouds */}
          <g fill='#ffffff' opacity='0.9'>
            <path d='M130 46c0-11 10-18 21-16 5-10 20-13 29-5 10-2 20 4 20 13 8 1 13 6 13 12H130z' />
            <path d='M720 42c0-11 10-18 21-16 5-10 20-13 29-5 10-2 20 4 20 13 8 1 13 6 13 12H720z' />
          </g>
          {/* Gentle scalloped white seafoam wave along shore */}
          <path
            d='M0 144 Q62 126 125 144 T250 144 T375 144 T500 144 T625 144 T750 144 T875 144 T1000 144 L1000 166 L0 166 Z'
            fill='#ffffff'
            opacity='0.88'
          />
          {isCompare ? (
            <>
              {[52, 226].map((topY) => (
                <rect
                  key={topY}
                  x='146'
                  y={topY}
                  width='822'
                  height='152'
                  rx='22'
                  fill='#f8eac4'
                  stroke='#cfa965'
                  strokeWidth='3.5'
                />
              ))}
            </>
          ) : (
            <>
              {/* Smooth sandy beach zone */}
              <rect
                x={hasDepart ? 36 : 48}
                y='162'
                width={hasDepart ? 632 : 904}
                height='228'
                rx='28'
                fill='#f9ebc8'
                stroke='#d8b779'
                strokeWidth='3.5'
              />
              {/* Sand pebbles */}
              <g fill='#d6b472'>
                <circle cx='110' cy='372' r='4' />
                <circle cx='320' cy='378' r='3.5' />
                <circle cx='610' cy='374' r='4' />
                <circle cx='880' cy='380' r='4' />
              </g>
              {/* Shoreline tide area on the right for returned shells */}
              {hasDepart && (
                <rect
                  x='692'
                  y='122'
                  width='276'
                  height='268'
                  rx='26'
                  fill='#d9f0f8'
                  fillOpacity='0.65'
                  stroke='#5ba9c9'
                  strokeWidth='3'
                  strokeDasharray='10 8'
                />
              )}
            </>
          )}
        </svg>
      );

    case 'picnic':
      return (
        <svg
          className='stp-props-svg stp-scene-art'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='xMidYMid meet'
          aria-hidden='true'
          focusable='false'
        >
          {/* Red-and-white gingham picnic blanket */}
          <rect x='26' y='24' width='948' height='372' rx='26' fill='#fff2f0' stroke='#cf7676' strokeWidth='4.5' />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={`v-${String(i)}`} x={50 + i * 78} y='26' width='30' height='368' fill='#f4c2be' opacity='0.42' />
          ))}
          {Array.from({ length: 5 }, (_, i) => (
            <rect key={`h-${String(i)}`} x='28' y={48 + i * 72} width='944' height='26' fill='#f4c2be' opacity='0.36' />
          ))}
          {isCompare ? (
            <>
              {[52, 226].map((topY) => (
                <rect
                  key={topY}
                  x='146'
                  y={topY}
                  width='822'
                  height='152'
                  rx='26'
                  fill='#fffcf5'
                  stroke='#d29c8a'
                  strokeWidth='4'
                />
              ))}
            </>
          ) : (
            <>
              {/* Wide ceramic picnic bowl / serving platter */}
              <rect
                x={hasDepart ? 42 : 58}
                y='116'
                width={hasDepart ? 624 : 884}
                height='264'
                rx='44'
                fill='#fffcf5'
                stroke='#cf9882'
                strokeWidth='4.5'
              />
              <rect
                x={hasDepart ? 58 : 76}
                y='132'
                width={hasDepart ? 592 : 848}
                height='232'
                rx='34'
                fill='#ffffff'
                stroke='#ebd3c6'
                strokeWidth='2.5'
              />
              {hasDepart && (
                <rect
                  x='692'
                  y='116'
                  width='272'
                  height='264'
                  rx='26'
                  fill='#fffaf6'
                  fillOpacity='0.88'
                  stroke='#cf8686'
                  strokeWidth='3'
                  strokeDasharray='10 8'
                />
              )}
            </>
          )}
        </svg>
      );

    case 'treehouse':
      return (
        <svg
          className='stp-props-svg stp-scene-art'
          viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
          preserveAspectRatio='xMidYMid meet'
          aria-hidden='true'
          focusable='false'
        >
          {/* Fluffy clouds */}
          <g fill='#ffffff' opacity='0.9'>
            <path d='M250 48c0-11 10-18 21-16 5-10 20-13 29-5 10-2 20 4 20 13 8 1 13 6 13 12H250z' />
            <path d='M640 44c0-12 11-20 23-18 6-11 22-14 32-5 11-2 22 4 22 14 9 1 14 7 14 13H640z' />
          </g>
          {/* Cozy wooden treehouse tucked top-left */}
          {!isCompare && (
            <g>
              <rect x='36' y='52' width='84' height='66' rx='6' fill='#c88f54' stroke='#6a4320' strokeWidth='3.5' />
              <polygon
                points='24,56 78,16 132,56'
                fill='#8e552c'
                stroke='#543118'
                strokeWidth='3.5'
                strokeLinejoin='round'
              />
              <circle cx='78' cy='84' r='14' fill='#e6f4fb' stroke='#6a4320' strokeWidth='3' />
            </g>
          )}
          {/* Leafy pine/oak boughs framing upper corners */}
          <g fill='#5d9e54'>
            <circle cx='946' cy='40' r='56' />
            <circle cx='882' cy='26' r='44' />
          </g>
          {isCompare ? (
            <>
              {/* Two sturdy horizontal tree branches */}
              {[162, 336].map((branchY) => (
                <g key={branchY}>
                  <path
                    d={`M136 ${String(branchY + 12)} Q540 ${String(branchY - 6)} 978 ${String(branchY + 10)}`}
                    fill='none'
                    stroke='#5c3a1e'
                    strokeWidth='30'
                    strokeLinecap='round'
                  />
                  <path
                    d={`M136 ${String(branchY + 12)} Q540 ${String(branchY - 6)} 978 ${String(branchY + 10)}`}
                    fill='none'
                    stroke='#8e5e36'
                    strokeWidth='22'
                    strokeLinecap='round'
                  />
                </g>
              ))}
            </>
          ) : (
            <>
              {/* Main sturdy tree trunk & branch (two branches in start-left so multi-row birds perch cleanly) */}
              <rect x='20' y='118' width='44' height='302' fill='#7d512d' stroke='#533318' strokeWidth='3.5' />
              {mode === 'start-left' ? (
                <>
                  <path
                    d='M46 218 Q340 206 660 218'
                    fill='none'
                    stroke='#533318'
                    strokeWidth='22'
                    strokeLinecap='round'
                  />
                  <path
                    d='M46 218 Q340 206 660 218'
                    fill='none'
                    stroke='#8e5e36'
                    strokeWidth='16'
                    strokeLinecap='round'
                  />
                  <path
                    d='M46 356 Q340 344 660 356'
                    fill='none'
                    stroke='#533318'
                    strokeWidth='24'
                    strokeLinecap='round'
                  />
                  <path
                    d='M46 356 Q340 344 660 356'
                    fill='none'
                    stroke='#8e5e36'
                    strokeWidth='18'
                    strokeLinecap='round'
                  />
                </>
              ) : (
                <>
                  <path
                    d={hasDepart ? 'M46 276 Q340 256 664 274' : 'M46 276 Q490 252 964 272'}
                    fill='none'
                    stroke='#533318'
                    strokeWidth='42'
                    strokeLinecap='round'
                  />
                  <path
                    d={hasDepart ? 'M46 276 Q340 256 664 274' : 'M46 276 Q490 252 964 272'}
                    fill='none'
                    stroke='#8e5e36'
                    strokeWidth='32'
                    strokeLinecap='round'
                  />
                  {/* Small leaf sprigs on branch ends */}
                  <g fill='#6aa959'>
                    <ellipse cx='100' cy='292' rx='22' ry='12' />
                    <ellipse cx={hasDepart ? 630 : 916} cy='286' rx='24' ry='12' />
                  </g>
                </>
              )}
              {/* Open sky departure zone for flying birds */}
              {hasDepart && (
                <rect
                  x='688'
                  y='108'
                  width='282'
                  height='286'
                  rx='64'
                  fill='#ffffff'
                  fillOpacity='0.48'
                  stroke='#6ca8d4'
                  strokeWidth='3'
                  strokeDasharray='10 8'
                />
              )}
            </>
          )}
        </svg>
      );
  }
}

/**
 * Setting-matched hiding prop (reeds, bush, harvest cloth, tea towel, garden hedge, beach towel,
 * picnic napkin, leafy bough) with a clear, high-contrast '?' plaque.
 */
export function HidingPropArt({
  setting,
  compact = false,
}: {
  readonly setting: StorySetting;
  readonly compact?: boolean;
}) {
  const showQuestion = true;
  return (
    <svg className='stp-hide-svg' viewBox='0 0 260 170' aria-hidden='true' focusable='false'>
      {setting === 'pond' && (
        <g>
          <ellipse cx='130' cy='140' rx='106' ry='22' fill='#5e9e4c' />
          <path
            d='M44 148 Q38 64 56 26 M74 148 Q84 52 72 18 M112 148 Q104 54 122 22 M152 148 Q162 48 148 18 M188 148 Q180 58 198 26 M218 148 Q226 70 212 34'
            stroke='#46823b'
            strokeWidth='14'
            strokeLinecap='round'
            fill='none'
          />
          <rect x='66' y='20' width='14' height='36' rx='7' fill='#7b4c2a' stroke={INK} strokeWidth='2.5' />
          <rect x='142' y='16' width='14' height='38' rx='7' fill='#7b4c2a' stroke={INK} strokeWidth='2.5' />
          <rect x='206' y='34' width='14' height='34' rx='7' fill='#7b4c2a' stroke={INK} strokeWidth='2.5' />
        </g>
      )}
      {(setting === 'log' || setting === 'garden' || setting === 'treehouse') && (
        <g>
          <circle cx='70' cy='102' r='48' fill='#4e9547' stroke='#2f642a' strokeWidth='4' />
          <circle cx='190' cy='102' r='48' fill='#4e9547' stroke='#2f642a' strokeWidth='4' />
          <circle cx='130' cy='76' r='58' fill='#5ea855' stroke='#2f642a' strokeWidth='4' />
          <rect x='50' y='100' width='160' height='52' rx='24' fill='#5ea855' />
          <path d='M36 144 Q130 162 224 144' fill='none' stroke='#2f642a' strokeWidth='4' strokeLinecap='round' />
          {setting === 'garden' && (
            <g>
              <circle cx='72' cy='80' r='7' fill='#f6c94d' />
              <circle cx='192' cy='84' r='7' fill='#f28ab2' />
            </g>
          )}
        </g>
      )}
      {(setting === 'orchard' || setting === 'picnic') && (
        <g>
          <path
            d='M26 36 Q130 22 234 36 L244 138 Q190 156 130 144 Q70 156 16 138 Z'
            fill='#fae3e0'
            stroke='#a8443d'
            strokeWidth='4'
            strokeLinejoin='round'
          />
          <rect x='56' y='34' width='26' height='108' fill='#e68b82' opacity='0.55' />
          <rect x='116' y='30' width='28' height='114' fill='#e68b82' opacity='0.55' />
          <rect x='178' y='34' width='26' height='108' fill='#e68b82' opacity='0.55' />
          <rect x='24' y='74' width='212' height='22' fill='#e68b82' opacity='0.4' />
        </g>
      )}
      {(setting === 'kitchen' || setting === 'beach') && (
        <g>
          <path
            d='M26 34 Q130 24 234 34 L242 140 Q130 154 18 140 Z'
            fill={setting === 'kitchen' ? '#eef5fb' : '#fff5d8'}
            stroke={setting === 'kitchen' ? '#366599' : '#b86826'}
            strokeWidth='4'
            strokeLinejoin='round'
          />
          <rect
            x='30'
            y='54'
            width='200'
            height='18'
            fill={setting === 'kitchen' ? '#6fa0d6' : '#e68c44'}
            opacity='0.65'
          />
          <rect
            x='26'
            y='98'
            width='208'
            height='18'
            fill={setting === 'kitchen' ? '#6fa0d6' : '#4fa8c9'}
            opacity='0.65'
          />
        </g>
      )}
      {showQuestion && (
        <g>
          <circle cx='130' cy='88' r={compact ? 42 : 38} fill='#ffffff' stroke='#2c5fae' strokeWidth='5.5' />
          <text
            x='130'
            y={compact ? 106 : 104}
            textAnchor='middle'
            fill='#1d3124'
            fontSize={compact ? '56' : '50'}
            fontWeight='700'
            fontFamily='var(--wk-font-family)'
          >
            {t(math.unknown)}
          </text>
        </g>
      )}
    </svg>
  );
}

/** Friendly circular SVG portrait for the two children in Compare stories. */
export function ChildAvatarArt({ variant }: { readonly variant: 'a' | 'b' }) {
  const isA = variant === 'a';
  const ring = isA ? '#2c5fae' : '#c95e2d';
  const bg = isA ? '#dce8f8' : '#fce4d6';
  const shirt = isA ? '#3b73c4' : '#d96b43';
  const hair = isA ? '#4d311f' : '#2d2420';
  const skin = isA ? '#f2c7a2' : '#d99e73';

  return (
    <svg className='stp-child-svg' viewBox='0 0 80 80' aria-hidden='true' focusable='false'>
      <circle cx='40' cy='40' r='36' fill={bg} stroke={ring} strokeWidth='4' />
      {/* Shoulders */}
      <path d='M16 68 Q40 50 64 68 A34 34 0 0 1 16 68 Z' fill={shirt} stroke={INK} strokeWidth='2.5' />
      {/* Hair back */}
      {isA ? (
        <circle cx='40' cy='34' r='20' fill={hair} />
      ) : (
        <>
          <circle cx='22' cy='32' r='9' fill={hair} />
          <circle cx='58' cy='32' r='9' fill={hair} />
          <circle cx='40' cy='34' r='19' fill={hair} />
        </>
      )}
      {/* Face */}
      <circle cx='40' cy='38' r='16' fill={skin} stroke={INK} strokeWidth='2.5' />
      {/* Bangs */}
      <path d='M24 34 Q40 20 56 34 Q40 28 24 34 Z' fill={hair} />
      {/* Eyes & smile */}
      <circle cx='34' cy='38' r='2.3' fill={INK} />
      <circle cx='46' cy='38' r='2.3' fill={INK} />
      <path d='M34 45 Q40 50 46 45' fill='none' stroke={INK} strokeWidth='2.5' strokeLinecap='round' />
    </svg>
  );
}

/**
 * Full group of ten drawn as a clean 2 x 5 ten-frame tray holding ten real Fluent Emoji icons
 * plus a bold '10' badge, so big numbers (11 to 20) are genuinely grouped by ten, never faked
 * with a single icon.
 */
export function TenBundleArt({
  kind,
  faded = false,
  numbered,
}: {
  readonly kind: EmojiId;
  readonly faded?: boolean;
  /** Whether the tray says "10". */
  readonly numbered: boolean;
}) {
  const href = emojiUrl(kind);
  return (
    <svg className='stp-ten-svg' viewBox='0 0 212 106' aria-hidden='true' focusable='false'>
      <rect
        x='4'
        y='10'
        width='196'
        height='90'
        rx='16'
        fill={faded ? '#ffffff' : '#fffdf7'}
        fillOpacity={faded ? 0.52 : 0.94}
        stroke={faded ? '#5d7362' : '#2c5fae'}
        strokeWidth='3.5'
        strokeDasharray={faded ? '8 6' : undefined}
      />
      {/* Subtle 2 x 5 grid dividers */}
      <line x1='16' y1='55' x2='188' y2='55' stroke='#d4dfd2' strokeWidth='2' opacity={faded ? 0.5 : 0.85} />
      {Array.from({ length: 10 }, (_, idx) => {
        const col = idx % 5;
        const row = Math.floor(idx / 5);
        const x = 14 + col * 36;
        const y = 18 + row * 40;
        return <image key={idx} href={href} x={x} y={y} width='32' height='32' opacity={faded ? 0.28 : 1} />;
      })}
      {numbered && (
        <>
          <circle cx='192' cy='20' r='16' fill={faded ? '#6d8274' : '#2c5fae'} stroke='#ffffff' strokeWidth='3' />
          <text
            x='192'
            y='25'
            textAnchor='middle'
            fill='#ffffff'
            fontSize='15'
            fontWeight='700'
            fontFamily='var(--wk-font-family)'
          >
            {formatInteger(10)}
          </text>
        </>
      )}
    </svg>
  );
}

/** Faint dashed outline left behind where an object moved away or waits to arrive. */
export function GhostSpotArt({ kind }: { readonly kind: EmojiId }) {
  const href = emojiUrl(kind);
  return (
    <svg className='stp-ghost-svg' viewBox='0 0 80 80' aria-hidden='true' focusable='false'>
      <circle
        cx='40'
        cy='40'
        r='34'
        fill='#ffffff'
        fillOpacity='0.52'
        stroke='#385442'
        strokeWidth='3.5'
        strokeDasharray='7 5'
      />
      <image href={href} x='14' y='14' width='52' height='52' opacity='0.24' />
    </svg>
  );
}
