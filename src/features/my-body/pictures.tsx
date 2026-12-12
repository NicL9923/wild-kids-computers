import type { ReactNode } from 'react';
import type { PictureId } from './parts.ts';
import { SKIN_TONES } from './parts.ts';

/**
 * Original pictures for My body. People use one of four complexions. Organs are friendly symbols
 * (a heart shape, two soft lungs, a simple brain, a pouch, a bone, a bending arm), not medical
 * drawings. Habits are everyday objects. No picture shows blood, injury, or private parts.
 */

const SKIN = ['#f6d3bc', '#e8b48a', '#c68642', '#8d5524'] as const;
const HAIR = '#3d2b24';
const SHIRT = '#3d7ec9';
const PANTS = '#3f8a4c';
const SHOE = '#5c4636';

function complexion(tone: number): string {
  const index = ((tone % SKIN_TONES) + SKIN_TONES) % SKIN_TONES;
  return SKIN[index] ?? SKIN[0];
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg className='mb-picture' viewBox='0 0 100 100' aria-hidden='true'>
      {children}
    </svg>
  );
}

function face(tone: number, hair: ReactNode) {
  const fill = complexion(tone);
  return (
    <Frame>
      {hair}
      <circle cx='50' cy='58' r='30' fill={fill} stroke='currentColor' strokeWidth='3' />
      <circle cx='40' cy='54' r='3.2' fill='currentColor' />
      <circle cx='60' cy='54' r='3.2' fill='currentColor' />
      <path d='M40 68c4 6 16 6 20 0' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' />
    </Frame>
  );
}

function Head({ tone }: { tone: number }) {
  return face(tone, <path d='M24 52c0-22 12-36 26-36s26 14 26 36c-6-8-14-12-26-12s-20 4-26 12z' fill={HAIR} />);
}

function Hair() {
  return (
    <Frame>
      <path
        d='M18 62c2-30 16-48 32-48s30 18 32 48c-8-16-18-24-32-24S26 46 18 62z'
        fill={HAIR}
        stroke='currentColor'
        strokeWidth='3'
      />
      <path d='M22 58c6 10 14 8 18 0M60 58c4 10 12 8 18 0' fill={HAIR} />
    </Frame>
  );
}

function Eyes() {
  return (
    <Frame>
      <ellipse cx='32' cy='50' rx='16' ry='18' fill='#fff' stroke='currentColor' strokeWidth='3' />
      <ellipse cx='68' cy='50' rx='16' ry='18' fill='#fff' stroke='currentColor' strokeWidth='3' />
      <circle cx='34' cy='52' r='7' fill='#3d6eb5' />
      <circle cx='70' cy='52' r='7' fill='#3d6eb5' />
      <circle cx='34' cy='52' r='3.2' fill='currentColor' />
      <circle cx='70' cy='52' r='3.2' fill='currentColor' />
      <circle cx='37' cy='48' r='2' fill='#fff' />
      <circle cx='73' cy='48' r='2' fill='#fff' />
    </Frame>
  );
}

