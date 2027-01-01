import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Split the rectangle: area-model multiplication.
 * - `whole`: splits 1-digit × 2-digit (e.g. 7 × 14) into two rectangles, then 2-digit × 2-digit
 *   (e.g. 23 × 14) into four rectangles. Early tiers show the partial products so the child sums
 *   them; higher tiers leave one partial product blank to find before summing.
 * - `fraction` (`past`): uses the exact same rectangle split into rows and columns to multiply
 *   two fractions (e.g. 1/2 × 3/4 = 3/8).
 */

interface WholeTier {
  readonly mode: 'whole';
  readonly rowMin: number;
  readonly rowMax: number;
  readonly colMin: number;
  readonly colMax: number;
  readonly hidePart: boolean;
}

interface FractionTier {
  readonly mode: 'fraction';
}

type Tier = WholeTier | FractionTier;

const TIERS: readonly Tier[] = [
  { mode: 'whole', rowMin: 3, rowMax: 8, colMin: 12, colMax: 19, hidePart: false },
  { mode: 'whole', rowMin: 4, rowMax: 9, colMin: 12, colMax: 19, hidePart: true },
  { mode: 'whole', rowMin: 4, rowMax: 9, colMin: 21, colMax: 39, hidePart: true },
  { mode: 'whole', rowMin: 12, rowMax: 19, colMin: 12, colMax: 19, hidePart: false },
  { mode: 'whole', rowMin: 12, rowMax: 24, colMin: 12, colMax: 24, hidePart: true },
  { mode: 'whole', rowMin: 13, rowMax: 29, colMin: 13, colMax: 29, hidePart: true },
  { mode: 'fraction' },
];

export const MAX_SPLIT_DIFFICULTY = TIERS.length;

interface RectCell {
  readonly rowPart: number;
  readonly colPart: number;
  readonly product: number;
}

export interface WholeRectLevel {
  readonly mode: 'whole';
  readonly rows: number;
  readonly cols: number;
  readonly rowParts: readonly number[];
  readonly colParts: readonly number[];
  readonly cells: readonly RectCell[];
  /** Index into `cells` of a blank partial product the child solves first, or null if all shown. */
  readonly missingCellIndex: number | null;
  readonly partChoices: readonly number[];
  readonly answer: number;
  readonly choices: readonly number[];
}

export interface FractionRectLevel {
  readonly mode: 'fraction';
  readonly aNum: number;
  readonly aDen: number;
  readonly bNum: number;
  readonly bDen: number;
  readonly answerNum: number;
  readonly answerDen: number;
  /** Choices encoded as `${num}/${den}`. */
  readonly choices: readonly { readonly num: number; readonly den: number }[];
}

export type SplitRectLevel = WholeRectLevel | FractionRectLevel;

function splitTensOnes(n: number): number[] {
  if (n < 10) return [n];
  const tens = Math.floor(n / 10) * 10;
  const ones = n % 10;
  return ones === 0 ? [tens] : [tens, ones];
}

/**
 * Visual track shares for the parts of a split side. Draws tens visibly larger than ones in
 * rough proportion while keeping the smallest part at least ~28% so its expression and partial
 * product stay readable across a table.
 */
export function proportionalShares(parts: readonly number[]): number[] {
  if (parts.length <= 1) return parts.map(() => 1);
  const total = parts.reduce((sum, part) => sum + part, 0);
  if (total <= 0) return parts.map(() => 1 / parts.length);
  const MIN_SHARE = 0.27;
  const raw = parts.map((part) => part / total);
  // Blend true proportion with an equal floor so ratios stay strictly monotonic and never tiny.
  const floorWeight = MIN_SHARE * parts.length;
  const flex = Math.max(0, 1 - floorWeight);
  return raw.map((fraction) => MIN_SHARE + fraction * flex);
}

