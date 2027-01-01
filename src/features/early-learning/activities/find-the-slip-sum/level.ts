import {
  SLIP_CHARACTERS,
  type FindTheSlipPuzzle,
  type SlipCharacterId,
} from '../../../../core/activityKit/deeper/findTheSlip.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/**
 * Find the slip in a sum: a friendly character works a 3-step calculation by splitting into
 * tens and ones (addition, subtraction, or multiplication). Exactly one step has an arithmetic
 * slip; every other step is mathematically true, and neither wrong fix choice is true.
 */

type MathOp = '+' | '-' | '×';

export interface StepEquation {
  readonly left: number;
  readonly op: MathOp;
  readonly right: number;
  readonly result: number;
}

interface SumSlipStepMeta {
  readonly shown: StepEquation;
  readonly fixed: StepEquation;
}

interface SumSlipFixMeta {
  readonly equation: StepEquation;
}

export interface FindTheSlipSumLevel {
  readonly heading: string;
  readonly puzzle: FindTheSlipPuzzle<SumSlipStepMeta, SumSlipFixMeta>;
}

export const MAX_DIFFICULTY = 6;
export const MAX_PAST_DIFFICULTY = 8;

export function evalEquation(eq: Pick<StepEquation, 'left' | 'op' | 'right'>): number {
  switch (eq.op) {
    case '+':
      return eq.left + eq.right;
    case '-':
      return eq.left - eq.right;
    case '×':
      return eq.left * eq.right;
  }
}

export function formatEquation(eq: StepEquation): string {
  return `${String(eq.left)} ${eq.op} ${String(eq.right)} = ${String(eq.result)}`;
}

function wrongResults(random: Random, correct: number, stepBias: number): readonly [number, number, number] {
  const deltas = stepBias >= 10 ? [-10, 10, -20, 20, -2, 2, -1, 1] : [-1, 1, -2, 2, 3, -3, 10, -10];
  const candidates = random
    .shuffle(deltas)
    .map((delta) => correct + delta)
    .filter((value) => value > 0 && value !== correct);
  const unique = [...new Set(candidates)];
  const a = unique[0] ?? correct + 1;
  const b = unique[1] ?? correct + 2;
  const c = unique[2] ?? correct + 3;
  return [a, b, c];
}

function makeSteps(
  random: Random,
  difficulty: number,
): { readonly heading: string; readonly equations: readonly StepEquation[] } {
  if (difficulty <= 2) {
    // 2-digit + 2-digit without trading
    const t1 = random.int(1, difficulty === 1 ? 4 : 6);
    const t2 = random.int(1, 3);
    const o1 = random.int(1, 5);
    const o2 = random.int(1, 9 - o1);
    const a = t1 * 10 + o1;
    const b = t2 * 10 + o2;
    const tens = (t1 + t2) * 10;
    const ones = o1 + o2;
    return {
      heading: `${String(a)} + ${String(b)}`,
      equations: [
        { left: t1 * 10, op: '+', right: t2 * 10, result: tens },
        { left: o1, op: '+', right: o2, result: ones },
        { left: tens, op: '+', right: ones, result: tens + ones },
      ],
    };
  }
  if (difficulty === 3) {
    // 2-digit + 2-digit with trading in the ones
    const t1 = random.int(2, 5);
    const t2 = random.int(1, 4);
    const o1 = random.int(5, 9);
    const o2 = random.int(11 - o1, 9);
    const a = t1 * 10 + o1;
    const b = t2 * 10 + o2;
    const tens = (t1 + t2) * 10;
    const ones = o1 + o2;
    return {
      heading: `${String(a)} + ${String(b)}`,
      equations: [
        { left: t1 * 10, op: '+', right: t2 * 10, result: tens },
        { left: o1, op: '+', right: o2, result: ones },
        { left: tens, op: '+', right: ones, result: tens + ones },
      ],
    };
  }
  if (difficulty === 4) {
    // 2-digit - 2-digit by splitting tens and ones (no negative ones)
    const t2 = random.int(1, 4);
    const t1 = random.int(t2 + 1, 8);
    const o2 = random.int(1, 5);
    const o1 = random.int(o2 + 1, 9);
    const a = t1 * 10 + o1;
    const b = t2 * 10 + o2;
    const tens = (t1 - t2) * 10;
    const ones = o1 - o2;
    return {
      heading: `${String(a)} - ${String(b)}`,
      equations: [
        { left: t1 * 10, op: '-', right: t2 * 10, result: tens },
        { left: o1, op: '-', right: o2, result: ones },
        { left: tens, op: '+', right: ones, result: tens + ones },
      ],
    };
  }
  if (difficulty <= 6) {
    // 2-digit × 1-digit split into tens and ones
    const t = random.int(1, difficulty === 5 ? 2 : 4);
    const o = random.int(2, 8);
    const m = random.int(3, difficulty === 5 ? 5 : 8);
    const n = t * 10 + o;
    const part1 = t * 10 * m;
    const part2 = o * m;
    return {
      heading: `${String(n)} × ${String(m)}`,
      equations: [
        { left: t * 10, op: '×', right: m, result: part1 },
        { left: o, op: '×', right: m, result: part2 },
        { left: part1, op: '+', right: part2, result: part1 + part2 },
      ],
    };
  }
  // Past levels 7..8: larger 2-digit × 1-digit splits
  const t = random.int(3, difficulty === 7 ? 6 : 8);
  const o = random.int(3, 9);
  const m = random.int(4, 9);
  const n = t * 10 + o;
  const part1 = t * 10 * m;
  const part2 = o * m;
  return {
    heading: `${String(n)} × ${String(m)}`,
    equations: [
      { left: t * 10, op: '×', right: m, result: part1 },
      { left: o, op: '×', right: m, result: part2 },
      { left: part1, op: '+', right: part2, result: part1 + part2 },
    ],
  };
}

