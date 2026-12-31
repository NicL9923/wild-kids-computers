import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Number machine: an input-and-output rule machine.
 * - `output`: the rule sits on the machine and two examples are shown; predict the output for a new input.
 * - `rule`: three input-output pairs are shown; find the machine's hidden rule (uniquely determined).
 * - `input` (`past`): one-step equation; given the rule and output, work backward to find the input.
 */

type MachineMode = 'output' | 'rule' | 'input';

export interface MachineRule {
  readonly id: string;
  readonly op: 'add' | 'sub' | 'mul' | 'mul-add';
  readonly a: number;
  readonly b: number;
}

export function applyRule(rule: MachineRule, input: number): number {
  if (rule.op === 'add') return input + rule.a;
  if (rule.op === 'sub') return input - rule.a;
  if (rule.op === 'mul') return input * rule.a;
  return input * rule.a + rule.b;
}

const EASY_ADD_SUB: readonly MachineRule[] = [
  { id: 'add-2', op: 'add', a: 2, b: 0 },
  { id: 'add-3', op: 'add', a: 3, b: 0 },
  { id: 'add-4', op: 'add', a: 4, b: 0 },
  { id: 'add-5', op: 'add', a: 5, b: 0 },
  { id: 'sub-2', op: 'sub', a: 2, b: 0 },
  { id: 'sub-3', op: 'sub', a: 3, b: 0 },
  { id: 'sub-4', op: 'sub', a: 4, b: 0 },
];

const ADD_SUB_MUL: readonly MachineRule[] = [
  { id: 'add-6', op: 'add', a: 6, b: 0 },
  { id: 'add-7', op: 'add', a: 7, b: 0 },
  { id: 'add-8', op: 'add', a: 8, b: 0 },
  { id: 'sub-5', op: 'sub', a: 5, b: 0 },
  { id: 'sub-6', op: 'sub', a: 6, b: 0 },
  { id: 'mul-2', op: 'mul', a: 2, b: 0 },
  { id: 'mul-3', op: 'mul', a: 3, b: 0 },
  { id: 'mul-4', op: 'mul', a: 4, b: 0 },
  { id: 'mul-5', op: 'mul', a: 5, b: 0 },
];

const TWO_STEP_RULES: readonly MachineRule[] = [
  { id: 'mul2-add1', op: 'mul-add', a: 2, b: 1 },
  { id: 'mul2-add3', op: 'mul-add', a: 2, b: 3 },
  { id: 'mul3-add1', op: 'mul-add', a: 3, b: 1 },
  { id: 'mul3-add2', op: 'mul-add', a: 3, b: 2 },
  { id: 'mul4-add1', op: 'mul-add', a: 4, b: 1 },
];

const ALL_RULES: readonly MachineRule[] = [...EASY_ADD_SUB, ...ADD_SUB_MUL, ...TWO_STEP_RULES];

interface Tier {
  readonly mode: MachineMode;
  readonly rules: readonly MachineRule[];
  readonly inputMin: number;
  readonly inputMax: number;
}

const TIERS: readonly Tier[] = [
  { mode: 'output', rules: EASY_ADD_SUB, inputMin: 5, inputMax: 15 },
  { mode: 'output', rules: ADD_SUB_MUL, inputMin: 6, inputMax: 14 },
  { mode: 'rule', rules: EASY_ADD_SUB, inputMin: 5, inputMax: 14 },
  { mode: 'rule', rules: ADD_SUB_MUL, inputMin: 6, inputMax: 14 },
  { mode: 'output', rules: TWO_STEP_RULES, inputMin: 2, inputMax: 12 },
  { mode: 'rule', rules: [...ADD_SUB_MUL, ...TWO_STEP_RULES], inputMin: 6, inputMax: 12 },
  { mode: 'input', rules: ADD_SUB_MUL, inputMin: 6, inputMax: 15 },
  { mode: 'input', rules: TWO_STEP_RULES, inputMin: 2, inputMax: 12 },
];

export const MAX_MACHINE_DIFFICULTY = TIERS.length;

interface MachineRow {
  readonly input: number;
  readonly output: number;
}

export interface MachineLevel {
  readonly mode: MachineMode;
  readonly rule: MachineRule;
  readonly rows: readonly MachineRow[];
  readonly askInput: number;
  readonly askOutput: number;
  /** Number choices for `output` and `input`; empty for `rule`. */
  readonly numberChoices: readonly number[];
  /** Rule choices for `rule`; empty for `output` and `input`. */
  readonly ruleChoices: readonly MachineRule[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Number machine has difficulty 1 to ${String(MAX_MACHINE_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): MachineLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const rule = random.pick(tier.rules);
  const allInputs = Array.from({ length: tier.inputMax - tier.inputMin + 1 }, (_, i) => tier.inputMin + i);
  const pickedInputs = random.sample(allInputs, 4);
  const sampleInputs = pickedInputs.slice(0, 3).toSorted((a, b) => a - b);
  const askInput = pickedInputs[3] ?? tier.inputMin;
  const askOutput = applyRule(rule, askInput);
  const rows: MachineRow[] = sampleInputs.map((input) => ({ input, output: applyRule(rule, input) }));

  if (tier.mode === 'rule') {
    // Reject any distractor rule that also fits all three sample rows.
    const candidates = random.shuffle(
      ALL_RULES.filter(
        (candidate) => candidate.id !== rule.id && !rows.every((row) => applyRule(candidate, row.input) === row.output),
      ),
    );
    const sameFamily = candidates.filter((c) => c.op === rule.op);
    const wrong = [...sameFamily.slice(0, 2), ...candidates.filter((c) => !sameFamily.slice(0, 2).includes(c))].slice(
      0,
      3,
    );
    const ruleChoices = random.shuffle([rule, ...wrong]);
    return { mode: 'rule', rule, rows, askInput, askOutput, numberChoices: [], ruleChoices };
  }

  const answer = tier.mode === 'output' ? askOutput : askInput;
  // Plausible mistake for `input` mode: applying the rule forward instead of working backward!
  const forwardMistake = tier.mode === 'input' ? applyRule(rule, askOutput) : applyRule(rule, askInput + 1);
  const traps = [forwardMistake, answer - 1, answer + 1, answer - 2, answer + 2, answer + rule.a].filter(
    (v) => v >= 1 && v <= 99,
  );
  const numberChoices = pickChoices(random, answer, 4, traps, nearby(answer, 6, 1, 99));
  return { mode: tier.mode, rule, rows: rows.slice(0, 2), askInput, askOutput, numberChoices, ruleChoices: [] };
}
