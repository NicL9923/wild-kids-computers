import type { VisualBand } from '../bands.ts';

/**
 * The most words each part of a Field Guide lesson may use, by age band. A sentence carries one
 * idea, so it has its own limit. `npm run check:strings` holds every lesson to these.
 */
export const WORD_BUDGETS = {
  'band-3-5': { sentence: 12, demo: 20, question: 8, choice: 5, because: 12, practice: 20 },
  'band-6-8': { sentence: 15, demo: 22, question: 10, choice: 5, because: 15, practice: 22 },
  'band-9-12': { sentence: 18, demo: 24, question: 12, choice: 6, because: 18, practice: 24 },
} as const satisfies Record<VisualBand, Readonly<Record<string, number>>>;
