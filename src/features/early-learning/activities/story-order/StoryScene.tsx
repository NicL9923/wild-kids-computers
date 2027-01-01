import type { ReactNode } from 'react';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import type { BeatIndex, StoryId } from './stories.ts';

/**
 * Original flat SVG story scenes, 160 by 120 units, paired with one clear Emoji hero per card.
 * Each beat is visually distinct so ages 3 to 5 can tell beginning, middle, and end without
 * reading a word.
 */

const INK = '#2b2420';

interface BeatVisual {
  readonly hero: EmojiId;
  readonly heroX: string;
  readonly heroY: string;
  readonly heroSize?: string;
  readonly scene: () => ReactNode;
}

const SCENES: Readonly<Record<StoryId, Readonly<Record<BeatIndex, BeatVisual>>>> = {
  'muddy-boots': {
    0: {
      hero: 'dog',
      heroX: '30%',
      heroY: '48%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='72' width='160' height='48' fill='#8cc372' />
          <ellipse cx='112' cy='96' rx='36' ry='14' fill='#5b9ed9' stroke='#2c5fae' strokeWidth='2.5' />
          <ellipse cx='104' cy='93' rx='14' ry='4' fill='#bfe0ef' />
        </>
      ),
    },
    1: {
      hero: 'dog',
      heroX: '50%',
      heroY: '54%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='72' width='160' height='48' fill='#8cc372' />
          <ellipse cx='80' cy='96' rx='46' ry='16' fill='#7c5333' stroke={INK} strokeWidth='2.5' />
          <path
            d='M36 74l-12-16M124 74l12-16M48 64l-6-18M112 64l6-18'
            stroke='#7c5333'
            strokeWidth='5'
            strokeLinecap='round'
          />
          <circle cx='28' cy='50' r='5' fill='#7c5333' />
          <circle cx='132' cy='50' r='5' fill='#7c5333' />
        </>
      ),
    },
    2: {
      hero: 'dog',
      heroX: '50%',
      heroY: '42%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#eef5fa' />
          <rect x='22' y='62' width='116' height='42' rx='16' fill='#ffffff' stroke='#4b86c9' strokeWidth='3.5' />
          <circle cx='44' cy='58' r='12' fill='#dff1fa' stroke='#7fb0dc' strokeWidth='2' />
          <circle cx='116' cy='56' r='13' fill='#dff1fa' stroke='#7fb0dc' strokeWidth='2' />
          <circle cx='34' cy='32' r='8' fill='#dff1fa' stroke='#7fb0dc' strokeWidth='2' />
          <circle cx='126' cy='28' r='9' fill='#dff1fa' stroke='#7fb0dc' strokeWidth='2' />
        </>
      ),
    },
    3: {
      hero: 'dog',
      heroX: '50%',
      heroY: '48%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#f6efe4' />
          <rect x='18' y='62' width='124' height='40' rx='10' fill='#5b8fd9' stroke={INK} strokeWidth='3' />
          <ellipse cx='42' cy='62' rx='18' ry='10' fill='#ffffff' stroke={INK} strokeWidth='2.5' />
          <circle cx='126' cy='28' r='12' fill='#f5c542' />
        </>
      ),
    },
  },
  'pancake-tower': {
    0: {
      hero: 'bear',
      heroX: '34%',
      heroY: '44%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#fdf5e6' />
          <rect y='82' width='160' height='38' fill='#d7b58c' />
          <path d='M78 66h56c-2 22-14 32-28 32s-26-10-28-32z' fill='#4b86c9' stroke={INK} strokeWidth='3' />
          <ellipse cx='106' cy='66' rx='26' ry='7' fill='#f7e3a8' stroke={INK} strokeWidth='2' />
          <path d='M118 42l-10 26' stroke='#8f5b34' strokeWidth='5' strokeLinecap='round' />
        </>
      ),
    },
    1: {
      hero: 'bear',
      heroX: '28%',
      heroY: '48%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#fdf5e6' />
          <rect y='88' width='160' height='32' fill='#d7b58c' />
          <ellipse cx='108' cy='96' rx='36' ry='9' fill='#ffffff' stroke={INK} strokeWidth='2.5' />
          {[86, 74, 62, 50, 38].map((y) => (
            <ellipse key={y} cx='108' cy={y} rx='26' ry='7' fill='#e4a448' stroke={INK} strokeWidth='2.5' />
          ))}
          <rect x='100' y='28' width='16' height='8' rx='2' fill='#f6d95b' stroke={INK} strokeWidth='2' />
        </>
      ),
    },
    2: {
      hero: 'bear',
      heroX: '28%',
      heroY: '50%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#fdf5e6' />
          <rect y='88' width='160' height='32' fill='#d7b58c' />
          <path d='M62 46h22M64 56l20-4M64 64l18 6' stroke='#6cb4e6' strokeWidth='3.5' strokeLinecap='round' />
          <ellipse
            cx='104'
            cy='92'
            rx='22'
            ry='7'
            fill='#e4a448'
            stroke={INK}
            strokeWidth='2.5'
            transform='rotate(-18 104 92)'
          />
          <ellipse
            cx='122'
            cy='68'
            rx='22'
            ry='7'
            fill='#e4a448'
            stroke={INK}
            strokeWidth='2.5'
            transform='rotate(28 122 68)'
          />
          <ellipse
            cx='108'
            cy='40'
            rx='20'
            ry='7'
            fill='#e4a448'
            stroke={INK}
            strokeWidth='2.5'
            transform='rotate(46 108 40)'
          />
        </>
      ),
    },
    3: {
      hero: 'bear',
      heroX: '34%',
      heroY: '48%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#fdf5e6' />
          <rect y='84' width='160' height='36' fill='#d7b58c' />
          <ellipse cx='106' cy='94' rx='36' ry='10' fill='#ffffff' stroke={INK} strokeWidth='2.5' />
          <ellipse cx='106' cy='86' rx='24' ry='7' fill='#e4a448' stroke={INK} strokeWidth='2.5' />
          <ellipse cx='106' cy='76' rx='22' ry='7' fill='#e4a448' stroke={INK} strokeWidth='2.5' />
          <path d='M94 74c8 10 16 10 24 0' fill='#f2b632' stroke='#b97a16' strokeWidth='2' />
        </>
      ),
    },
  },
  'runaway-hat': {
    0: {
      hero: 'fox',
      heroX: '50%',
      heroY: '62%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='84' width='160' height='36' fill='#8cc372' />
          <rect x='64' y='14' width='32' height='24' rx='4' fill='#455a75' stroke={INK} strokeWidth='3' />
          <rect x='52' y='34' width='56' height='7' rx='3' fill='#455a75' stroke={INK} strokeWidth='3' />
          <rect x='64' y='28' width='32' height='6' fill='#e06d53' />
        </>
      ),
    },
    1: {
      hero: 'fox',
      heroX: '28%',
      heroY: '64%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='86' width='160' height='34' fill='#8cc372' />
          <path
            d='M16 44c18-8 34-8 50 0M24 60c18-8 32-8 46 0'
            fill='none'
            stroke='#6ca3cc'
            strokeWidth='3.5'
            strokeLinecap='round'
          />
          <rect x='114' y='52' width='16' height='40' fill='#7a5230' stroke={INK} strokeWidth='2.5' />
          <circle cx='122' cy='40' r='26' fill='#4f9a4a' stroke={INK} strokeWidth='3' />
          <g transform='translate(106 16) rotate(14)'>
            <rect x='4' y='0' width='22' height='16' rx='3' fill='#455a75' stroke={INK} strokeWidth='2.5' />
            <rect x='-2' y='14' width='34' height='5' rx='2' fill='#455a75' stroke={INK} strokeWidth='2.5' />
          </g>
        </>
      ),
    },
    2: {
      hero: 'fox',
      heroX: '48%',
      heroY: '66%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='88' width='160' height='32' fill='#8cc372' />
          <ellipse cx='96' cy='24' rx='16' ry='10' fill='#4b86c9' stroke={INK} strokeWidth='2.5' />
          <path d='M80 24l-10-4 8 8z' fill='#f2b632' />
          <path d='M80 34v18' stroke='#6ca3cc' strokeWidth='2.5' strokeDasharray='4 4' />
          <rect x='68' y='28' width='22' height='15' rx='3' fill='#455a75' stroke={INK} strokeWidth='2.5' />
          <rect x='62' y='41' width='34' height='5' rx='2' fill='#455a75' stroke={INK} strokeWidth='2.5' />
        </>
      ),
    },
    3: {
      hero: 'fox',
      heroX: '50%',
      heroY: '62%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='86' width='160' height='34' fill='#8cc372' />
          <rect x='64' y='14' width='32' height='22' rx='4' fill='#455a75' stroke={INK} strokeWidth='3' />
          <rect x='52' y='32' width='56' height='7' rx='3' fill='#455a75' stroke={INK} strokeWidth='3' />
          <path d='M62 39c0 24 36 24 36 0' fill='none' stroke='#d55e00' strokeWidth='4' />
          <circle cx='80' cy='56' r='5' fill='#d55e00' />
        </>
      ),
    },
  },
  'sleepy-snail': {
    0: {
      hero: 'snail',
      heroX: '34%',
      heroY: '62%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#dff1fa' />
          <rect y='84' width='160' height='36' fill='#8cc372' />
          <path d='M84 62c0-18 44-18 44 0' fill='none' stroke='#8f5b34' strokeWidth='4' />
          <rect x='82' y='62' width='48' height='30' rx='6' fill='#c9935b' stroke={INK} strokeWidth='3' />
          <circle cx='106' cy='56' r='10' fill='#e04f4f' stroke={INK} strokeWidth='2.5' />
          <path d='M100 46l6 4 6-4' fill='#3f9a4c' />
        </>
      ),
    },
    1: {
      hero: 'snail',
      heroX: '54%',
      heroY: '54%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#dff1fa' />
          <circle cx='132' cy='24' r='14' fill='#f5c542' />
          <path d='M0 120Q84 26 160 120Z' fill='#7cbf5e' stroke='#3f7a2c' strokeWidth='3' />
        </>
      ),
    },
    2: {
      hero: 'snail',
      heroX: '36%',
      heroY: '50%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#dff1fa' />
          <path d='M0 120Q80 54 160 120Z' fill='#7cbf5e' stroke='#3f7a2c' strokeWidth='3' />
          <rect x='64' y='74' width='56' height='16' rx='4' fill='#f4f1ea' stroke='#e04f4f' strokeWidth='2.5' />
          <circle cx='84' cy='68' r='9' fill='#e04f4f' stroke={INK} strokeWidth='2' />
          <circle cx='116' cy='66' r='11' fill='#e04f4f' stroke={INK} strokeWidth='2.5' />
          <circle cx='112' cy='64' r='2.5' fill={INK} />
          <circle cx='120' cy='68' r='2.5' fill={INK} />
        </>
      ),
    },
    3: {
      hero: 'snail',
      heroX: '48%',
      heroY: '66%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#e8f3d9' />
          <rect y='88' width='160' height='32' fill='#7cbf5e' />
          <path d='M24 54C46 18 118 18 138 54C112 62 48 62 24 54Z' fill='#3f9a4c' stroke={INK} strokeWidth='3' />
          <path d='M80 28v64' stroke='#2f7a45' strokeWidth='4' />
        </>
      ),
    },
  },
  'duck-umbrella': {
    0: {
      hero: 'duck',
      heroX: '48%',
      heroY: '60%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='86' width='160' height='34' fill='#8cc372' />
          <circle cx='124' cy='28' r='16' fill='#f5c542' />
          <ellipse cx='48' cy='28' rx='22' ry='12' fill='#ffffff' />
        </>
      ),
    },
    1: {
      hero: 'duck',
      heroX: '48%',
      heroY: '62%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#9bb6cc' />
          <rect y='86' width='160' height='34' fill='#6d9b58' />
          <ellipse cx='80' cy='24' rx='54' ry='16' fill='#5a6b7c' />
          <path
            d='M36 46l-4 14M62 48l-4 14M98 48l-4 14M124 46l-4 14M48 66l-4 12M112 66l-4 12'
            stroke='#2c5fae'
            strokeWidth='3.5'
            strokeLinecap='round'
          />
        </>
      ),
    },
    2: {
      hero: 'duck',
      heroX: '50%',
      heroY: '66%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#9bb6cc' />
          <rect y='88' width='160' height='32' fill='#6d9b58' />
          <path d='M36 52a44 34 0 0 1 88 0z' fill='#e0553f' stroke={INK} strokeWidth='3' />
          <path d='M80 52v34c0 6-8 6-8 0' fill='none' stroke={INK} strokeWidth='3.5' strokeLinecap='round' />
          <path d='M24 24l-4 12M136 24l-4 12' stroke='#2c5fae' strokeWidth='3' strokeLinecap='round' />
        </>
      ),
    },
    3: {
      hero: 'duck',
      heroX: '50%',
      heroY: '66%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <path d='M20 88a60 60 0 0 1 120 0' fill='none' stroke='#e0553f' strokeWidth='7' />
          <path d='M27 88a53 53 0 0 1 106 0' fill='none' stroke='#f5c542' strokeWidth='7' />
          <path d='M34 88a46 46 0 0 1 92 0' fill='none' stroke='#4b86c9' strokeWidth='7' />
          <rect y='86' width='160' height='34' fill='#8cc372' />
        </>
      ),
    },
  },
  'cat-sock': {
    0: {
      hero: 'cat',
      heroX: '34%',
      heroY: '56%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#f8f1e5' />
          <rect y='86' width='160' height='34' fill='#d7b58c' />
          <rect x='82' y='62' width='52' height='32' rx='8' fill='#c9935b' stroke={INK} strokeWidth='3' />
          <path d='M98 42v24h16v-8h-8V42z' fill='#d55e00' stroke={INK} strokeWidth='2.5' />
        </>
      ),
    },
    1: {
      hero: 'cat',
      heroX: '30%',
      heroY: '62%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#f8f1e5' />
          <rect y='84' width='160' height='36' fill='#d7b58c' />
          <rect x='66' y='34' width='80' height='40' rx='8' fill='#4b86c9' stroke={INK} strokeWidth='3' />
          <rect x='74' y='74' width='8' height='16' fill='#7a5230' />
          <rect x='130' y='74' width='8' height='16' fill='#7a5230' />
          <circle cx='66' cy='96' r='3.5' fill={INK} />
          <circle cx='82' cy='92' r='3.5' fill={INK} />
          <circle cx='98' cy='96' r='3.5' fill={INK} />
          <circle cx='114' cy='92' r='3.5' fill={INK} />
        </>
      ),
    },
    2: {
      hero: 'mouse',
      heroX: '54%',
      heroY: '48%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#f8f1e5' />
          <rect y='86' width='160' height='34' fill='#d7b58c' />
          <path d='M36 74h76c14 0 20 14 10 22H44c-12 0-16-22-8-22z' fill='#d55e00' stroke={INK} strokeWidth='3' />
          <path d='M60 74v22M84 74v22' stroke='#f5c542' strokeWidth='5' />
        </>
      ),
    },
    3: {
      hero: 'cat',
      heroX: '34%',
      heroY: '56%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#f8f1e5' />
          <rect y='86' width='160' height='34' fill='#d7b58c' />
          <rect x='84' y='66' width='52' height='26' rx='8' fill='#7fb0dc' stroke={INK} strokeWidth='3' />
          <path d='M66 44v24h16v-8h-8V44z' fill='#d55e00' stroke={INK} strokeWidth='2.5' />
        </>
      ),
    },
  },
  'penguin-sled': {
    0: {
      hero: 'penguin',
      heroX: '48%',
      heroY: '42%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#dff1fa' />
          <path d='M0 64Q54 54 102 88L160 120H0Z' fill='#ffffff' stroke='#7fb0dc' strokeWidth='3' />
          <rect x='86' y='52' width='36' height='9' rx='3' fill='#c8402f' stroke={INK} strokeWidth='2.5' />
        </>
      ),
    },
    1: {
      hero: 'penguin',
      heroX: '54%',
      heroY: '54%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#dff1fa' />
          <path d='M0 30L160 104V120H0Z' fill='#ffffff' stroke='#7fb0dc' strokeWidth='3' />
          <path d='M22 30l24 12M16 44l24 12' stroke='#6ca3cc' strokeWidth='3.5' strokeLinecap='round' />
          <ellipse cx='126' cy='96' rx='28' ry='18' fill='#eef7fc' stroke='#7fb0dc' strokeWidth='3' />
        </>
      ),
    },
    2: {
      hero: 'penguin',
      heroX: '50%',
      heroY: '54%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#dff1fa' />
          <rect y='84' width='160' height='36' fill='#ffffff' />
          <circle cx='80' cy='76' r='32' fill='#ffffff' stroke='#7fb0dc' strokeWidth='3' />
          <circle cx='80' cy='38' r='22' fill='#ffffff' stroke='#7fb0dc' strokeWidth='3' />
        </>
      ),
    },
    3: {
      hero: 'penguin',
      heroX: '54%',
      heroY: '54%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#dff1fa' />
          <path d='M0 98L160 44V120H0Z' fill='#ffffff' stroke='#7fb0dc' strokeWidth='3' />
          <rect x='26' y='84' width='34' height='8' rx='3' fill='#c8402f' stroke={INK} strokeWidth='2.5' />
          <path d='M60 88l22-14' stroke={INK} strokeWidth='2.5' />
        </>
      ),
    },
  },
  'frog-band': {
    0: {
      hero: 'frog',
      heroX: '34%',
      heroY: '56%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='78' width='160' height='42' fill='#4f9fd6' />
          <rect x='70' y='66' width='68' height='24' rx='10' fill='#8f5b34' stroke={INK} strokeWidth='3' />
          <ellipse cx='136' cy='78' rx='6' ry='11' fill='#4a2c15' stroke={INK} strokeWidth='2.5' />
        </>
      ),
    },
    1: {
      hero: 'frog',
      heroX: '50%',
      heroY: '48%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='82' width='160' height='38' fill='#4f9fd6' />
          <rect x='36' y='74' width='88' height='24' rx='10' fill='#8f5b34' stroke={INK} strokeWidth='3' />
          <path
            d='M36 40c-8-6-8-14 0-20M124 40c8-6 8-14 0-20M22 48c-10-10-10-24 0-34M138 48c10-10 10-24 0-34'
            fill='none'
            stroke='#d55e00'
            strokeWidth='4'
            strokeLinecap='round'
          />
        </>
      ),
    },
    2: {
      hero: 'frog',
      heroX: '50%',
      heroY: '52%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#cfe9f6' />
          <rect y='82' width='160' height='38' fill='#4f9fd6' />
          <rect x='46' y='76' width='68' height='22' rx='9' fill='#8f5b34' stroke={INK} strokeWidth='3' />
          <circle cx='34' cy='28' r='7' fill='#2c5fae' />
          <path d='M41 28V10l14-4v18' fill='none' stroke='#2c5fae' strokeWidth='3.5' />
          <circle cx='120' cy='34' r='7' fill='#d55e00' />
          <path d='M127 34V16' fill='none' stroke='#d55e00' strokeWidth='3.5' />
        </>
      ),
    },
    3: {
      hero: 'frog',
      heroX: '50%',
      heroY: '60%',
      scene: () => (
        <>
          <rect width='160' height='120' fill='#2b395c' />
          <circle cx='124' cy='28' r='16' fill='#f6e6a8' />
          <rect y='82' width='160' height='38' fill='#2f6cd0' />
          <ellipse cx='80' cy='96' rx='36' ry='10' fill='#3f9a4c' stroke={INK} strokeWidth='2.5' />
          <circle cx='34' cy='26' r='3' fill='#f6e6a8' />
          <circle cx='66' cy='18' r='3' fill='#f6e6a8' />
        </>
      ),
    },
  },
};

export function StoryScene({ storyId, beat }: { storyId: StoryId; beat: BeatIndex }) {
  const visual = SCENES[storyId][beat];
  return (
    <span className='so-scene' aria-hidden='true'>
      <svg className='so-scene-bg' viewBox='0 0 160 120' preserveAspectRatio='xMidYMid slice' focusable='false'>
        {visual.scene()}
      </svg>
      <span
        className='so-scene-hero'
        style={{
          left: visual.heroX,
          top: visual.heroY,
          width: visual.heroSize ?? '38%',
        }}
      >
        <Emoji id={visual.hero} decorative />
      </span>
    </span>
  );
}
