import type { PlantSettings } from './scenarios.ts';

/**
 * Original SVG potted plant illustration that reflects its setup conditions (sunlight, water,
 * warmth) and growth stage (start seedling vs two-week outcome: healthy, pale, wilted, or tiny).
 */

const INK = '#2b2420';

export type PlantState = 'start' | 'healthy' | 'pale' | 'wilted' | 'tiny';

export function PlantPotArt({ settings, state }: { settings: PlantSettings; state: PlantState }) {
  const sky = settings.light ? '#dff1fa' : '#353d4f';
  const soil = settings.water ? '#6e4724' : '#c9a679';
  const stemColor = state === 'pale' ? '#c9c46d' : state === 'wilted' ? '#9e8b4f' : '#3f8a3c';
  const leafColor = state === 'pale' ? '#dde08a' : state === 'wilted' ? '#b8a45c' : '#5fb85a';

  return (
    <svg className='pft-pot-svg' viewBox='0 0 180 150' aria-hidden='true' focusable='false'>
      <rect width='180' height='150' rx='14' fill={sky} />
      {settings.light ? (
        <circle cx='148' cy='26' r='14' fill='#f5c542' />
      ) : (
        <path d='M148 16a11 11 0 1 0 10 15 9 9 0 1 1-10-15z' fill='#d6dce6' />
      )}
      {!settings.warmth && (
        <g stroke='#7fb0dc' strokeWidth='2.5' strokeLinecap='round'>
          <path d='M26 20v16M18 28h16M21 23l10 10M31 23l-10 10' />
        </g>
      )}
      {settings.water && (
        <path d='M34 52c4 6 6 10 6 13a6 6 0 1 1-12 0c0-3 2-7 6-13z' fill='#4b9ce0' stroke='#2c5fae' strokeWidth='2' />
      )}

      {/* Plant body */}
      {state === 'start' && (
        <g>
          <path d='M90 98V74' stroke={stemColor} strokeWidth='6' strokeLinecap='round' />
          <path d='M88 78c-16-4-20-16-10-20 8 2 14 10 10 20z' fill={leafColor} stroke={INK} strokeWidth='2.5' />
          <path d='M92 76c16-4 20-16 10-20-8 2-14 10-10 20z' fill={leafColor} stroke={INK} strokeWidth='2.5' />
        </g>
      )}
      {state === 'healthy' && (
        <g>
          <path d='M90 98V26' stroke={stemColor} strokeWidth='8' strokeLinecap='round' />
          <path d='M88 76c-28-4-36-22-22-30 14 4 22 14 22 30z' fill={leafColor} stroke={INK} strokeWidth='2.5' />
          <path d='M92 68c28-4 36-22 22-30-14 4-22 14-22 30z' fill={leafColor} stroke={INK} strokeWidth='2.5' />
          <path d='M88 46c-22-8-26-22-14-28 12 4 16 14 14 28z' fill='#74cc68' stroke={INK} strokeWidth='2.5' />
          <path d='M92 44c22-8 26-22 14-28-12 4-16 14-14 28z' fill='#74cc68' stroke={INK} strokeWidth='2.5' />
        </g>
      )}
      {state === 'pale' && (
        <g>
          {/* Taller than the healthy plant, thin, and leaning: a stem stretching for light. */}
          <path d='M90 98c-4-30 0-58 24-82' fill='none' stroke={stemColor} strokeWidth='4' strokeLinecap='round' />
          <path d='M92 60c-13-1-17-9-10-13 6 2 10 6 10 13z' fill={leafColor} stroke={INK} strokeWidth='2' />
          <path d='M112 20c-13 2-19-5-14-11 7-1 12 3 14 11z' fill={leafColor} stroke={INK} strokeWidth='2' />
          <path d='M113 18c13 2 18 10 11 15-7-1-11-7-11-15z' fill={leafColor} stroke={INK} strokeWidth='2' />
        </g>
      )}
      {state === 'wilted' && (
        <g>
          <path d='M90 98c0-14 14-22 26-14' fill='none' stroke={stemColor} strokeWidth='5' strokeLinecap='round' />
          <path d='M104 82c12 4 14 14 4 16-8-2-10-8-4-16z' fill={leafColor} stroke={INK} strokeWidth='2' />
          <path d='M88 84c-12 6-14 14-4 16 8-2 10-8 4-16z' fill={leafColor} stroke={INK} strokeWidth='2' />
        </g>
      )}
      {state === 'tiny' && (
        <g>
          <path d='M90 98V80' stroke={stemColor} strokeWidth='5' strokeLinecap='round' />
          <path d='M89 82c-12-2-14-10-6-13 6 2 8 7 6 13z' fill={leafColor} stroke={INK} strokeWidth='2' />
          <path d='M91 81c12-2 14-10 6-13-6 2-8 7-6 13z' fill={leafColor} stroke={INK} strokeWidth='2' />
        </g>
      )}

      {/* Pot and soil */}
      <ellipse cx='90' cy='100' rx='36' ry='8' fill={soil} stroke={INK} strokeWidth='2.5' />
      <path d='M52 100h76l-10 42H62z' fill='#c86d42' stroke={INK} strokeWidth='3' strokeLinejoin='round' />
      <rect x='48' y='94' width='84' height='12' rx='4' fill='#d97c4e' stroke={INK} strokeWidth='3' />
    </svg>
  );
}