function Ears({ tone }: { tone: number }) {
  const fill = complexion(tone);
  return (
    <Frame>
      <ellipse cx='28' cy='50' rx='16' ry='22' fill={fill} stroke='currentColor' strokeWidth='3' />
      <ellipse cx='72' cy='50' rx='16' ry='22' fill={fill} stroke='currentColor' strokeWidth='3' />
      <ellipse cx='28' cy='52' rx='7' ry='12' fill='none' stroke='currentColor' strokeWidth='3' />
      <ellipse cx='72' cy='52' rx='7' ry='12' fill='none' stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Nose({ tone }: { tone: number }) {
  const fill = complexion(tone);
  return (
    <Frame>
      <path
        d='M50 16c8 18 10 32 10 44 0 10-4 16-10 16s-10-6-10-16c0-12 2-26 10-44z'
        fill={fill}
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
      <ellipse cx='38' cy='72' rx='8' ry='6' fill={fill} stroke='currentColor' strokeWidth='3' />
      <ellipse cx='62' cy='72' rx='8' ry='6' fill={fill} stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Mouth() {
  return (
    <Frame>
      <path
        d='M16 42c8 28 60 28 68 0-8 10-18 16-34 16S24 52 16 42z'
        fill='#e07a8a'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
      <path d='M28 48c8 8 36 8 44 0' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' />
    </Frame>
  );
}

function Hand({ tone }: { tone: number }) {
  const fill = complexion(tone);
  return (
    <Frame>
      <rect x='34' y='10' width='11' height='32' rx='5' fill={fill} stroke='currentColor' strokeWidth='3' />
      <rect x='47' y='6' width='11' height='36' rx='5' fill={fill} stroke='currentColor' strokeWidth='3' />
      <rect x='60' y='10' width='11' height='32' rx='5' fill={fill} stroke='currentColor' strokeWidth='3' />
      <rect x='73' y='16' width='10' height='26' rx='5' fill={fill} stroke='currentColor' strokeWidth='3' />
      <ellipse cx='24' cy='52' rx='10' ry='14' fill={fill} stroke='currentColor' strokeWidth='3' />
      <path
        d='M16 62c2 16 14 24 32 24h22c12 0 20-8 20-18v-12H30c-8 2-12 6-14 6z'
        fill={fill}
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
    </Frame>
  );
}

function Foot() {
  return (
    <Frame>
      <path
        d='M14 58c6-8 18-14 34-14h18c16 0 24 8 24 18 0 12-12 20-28 20H36c-16 0-26-8-22-24z'
        fill={SHOE}
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
      <path d='M18 62h64' stroke='#e6d3b0' strokeWidth='4' strokeLinecap='round' />
      <path d='M62 44c8-10 18-12 22-4' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' />
    </Frame>
  );
}

function Tummy() {
  return (
    <Frame>
      <rect x='6' y='40' width='20' height='16' rx='8' fill={SHIRT} stroke='currentColor' strokeWidth='3' />
      <rect x='74' y='40' width='20' height='16' rx='8' fill={SHIRT} stroke='currentColor' strokeWidth='3' />
      <ellipse cx='50' cy='58' rx='30' ry='32' fill={SHIRT} stroke='currentColor' strokeWidth='3' />
      <path d='M34 38c6 12 26 12 32 0' fill='#f4e2c4' stroke='currentColor' strokeWidth='3' />
      <path d='M44 66c3 5 9 5 12 0' fill='none' stroke='#f4e2c4' strokeWidth='3' strokeLinecap='round' />
    </Frame>
  );
}

function Arm({ tone }: { tone: number }) {
  const fill = complexion(tone);
  return (
    <Frame>
      <rect x='38' y='8' width='24' height='52' rx='12' fill={SHIRT} stroke='currentColor' strokeWidth='3' />
      <rect x='40' y='48' width='20' height='28' rx='10' fill={fill} stroke='currentColor' strokeWidth='3' />
      <ellipse cx='50' cy='84' rx='14' ry='10' fill={fill} stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Leg() {
  return (
    <Frame>
      <rect x='36' y='8' width='28' height='58' rx='14' fill={PANTS} stroke='currentColor' strokeWidth='3' />
      <ellipse cx='50' cy='78' rx='22' ry='12' fill={SHOE} stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Heart() {
  return (
    <Frame>
      <path
        d='M50 82C18 60 12 42 12 30 12 18 22 10 34 10c8 0 14 4 16 12 2-8 8-12 16-12 12 0 22 8 22 20 0 12-6 30-38 52z'
        fill='#e15b62'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
    </Frame>
  );
}

function Lungs() {
  return (
    <Frame>
      <ellipse cx='32' cy='58' rx='18' ry='28' fill='#f3a8b8' stroke='currentColor' strokeWidth='3' />
      <ellipse cx='68' cy='58' rx='18' ry='28' fill='#f3a8b8' stroke='currentColor' strokeWidth='3' />
      <path d='M50 18v16' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
      <path
        d='M50 34c-8 4-12 8-14 12M50 34c8 4 12 8 14 12'
        fill='none'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinecap='round'
      />
    </Frame>
  );
}

function Brain() {
  return (
    <Frame>
      <path
        d='M30 58c-10-4-14-16-10-26 4-12 18-18 30-14 4-10 18-14 28-8 12 8 14 24 6 36 8 6 8 18 0 26-8 8-22 10-32 4-8 8-22 8-32 0-6-6-8-12 0-18z'
        fill='#f0b7c8'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
      <path
        d='M38 40c8 4 10 12 6 18M62 36c6 6 6 16 0 24M50 28v36'
        fill='none'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinecap='round'
      />
    </Frame>
  );
}

function Stomach() {
  return (
    <Frame>
      <path
        d='M34 18h20c16 0 28 10 28 24 0 20-14 28-28 36-10 6-16 14-16 14H28C16 78 12 62 18 48 22 38 18 28 22 18h12z'
        fill='#f0b07a'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
    </Frame>
  );
}

function Bones() {
  return (
    <Frame>
      <rect x='22' y='42' width='56' height='16' rx='8' fill='#f4efe4' stroke='currentColor' strokeWidth='3' />
      <circle cx='22' cy='42' r='10' fill='#f4efe4' stroke='currentColor' strokeWidth='3' />
      <circle cx='22' cy='58' r='10' fill='#f4efe4' stroke='currentColor' strokeWidth='3' />
      <circle cx='78' cy='42' r='10' fill='#f4efe4' stroke='currentColor' strokeWidth='3' />
      <circle cx='78' cy='58' r='10' fill='#f4efe4' stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Muscles({ tone }: { tone: number }) {
  const fill = complexion(tone);
  return (
    <Frame>
      <rect x='12' y='30' width='40' height='18' rx='9' fill={SHIRT} stroke='currentColor' strokeWidth='3' />
      <rect x='40' y='46' width='18' height='32' rx='9' fill={fill} stroke='currentColor' strokeWidth='3' />
      <circle cx='49' cy='84' r='11' fill={fill} stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Wash({ tone }: { tone: number }) {
  const fill = complexion(tone);
  return (
    <Frame>
      <path
        d='M22 14c0 8 3 10 3 16M36 8c0 8 3 10 3 16M48 16c0 6 2 8 2 12'
        fill='none'
        stroke='#3d7ec9'
        strokeWidth='3'
        strokeLinecap='round'
      />
      <rect x='58' y='18' width='28' height='16' rx='4' fill='#f5c542' stroke='currentColor' strokeWidth='3' />
      <ellipse cx='34' cy='70' rx='18' ry='14' fill={fill} stroke='currentColor' strokeWidth='3' />
      <ellipse cx='64' cy='70' rx='18' ry='14' fill={fill} stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Brush() {
  return (
    <Frame>
      <rect x='22' y='18' width='16' height='54' rx='7' fill='#3d7ec9' stroke='currentColor' strokeWidth='3' />
      <rect x='16' y='10' width='28' height='16' rx='3' fill='#f4efe4' stroke='currentColor' strokeWidth='3' />
      <ellipse cx='72' cy='58' rx='16' ry='24' fill='#fff' stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Drink() {
  return (
    <Frame>
      <path
        d='M30 28h40l-6 48a12 12 0 0 1-12 8H48a12 12 0 0 1-12-8z'
        fill='#d7ecf8'
        stroke='currentColor'
        strokeWidth='3'
      />
      <path d='M34 44h32' stroke='#3d7ec9' strokeWidth='6' strokeLinecap='round' />
      <path d='M62 28c10-2 16-12 14-20' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' />
    </Frame>
  );
}

function Sleep() {
  return (
    <Frame>
      <path
        d='M18 62h64v16a10 10 0 0 1-10 10H28a10 10 0 0 1-10-10z'
        fill='#6f8fd4'
        stroke='currentColor'
        strokeWidth='3'
      />
      <rect x='22' y='48' width='28' height='16' rx='6' fill='#f7eedc' stroke='currentColor' strokeWidth='3' />
      <path d='M70 22a16 16 0 1 0 0 28 12 12 0 1 1 0-28z' fill='#f5c542' stroke='currentColor' strokeWidth='3' />
    </Frame>
  );
}

function Move() {
  return (
    <Frame>
      <circle cx='36' cy='40' r='22' fill='#e15b62' stroke='currentColor' strokeWidth='3' />
      <path
        d='M58 62c4-12 16-18 28-12 10 5 14 14 6 22-10 10-24 12-34 2'
        fill={SHOE}
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
    </Frame>
  );
}

function Eat() {
  return (
    <Frame>
      <circle cx='50' cy='58' r='28' fill='#d64545' stroke='currentColor' strokeWidth='3' />
      <path d='M50 32c8-14 20-16 22-6' fill='none' stroke='#6b4a2a' strokeWidth='3' strokeLinecap='round' />
      <ellipse cx='68' cy='30' rx='10' ry='6' fill='#6fae58' transform='rotate(-25 68 30)' />
    </Frame>
  );
}

function Sun() {
  return (
    <Frame>
      <circle cx='50' cy='50' r='18' fill='#f5c542' stroke='currentColor' strokeWidth='3' />
      <path
        d='M50 14v10M50 76v10M14 50h10M76 50h10M24 24l8 8M68 68l8 8M76 24l-8 8M32 68l-8 8'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinecap='round'
      />
    </Frame>
  );
}

function Drum() {
  return (
    <Frame>
      <ellipse cx='50' cy='38' rx='28' ry='12' fill='#f3c7a0' stroke='currentColor' strokeWidth='3' />
      <path d='M22 38v28c0 8 12 16 28 16s28-8 28-16V38' fill='#c24d34' stroke='currentColor' strokeWidth='3' />
      <path d='M34 18l10 16M66 16L56 34' stroke='#e8d48a' strokeWidth='4' strokeLinecap='round' />
    </Frame>
  );
}

function Flower() {
  return (
    <Frame>
      <circle cx='50' cy='40' r='10' fill='#f5c542' stroke='currentColor' strokeWidth='3' />
      <circle cx='50' cy='22' r='10' fill='#e07a8a' stroke='currentColor' strokeWidth='3' />
      <circle cx='32' cy='34' r='10' fill='#e07a8a' stroke='currentColor' strokeWidth='3' />
      <circle cx='68' cy='34' r='10' fill='#e07a8a' stroke='currentColor' strokeWidth='3' />
      <circle cx='36' cy='54' r='10' fill='#e07a8a' stroke='currentColor' strokeWidth='3' />
      <circle cx='64' cy='54' r='10' fill='#e07a8a' stroke='currentColor' strokeWidth='3' />
      <path d='M50 64v24' stroke='#3f8a4c' strokeWidth='4' strokeLinecap='round' />
    </Frame>
  );
}

function Apple() {
  return (
    <Frame>
      <circle cx='50' cy='56' r='28' fill='#d64545' stroke='currentColor' strokeWidth='3' />
      <path d='M50 30c8-14 20-16 22-8' fill='none' stroke='#6b4a2a' strokeWidth='3' strokeLinecap='round' />
      <ellipse cx='64' cy='28' rx='8' ry='5' fill='#6fae58' transform='rotate(-30 64 28)' />
    </Frame>
  );
}

function Blanket() {
  return (
    <Frame>
      <path
        d='M12 42c10-12 18-8 26 2s16 12 26 0 16-14 24-2v40H12z'
        fill='#7eb0e0'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinejoin='round'
      />
      <path
        d='M14 58c8 6 16 4 24-2s16-8 24-2 16 8 24 2'
        fill='none'
        stroke='currentColor'
        strokeWidth='3'
        strokeLinecap='round'
      />
    </Frame>
  );
}

/** A body, habit, or sense-cue picture. `tone` picks a complexion for the people parts. */
export function BodyPicture({ id, tone = 0 }: { id: PictureId; tone?: number }) {
  switch (id) {
    case 'head':
      return <Head tone={tone} />;
    case 'hair':
      return <Hair />;
    case 'eyes':
      return <Eyes />;
    case 'ears':
      return <Ears tone={tone} />;
    case 'nose':
      return <Nose tone={tone} />;
    case 'mouth':
      return <Mouth />;
    case 'hand':
      return <Hand tone={tone} />;
    case 'foot':
      return <Foot />;
    case 'tummy':
      return <Tummy />;
    case 'arm':
      return <Arm tone={tone} />;
    case 'leg':
      return <Leg />;
    case 'heart':
      return <Heart />;
    case 'lungs':
      return <Lungs />;
    case 'brain':
      return <Brain />;
    case 'stomach':
      return <Stomach />;
    case 'bones':
      return <Bones />;
    case 'muscles':
      return <Muscles tone={tone} />;
    case 'wash':
      return <Wash tone={tone} />;
    case 'brush':
      return <Brush />;
    case 'drink':
      return <Drink />;
    case 'sleep':
      return <Sleep />;
    case 'move':
      return <Move />;
    case 'eat':
      return <Eat />;
    case 'sun':
      return <Sun />;
    case 'drum':
      return <Drum />;
    case 'flower':
      return <Flower />;
    case 'apple':
      return <Apple />;
    case 'blanket':
      return <Blanket />;
    default: {
      const never: never = id;
      return never;
    }
  }
}
