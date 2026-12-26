import type { ReactNode } from 'react';

type BookGlyphName =
  | 'book'
  | 'openBook'
  | 'cover'
  | 'addPage'
  | 'copyPage'
  | 'turnBack'
  | 'turnNext'
  | 'fullText'
  | 'pictureAndText'
  | 'moveLeft'
  | 'moveRight';

const BOOK_GLYPHS: Readonly<Record<BookGlyphName, ReactNode>> = {
  book: (
    <>
      <path
        d='M5 4.5h12.5a2 2 0 0 1 2 2v13a1.5 1.5 0 0 1-1.5 1.5H6.5A2 2 0 0 1 4.5 19V6.5a2 2 0 0 1 2-2z'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
        strokeLinejoin='round'
      />
      <path d='M8.5 4.5v16.5M11.5 9.5h4.5M11.5 13h3.5' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
    </>
  ),
  openBook: (
    <>
      <path
        d='M12 6.5C9.5 5 6 4.8 3 5.5v13c3-.6 6.5-.4 9 1 2.5-1.4 6-1.6 9-1v-13c-3-.7-6.5-.5-9 1z'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
        strokeLinejoin='round'
      />
      <path d='M12 6.5v13' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
    </>
  ),
  cover: (
    <>
      <rect x='4.5' y='3.5' width='15' height='17' rx='2' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path d='M8.5 8.5h7M8.5 12h7M10 15.5h4' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
    </>
  ),
  addPage: (
    <>
      <rect x='4.5' y='3.5' width='15' height='17' rx='2' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path d='M12 8.5v7M8.5 12h7' stroke='currentColor' strokeWidth='2.4' strokeLinecap='round' />
    </>
  ),
  copyPage: (
    <>
      <rect x='7.5' y='3.5' width='12' height='14' rx='2' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path
        d='M4.5 8v10.5a2 2 0 0 0 2 2H15'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </>
  ),
  turnBack: (
    <path
      d='M15 5l-7 7 7 7'
      fill='none'
      stroke='currentColor'
      strokeWidth='2.8'
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  ),
  turnNext: (
    <path
      d='M9 5l7 7-7 7'
      fill='none'
      stroke='currentColor'
      strokeWidth='2.8'
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  ),
  fullText: (
    <>
      <rect x='4' y='3.5' width='16' height='17' rx='2' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <path d='M7.5 8.5h9M7.5 12h9M7.5 15.5h6' stroke='currentColor' strokeWidth='2.2' strokeLinecap='round' />
    </>
  ),
  pictureAndText: (
    <>
      <rect x='4' y='3.5' width='16' height='17' rx='2' fill='none' stroke='currentColor' strokeWidth='2.2' />
      <rect x='7' y='6.5' width='10' height='6' rx='1' fill='currentColor' opacity='0.35' />
      <path d='M7.5 15.5h9M7.5 18h6' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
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

export function BookGlyph({ name }: { name: BookGlyphName }) {
  return (
    <svg className='wk-paint-glyph' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
      {BOOK_GLYPHS[name]}
    </svg>
  );
}
