import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';

/**
 * Big sums: adding and taking away in columns with base-ten blocks beside the digits. The child
 * writes the answer one digit at a time from the ones. Lower levels show blocks beside the active
 * column and mix sums that need a trade with sums that do not; higher levels fade the blocks
 * until a miss brings them back.
 */

export type Operation = 'add' | 'subtract';

interface Tier {
  readonly operations: readonly Operation[];
  readonly digits: 2 | 3;
  /** How many columns trade: at least `least`, at most `most`. */
  readonly least: number;
  readonly most: number;
  /** Whether base-ten blocks show from the start of the round. */
  readonly showBlocks: boolean;
}

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { operations: ['add'], digits: 2, least: 0, most: 0, showBlocks: true },
  { operations: ['add'], digits: 2, least: 0, most: 1, showBlocks: true },
  { operations: ['subtract'], digits: 2, least: 0, most: 0, showBlocks: true },
  { operations: ['subtract'], digits: 2, least: 0, most: 1, showBlocks: true },
  { operations: ['add', 'subtract'], digits: 3, least: 1, most: 2, showBlocks: true },
  { operations: ['add', 'subtract'], digits: 3, least: 1, most: 2, showBlocks: false },
  { operations: ['add', 'subtract'], digits: 3, least: 2, most: 2, showBlocks: false },
];

export const MAX_SUM_DIFFICULTY = TIERS.length;

export interface SumLevel {
  readonly operation: Operation;
  readonly top: number;
  readonly bottom: number;
  readonly answer: number;
  /** Whether base-ten blocks start visible (false at higher levels, returning on a miss). */
  readonly showBlocks: boolean;
}

/** One column of the sum, the ones first. */
export interface Column {
  readonly top: number;
  readonly bottom: number;
  /** Adding: one traded in from the right. Taking away: one traded away to the right. */
  readonly incoming: 0 | 1;
  /** Adding: this column trades ten to the left. Taking away: this column trades one from the left. */
  readonly outgoing: 0 | 1;
  /** Adding: the column's whole sum. Taking away: what is taken from, after trading. */
  readonly working: number;
  /** The digit of the answer. */
  readonly digit: number;
}

const digitAt = (value: number, place: number) => Math.floor(value / 10 ** place) % 10;

/** The columns the child works through: one for each digit of the answer. */
export function columnsOf({
  operation,
  top,
  bottom,
  answer,
}: Pick<SumLevel, 'operation' | 'top' | 'bottom' | 'answer'>): Column[] {
  const columns: Column[] = [];
  let incoming: 0 | 1 = 0;
  for (let place = 0; place < String(answer).length; place += 1) {
    const [a, b] = [digitAt(top, place), digitAt(bottom, place)];
    const outgoing: 0 | 1 = operation === 'add' ? (a + b + incoming > 9 ? 1 : 0) : a - incoming < b ? 1 : 0;
    const working = operation === 'add' ? a + b + incoming : a - incoming + 10 * outgoing;
    const digit = operation === 'add' ? working % 10 : working - b;
    columns.push({ top: a, bottom: b, incoming, outgoing, working, digit });
    incoming = outgoing;
  }
  return columns;
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Big sums has difficulty 1 to ${String(MAX_SUM_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** How many tries a seed gets to draw a sum with the tier's trade count. */
const ATTEMPTS = 500;

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): SumLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const operation = random.pick(tier.operations);
  // When a tier mixes no-trade and trade sums, choose the target trade count fairly so both appear often.
  const wantedTrades = random.int(tier.least, tier.most);
  const [low, high] = [10 ** (tier.digits - 1), 10 ** tier.digits - 1];
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const [first, second] = [random.int(low, high), random.int(low, high)];
    const level: SumLevel =
      operation === 'add'
        ? { operation, top: first, bottom: second, answer: first + second, showBlocks: tier.showBlocks }
        : { operation, top: first, bottom: second, answer: first - second, showBlocks: tier.showBlocks };
    // The answer never outgrows the columns, and taking away always leaves something.
    if (level.answer < 1 || level.answer > high) continue;
    const moved = columnsOf(level).filter((column) => column.outgoing === 1).length;
    if (moved === wantedTrades) return level;
  }
  throw new Error(`Big sums found no sum at difficulty ${String(difficulty)}.`);
}
