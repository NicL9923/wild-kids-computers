import type { ReactNode } from 'react';

type StickerGlyphName = 'scene' | 'stickers' | 'background' | 'copy' | 'turn' | 'bigger' | 'smaller' | 'front';

const STICKER_GLYPHS: Readonly<Record<StickerGlyphName, ReactNode>> = {
  scene: (
    <>
      <rect x='3.5' y='3.5' width='7' height='7' rx='1.8' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <rect x='13.5' y='3.5' width='7' height='7' rx='1.8' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <rect x='3.5' y='13.5' width='7' height='7' rx='1.8' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <rect x='13.5' y='13.5' width='7' height='7' rx='1.8' fill='none' stroke='currentColor' strokeWidth='2.2' />
    </>
  ),
  stickers: (
    <>
      <path
        d='M14 4H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h7l6-6V7a3 3 0 0 0-3-3z'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
        strokeLinejoin='round'
      />
      <path d='M14 20v-4a2 2 0 0 1 2-2h4' fill='none' stroke='currentColor' strokeWidth='2.2' strokeLinejoin='round' />
      <circle cx='9' cy='10' r='1.3' fill='currentColor' />
      <circle cx='14' cy='10' r='1.3' fill='currentColor' />
      <path d='M9 13.5c1.5 1.4 3.5 1.4 5 0' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
    </>
  ),
  background: (
    <>
      <rect x='3' y='4' width='18' height='16' rx='2.5' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <circle cx='16' cy='8.5' r='2' fill='currentColor' />
      <path
        d='M3.5 17.5l5-5.5 4.2 4 3.3-3 4.5 4.5'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
        strokeLinejoin='round'
      />
    </>
  ),
  copy: (
    <>
      <rect x='8' y='4' width='12' height='12' rx='2' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path
        d='M4 8.5V18a2 2 0 0 0 2 2h9.5'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </>
  ),
  turn: (
    <>
      <path
        d='M18.5 11A6.5 6.5 0 1 1 16 6.2'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.3'
        strokeLinecap='round'
      />
      <path
        d='M16.5 3.5v4h-4'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.3'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </>
  ),
  bigger: (
    <>
      <circle cx='12' cy='12' r='8.5' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path d='M12 8v8M8 12h8' stroke='currentColor' strokeWidth='2.4' strokeLinecap='round' />
    </>
  ),
  smaller: (
    <>
      <circle cx='12' cy='12' r='8.5' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path d='M8 12h8' stroke='currentColor' strokeWidth='2.4' strokeLinecap='round' />
    </>
  ),
  front: (
    <>
      <rect
        x='4'
        y='8.5'
        width='10.5'
        height='10.5'
        rx='2'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeDasharray='2.5 2'
      />
      <rect x='9.5' y='4.5' width='10.5' height='10.5' rx='2' fill='currentColor' />
    </>
  ),
};

export function StickerGlyph({ name }: { name: StickerGlyphName }) {
  return (
    <svg className='wk-paint-glyph' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
      {STICKER_GLYPHS[name]}
    </svg>
  );
}
