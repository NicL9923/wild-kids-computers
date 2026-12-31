import type { PostSchoolPathId } from '../../town/cedarCreek.ts';

/**
 * Seven original small SVG illustrations, one for each path after school.
 * Drawn in the app's warm study palette so every path has equal visual weight.
 */
export function PathIllustration({
  id,
  size = 'tab',
}: {
  readonly id: PostSchoolPathId;
  readonly size?: 'tab' | 'card';
}) {
  const cls = size === 'card' ? 'lp-path-art-card' : 'lp-path-art-tab';
  switch (id) {
    case 'college':
      return (
        <svg className={cls} viewBox='0 0 48 48' aria-hidden='true'>
          <path d='M6 20 24 10l18 10H6z' fill='#2c5fae' stroke='#243642' strokeWidth='2.5' strokeLinejoin='round' />
          <rect x='10' y='20' width='28' height='18' fill='#fdf6e8' stroke='#243642' strokeWidth='2.5' />
          <path d='M16 20v18M24 20v18M32 20v18M7 38h34' stroke='#243642' strokeWidth='2.5' strokeLinecap='round' />
        </svg>
      );
    case 'community-college':
      return (
        <svg className={cls} viewBox='0 0 48 48' aria-hidden='true'>
          <rect x='8' y='16' width='22' height='22' rx='3' fill='#e6f1ec' stroke='#243642' strokeWidth='2.5' />
          <path d='M13 22h12M13 28h12' stroke='#2e6e5e' strokeWidth='2.5' strokeLinecap='round' />
          <circle cx='35' cy='24' r='8' fill='#f5c542' stroke='#243642' strokeWidth='2.5' />
          <path
            d='M32 24h6m-2-3 3 3-3 3'
            fill='none'
            stroke='#243642'
            strokeWidth='2.2'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'trade-school':
      return (
        <svg className={cls} viewBox='0 0 48 48' aria-hidden='true'>
          <rect x='8' y='28' width='32' height='10' rx='3' fill='#d99f3f' stroke='#243642' strokeWidth='2.5' />
          <path d='M15 28V16a9 9 0 0 1 18 0v12' fill='#f5c542' stroke='#243642' strokeWidth='2.5' />
          <path d='M24 10v10' stroke='#243642' strokeWidth='2.5' strokeLinecap='round' />
          <path d='M14 33h20' stroke='#fffaf0' strokeWidth='2.5' strokeLinecap='round' />
        </svg>
      );
    case 'apprenticeship':
      return (
        <svg className={cls} viewBox='0 0 48 48' aria-hidden='true'>
          <path d='M14 34 32 16' stroke='#2c5fae' strokeWidth='6' strokeLinecap='round' />
          <circle cx='33' cy='15' r='6' fill='#fdf6e8' stroke='#243642' strokeWidth='2.5' />
          <circle cx='14' cy='34' r='6' fill='#f5c542' stroke='#243642' strokeWidth='2.5' />
          <path d='M14 14h10M14 20h7' stroke='#2e6e5e' strokeWidth='2.5' strokeLinecap='round' />
        </svg>
      );
    case 'military':
      return (
        <svg className={cls} viewBox='0 0 48 48' aria-hidden='true'>
          <path
            d='M24 8 38 14v11c0 9-6 14-14 17-8-3-14-8-14-17V14L24 8z'
            fill='#4f6d5a'
            stroke='#243642'
            strokeWidth='2.5'
            strokeLinejoin='round'
          />
          <path
            d='M17 24l7-5 7 5M17 30l7-5 7 5'
            fill='none'
            stroke='#f5c542'
            strokeWidth='2.8'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'work':
      return (
        <svg className={cls} viewBox='0 0 48 48' aria-hidden='true'>
          <rect x='8' y='16' width='32' height='22' rx='4' fill='#c97a4b' stroke='#243642' strokeWidth='2.5' />
          <path d='M18 16v-4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4' fill='none' stroke='#243642' strokeWidth='2.5' />
          <path d='M8 25h32' stroke='#243642' strokeWidth='2.5' />
          <rect x='21' y='22' width='6' height='6' rx='1.5' fill='#f5c542' stroke='#243642' strokeWidth='2' />
        </svg>
      );
    case 'time-to-decide':
      return (
        <svg className={cls} viewBox='0 0 48 48' aria-hidden='true'>
          <circle cx='24' cy='24' r='16' fill='#fdf6e8' stroke='#243642' strokeWidth='2.5' />
          <path d='M24 12 29 24 24 36 19 24z' fill='#2c5fae' />
          <path d='M24 12 29 24H19z' fill='#c95b3f' />
          <circle cx='24' cy='24' r='2.5' fill='#243642' />
        </svg>
      );
  }
}
