import type { ReactNode } from 'react';

type MovieGlyphName =
  | 'film'
  | 'play'
  | 'stop'
  | 'stepBack'
  | 'stepNext'
  | 'addFrame'
  | 'copyFrame'
  | 'ghost'
  | 'moveLeft'
  | 'moveRight';

const MOVIE_GLYPHS: Readonly<Record<MovieGlyphName, ReactNode>> = {
  film: (
    <>
      <rect x='2.5' y='4.5' width='19' height='15' rx='2.5' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path d='M7 4.5v15M17 4.5v15M2.5 9.5H7M2.5 14.5H7M17 9.5h4.5M17 14.5h4.5' stroke='currentColor' strokeWidth='2' />
      <path d='M10.5 9.2l4.2 2.8-4.2 2.8z' fill='currentColor' />
    </>
  ),
  play: (
    <path
      d='M7 4.5l12.5 7.5L7 19.5z'
      fill='currentColor'
      stroke='currentColor'
      strokeWidth='1.5'
      strokeLinejoin='round'
    />
  ),
  stop: <rect x='5.5' y='5.5' width='13' height='13' rx='2' fill='currentColor' />,
  stepBack: (
    <>
      <path d='M17 5l-9 7 9 7z' fill='currentColor' />
      <path d='M6 5v14' stroke='currentColor' strokeWidth='2.8' strokeLinecap='round' />
    </>
  ),
  stepNext: (
    <>
      <path d='M7 5l9 7-9 7z' fill='currentColor' />
      <path d='M18 5v14' stroke='currentColor' strokeWidth='2.8' strokeLinecap='round' />
    </>
  ),
  addFrame: (
    <>
      <rect x='3.5' y='4.5' width='17' height='15' rx='2.5' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path d='M12 8.5v7M8.5 12h7' stroke='currentColor' strokeWidth='2.6' strokeLinecap='round' />
    </>
  ),
  copyFrame: (
    <>
      <rect x='7' y='3.5' width='13' height='13' rx='2' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path
        d='M4 8.5v10a2 2 0 0 0 2 2h10'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </>
  ),
  ghost: (
    <>
      <rect
        x='3.5'
        y='6.5'
        width='12'
        height='12'
        rx='2'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeDasharray='3 2.5'
        opacity='0.65'
      />
      <rect x='8.5' y='3.5' width='12' height='12' rx='2' fill='none' stroke='currentColor' strokeWidth='2.4' />
    </>
  ),
  moveLeft: (
    <path
      d='M15 5l-7 7 7 7M8.5 12H20'
      fill='none'
      stroke='currentColor'
      strokeWidth='2.6'
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  ),
  moveRight: (
    <path
      d='M9 5l7 7-7 7M15.5 12H4'
      fill='none'
      stroke='currentColor'
      strokeWidth='2.6'
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  ),
};

export function MovieGlyph({ name }: { name: MovieGlyphName }) {
  return (
    <svg className='wk-paint-glyph' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
      {MOVIE_GLYPHS[name]}
    </svg>
  );
}
