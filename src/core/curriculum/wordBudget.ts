import type { VisualBand } from '../bands.ts';

/**
 * The most words each part of a Field Guide lesson may use, by age band. A sentence carries one
 * idea, so it has its own limit. Questions for ages 9 and up have room for the facts in whole
 * sentences: a tighter limit gave "Report set for Friday. When finish draft?". `npm run check:strings` holds every lesson to these.
 *
 * Growth comes from more short steps, not longer speech:
 * - ages 3 to 5: 2 to 3 steps, about 60 words
 * - ages 6 to 8: 3 to 5 steps, about 80 to 100 words
 * - ages 9 to 12 and up: 4 to 6 steps, about 120 to 160 words
 */
export const WORD_BUDGETS = {
  'band-3-5': {
    sentence: 12,
    demo: 20,
    question: 8,
    choice: 5,
    because: 12,
    practice: 20,
    say: 20,
    reveal: 20,
    whyWrong: 12,
    lessonTotal: 80,
    minSteps: 2,
    maxSteps: 3,
  },
  'band-6-8': {
    sentence: 15,
    demo: 22,
    question: 10,
    choice: 6,
    because: 15,
    practice: 22,
    say: 22,
    reveal: 22,
    whyWrong: 15,
    lessonTotal: 120,
    minSteps: 3,
    maxSteps: 5,
  },
  'band-9-12': {
    sentence: 18,
    demo: 24,
    question: 22,
    choice: 8,
    because: 18,
    practice: 24,
    say: 24,
    reveal: 24,
    whyWrong: 18,
    lessonTotal: 175,
    minSteps: 4,
    maxSteps: 6,
  },
} as const satisfies Record<VisualBand, Readonly<Record<string, number>>>;