const FRACTION_PROBLEMS: readonly {
  readonly aNum: number;
  readonly aDen: number;
  readonly bNum: number;
  readonly bDen: number;
}[] = [
  { aNum: 1, aDen: 2, bNum: 1, bDen: 3 },
  { aNum: 1, aDen: 2, bNum: 1, bDen: 4 },
  { aNum: 1, aDen: 2, bNum: 3, bDen: 4 },
  { aNum: 1, aDen: 3, bNum: 1, bDen: 4 },
  { aNum: 1, aDen: 3, bNum: 2, bDen: 3 },
  { aNum: 2, aDen: 3, bNum: 1, bDen: 2 },
  { aNum: 2, aDen: 3, bNum: 1, bDen: 4 },
  { aNum: 2, aDen: 3, bNum: 3, bDen: 4 },
  { aNum: 1, aDen: 4, bNum: 3, bDen: 4 },
  { aNum: 2, aDen: 5, bNum: 1, bDen: 2 },
  { aNum: 3, aDen: 5, bNum: 1, bDen: 2 },
  { aNum: 3, aDen: 4, bNum: 2, bDen: 5 },
];

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Split the rectangle has difficulty 1 to ${String(MAX_SPLIT_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): SplitRectLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  if (tier.mode === 'fraction') {
    const picked = random.pick(FRACTION_PROBLEMS);
    const answerNum = picked.aNum * picked.bNum;
    const answerDen = picked.aDen * picked.bDen;
    const answerVal = answerNum / answerDen;
    const candidates: { num: number; den: number }[] = [
      { num: picked.aNum + picked.bNum, den: picked.aDen + picked.bDen },
      { num: answerNum + 1, den: answerDen },
      { num: Math.max(1, answerNum - 1), den: answerDen },
      { num: answerNum, den: picked.aDen + picked.bDen },
      { num: answerNum + 2, den: answerDen },
      { num: Math.min(answerDen - 1, answerNum + 3), den: answerDen },
    ];
    const wrong: { num: number; den: number }[] = [];
    for (const c of candidates) {
      if (wrong.length === 3) break;
      if (c.num < 1 || c.num >= c.den) continue;
      if (Math.abs(c.num / c.den - answerVal) < 1e-9) continue;
      if (wrong.some((w) => Math.abs(w.num / w.den - c.num / c.den) < 1e-9)) continue;
      wrong.push(c);
    }
    const choices = random.shuffle([{ num: answerNum, den: answerDen }, ...wrong]);
    return { mode: 'fraction', ...picked, answerNum, answerDen, choices };
  }

  let rows = random.int(tier.rowMin, tier.rowMax);
  let cols = random.int(tier.colMin, tier.colMax);
  // Avoid multiples of 10 so every 2-digit factor genuinely splits into tens + ones.
  if (rows >= 10 && rows % 10 === 0) rows += 1;
  if (cols >= 10 && cols % 10 === 0) cols += 1;
  // Keep product within 1000 so spoken numbers always stay in range.
  while (rows * cols > 980) {
    if (cols > 12) cols -= 1;
    else rows -= 1;
    if (cols % 10 === 0) cols -= 1;
    if (rows % 10 === 0) rows -= 1;
  }

  const rowParts = splitTensOnes(rows);
  const colParts = splitTensOnes(cols);
  const cells: RectCell[] = [];
  for (const rowPart of rowParts) {
    for (const colPart of colParts) {
      cells.push({ rowPart, colPart, product: rowPart * colPart });
    }
  }
  const answer = rows * cols;
  const missingCellIndex = tier.hidePart ? random.int(0, cells.length - 1) : null;
  const missingCell = missingCellIndex === null ? null : (cells[missingCellIndex] ?? null);

  const partChoices =
    missingCell === null
      ? []
      : (() => {
          const { rowPart, colPart, product } = missingCell;
          const bothTens = rowPart % 10 === 0 && colPart % 10 === 0;
          const oneTen = rowPart % 10 === 0 || colPart % 10 === 0;
          const step = bothTens ? 10 : oneTen ? 5 : 1;
          const traps = [
            rowPart + colPart,
            product + rowPart,
            product - rowPart,
            product + colPart,
            product - colPart,
            product + 10,
            product - 10,
          ].filter((v) => v >= 2 && v <= 999);
          const roundPool =
            step > 1
              ? Array.from({ length: 10 }, (_, i) => product + (i - 5) * step).filter(
                  (v) => v !== product && v >= 2 && v <= 999,
                )
              : nearby(product, 10, 2, 999);
          return pickChoices(random, product, 4, traps, roundPool, nearby(product, 16, 2, 999));
        })();

  // Every total choice must be strictly bigger than the largest single box so none looks absurd.
  const minTotal = Math.max(10, Math.max(...cells.map((cell) => cell.product)) + 1);
  // Classic 2x2 mistake: multiplying only tens×tens + ones×ones and skipping the cross terms.
  const cornersOnly =
    rowParts.length === 2 && colParts.length === 2
      ? (rowParts[0] ?? 0) * (colParts[0] ?? 0) + (rowParts[1] ?? 0) * (colParts[1] ?? 0)
      : answer - 10;
  const totalTraps = [cornersOnly, answer - 10, answer + 10, answer - 20, answer + 20, answer - 2, answer + 2].filter(
    (v) => v >= minTotal && v <= 999,
  );
  const choices = pickChoices(random, answer, 4, totalTraps, nearby(answer, 25, minTotal, 999));

  return {
    mode: 'whole',
    rows,
    cols,
    rowParts,
    colParts,
    cells,
    missingCellIndex,
    partChoices,
    answer,
    choices,
  };
}
