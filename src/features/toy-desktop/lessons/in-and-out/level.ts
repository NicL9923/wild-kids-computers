import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

const IO_PARTS = ['keyboard', 'mouse', 'camera', 'microphone', 'screen', 'speaker', 'printer', 'touch-screen'] as const;

export type IoPartId = (typeof IO_PARTS)[number];
export type Direction = 'in' | 'out' | 'both';
export type WarmupKind = 'key' | 'song' | 'print';

interface IoCard {
  readonly id: IoPartId;
  readonly answer: Direction;
}

export const PART_DIRECTION: Readonly<Record<IoPartId, Direction>> = {
  keyboard: 'in',
  mouse: 'in',
  camera: 'in',
  microphone: 'in',
  screen: 'out',
  speaker: 'out',
  printer: 'out',
  'touch-screen': 'both',
};

interface WarmupQuestion {
  readonly kind: WarmupKind;
  readonly answer: 'screen' | 'speaker' | 'printer';
  readonly choices: readonly ('screen' | 'speaker' | 'printer')[];
}

export interface InOutLevel {
  readonly warmup: WarmupQuestion;
  readonly cards: readonly IoCard[];
  /** True only on the top level, when the touch screen joins with a "Does both" bin. */
  readonly includeBoth: boolean;
}

const WARMUP_ANSWER: Readonly<Record<WarmupKind, 'screen' | 'speaker' | 'printer'>> = {
  key: 'screen',
  song: 'speaker',
  print: 'printer',
};

const CORE_IN: readonly IoPartId[] = ['keyboard', 'mouse', 'camera', 'microphone'];
const CORE_OUT: readonly IoPartId[] = ['screen', 'speaker', 'printer'];

/**
 * Generates a warm-up cause-and-effect question followed by a balanced set of parts to sort into
 * Goes in, Comes out, and (at difficulty 5 only) Does both.
 */
export function generateLevel(seed: number, difficulty: number, _band: Band): InOutLevel {
  const random = createRandom(seed);
  const level = Math.min(Math.max(difficulty, 1), 5);

  const warmupKind: WarmupKind = level <= 2 ? 'key' : random.pick(['key', 'song', 'print']);
  const choices = random.shuffle(['screen', 'speaker', 'printer'] as const);
  const warmup: WarmupQuestion = {
    kind: warmupKind,
    answer: WARMUP_ANSWER[warmupKind],
    choices,
  };

  const includeBoth = level >= 5;
  let pool: IoPartId[];
  if (level === 1) {
    pool = ['keyboard', 'mouse', 'screen', 'speaker'];
  } else if (level === 2) {
    pool = ['keyboard', 'mouse', 'microphone', 'screen', 'speaker'];
  } else if (level === 3) {
    pool = [...CORE_IN.slice(0, 3), ...CORE_OUT];
  } else if (level === 4) {
    pool = [...CORE_IN, ...CORE_OUT];
  } else {
    pool = [...CORE_IN, ...CORE_OUT, 'touch-screen'];
  }

  const cards = random.shuffle(pool).map((id) => ({ id, answer: PART_DIRECTION[id] }));
  return { warmup, cards, includeBoth };
}