/** Pure: generates a worked sum with exactly one arithmetic slip and three distinct fix choices. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FindTheSlipSumLevel {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > MAX_PAST_DIFFICULTY) {
    throw new RangeError(
      `Find the slip in a sum has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  const random = createRandom(seed);
  const character: SlipCharacterId = random.pick(SLIP_CHARACTERS);
  const { heading, equations } = makeSteps(random, difficulty);
  const slipIndex = random.int(0, equations.length - 1);
  const targetEq = equations[slipIndex];
  if (targetEq === undefined) throw new Error('Missing target equation.');

  const [slipVal, wrongA, wrongB] = wrongResults(random, targetEq.result, slipIndex === 0 ? 10 : 1);
  const slippedEq: StepEquation = { ...targetEq, result: slipVal };

  const eq0 = equations[0];
  const eq1 = equations[1];
  const eq2 = equations[2];
  if (eq0 === undefined || eq1 === undefined || eq2 === undefined) {
    throw new Error('Expected three worked steps.');
  }

  const shown0 = slipIndex === 0 ? slippedEq : eq0;
  const shown1 = slipIndex === 1 ? slippedEq : eq1;
  // When an earlier step slipped, the final combining step follows from what is shown on screen
  // so that the slip is the only line that does not hold up.
  const shown2: StepEquation =
    slipIndex === 2
      ? slippedEq
      : {
          left: shown0.result,
          op: '+',
          right: shown1.result,
          result: shown0.result + shown1.result,
        };
  const shownEquations = [shown0, shown1, shown2] as const;

  const steps = equations.map((eq, index) => {
    const shown = shownEquations[index];
    if (shown === undefined) throw new Error('Missing shown equation.');
    return {
      id: `step-${String(index)}`,
      meta: {
        shown,
        fixed: eq,
      },
    };
  });

  const fixValues = random.shuffle([targetEq.result, wrongA, wrongB]);
  const fixes = fixValues.map((result) => ({
    id: `fix-${String(result)}`,
    meta: { equation: { ...targetEq, result } },
  }));

  return {
    heading,
    puzzle: {
      character,
      steps,
      slipStepId: `step-${String(slipIndex)}`,
      fixes,
      correctFixId: `fix-${String(targetEq.result)}`,
    },
  };
}
