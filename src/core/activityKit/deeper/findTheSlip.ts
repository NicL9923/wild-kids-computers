/**
 * Pure state machine for "Find the slip": a friendly character shares a worked example with one
 * slip. In phase 1 the child spots which step slipped; in phase 2 the child picks how to fix it.
 * After two misses in either phase the right choice lights up so the child can always succeed.
 */

export const SLIP_CHARACTERS = ['fox', 'owl', 'otter', 'bear'] as const;
export type SlipCharacterId = (typeof SLIP_CHARACTERS)[number];

/** Number of misses in one phase before the right step or fix lights up. */
const SLIP_TRIES_BEFORE_HINT = 2;

interface SlipStep<Meta = undefined> {
  readonly id: string;
  readonly meta?: Meta;
}

interface SlipFixChoice<Meta = undefined> {
  readonly id: string;
  readonly meta?: Meta;
}

export interface FindTheSlipPuzzle<StepMeta = undefined, FixMeta = undefined> {
  readonly character: SlipCharacterId;
  readonly steps: readonly SlipStep<StepMeta>[];
  readonly slipStepId: string;
  readonly fixes: readonly SlipFixChoice<FixMeta>[];
  readonly correctFixId: string;
}

export interface FindTheSlipState {
  readonly phase: 'find' | 'fix' | 'fixed';
  readonly findTries: number;
  readonly fixTries: number;
  readonly litStepId: string | null;
  readonly litFixId: string | null;
  readonly fixedChoiceId: string | null;
  readonly ruledOutStepIds: readonly string[];
  readonly ruledOutFixIds: readonly string[];
}

export type PickSlipStepResult =
  | { readonly state: FindTheSlipState; readonly result: 'found-slip' }
  | { readonly state: FindTheSlipState; readonly result: 'not-slip' }
  | { readonly state: FindTheSlipState; readonly result: 'hint' }
  | { readonly state: FindTheSlipState; readonly result: 'ignored' };

export type PickSlipFixResult =
  | { readonly state: FindTheSlipState; readonly result: 'fixed' }
  | { readonly state: FindTheSlipState; readonly result: 'not-fix' }
  | { readonly state: FindTheSlipState; readonly result: 'hint' }
  | { readonly state: FindTheSlipState; readonly result: 'ignored' };

export function createFindTheSlipState(): FindTheSlipState {
  return {
    phase: 'find',
    findTries: 0,
    fixTries: 0,
    litStepId: null,
    litFixId: null,
    fixedChoiceId: null,
    ruledOutStepIds: [],
    ruledOutFixIds: [],
  };
}

/** Handles the child choosing a step in phase 1 ("find the slip"). */
export function pickSlipStep<SM, FM>(
  state: FindTheSlipState,
  puzzle: FindTheSlipPuzzle<SM, FM>,
  stepId: string,
): PickSlipStepResult {
  if (state.phase !== 'find') return { state, result: 'ignored' };
  if (!puzzle.steps.some((step) => step.id === stepId)) return { state, result: 'ignored' };
  if (state.ruledOutStepIds.includes(stepId)) return { state, result: 'ignored' };

  if (stepId === puzzle.slipStepId) {
    return {
      result: 'found-slip',
      state: {
        ...state,
        phase: 'fix',
        litStepId: null,
      },
    };
  }

  const findTries = state.findTries + 1;
  const ruledOutStepIds = [...state.ruledOutStepIds, stepId];
  const shouldHint = findTries >= SLIP_TRIES_BEFORE_HINT;
  return {
    result: shouldHint ? 'hint' : 'not-slip',
    state: {
      ...state,
      findTries,
      ruledOutStepIds,
      litStepId: shouldHint ? puzzle.slipStepId : state.litStepId,
    },
  };
}

/** Handles the child choosing a fix in phase 2 ("fix the slip"). */
export function pickSlipFix<SM, FM>(
  state: FindTheSlipState,
  puzzle: FindTheSlipPuzzle<SM, FM>,
  choiceId: string,
): PickSlipFixResult {
  if (state.phase !== 'fix') return { state, result: 'ignored' };
  if (!puzzle.fixes.some((choice) => choice.id === choiceId)) return { state, result: 'ignored' };
  if (state.ruledOutFixIds.includes(choiceId)) return { state, result: 'ignored' };

  if (choiceId === puzzle.correctFixId) {
    return {
      result: 'fixed',
      state: {
        ...state,
        phase: 'fixed',
        litFixId: null,
        fixedChoiceId: choiceId,
      },
    };
  }

  const fixTries = state.fixTries + 1;
  const ruledOutFixIds = [...state.ruledOutFixIds, choiceId];
  const shouldHint = fixTries >= SLIP_TRIES_BEFORE_HINT;
  return {
    result: shouldHint ? 'hint' : 'not-fix',
    state: {
      ...state,
      fixTries,
      ruledOutFixIds,
      litFixId: shouldHint ? puzzle.correctFixId : state.litFixId,
    },
  };
}

/** Checks structural invariants of a Find the slip puzzle; returns problems (empty when valid). */
export function validateFindTheSlipPuzzle<SM, FM>(puzzle: FindTheSlipPuzzle<SM, FM>): string[] {
  const problems: string[] = [];
  if (puzzle.steps.length < 2) problems.push('A worked example needs at least 2 steps.');
  const stepIds = puzzle.steps.map((step) => step.id);
  if (new Set(stepIds).size !== stepIds.length) problems.push('Step ids must be unique.');
  if (!stepIds.includes(puzzle.slipStepId)) problems.push(`slipStepId "${puzzle.slipStepId}" is not in steps.`);
  if (puzzle.fixes.length < 2) problems.push('Fix choices need at least 2 options.');
  const fixIds = puzzle.fixes.map((fix) => fix.id);
  if (new Set(fixIds).size !== fixIds.length) problems.push('Fix choice ids must be unique.');
  if (!fixIds.includes(puzzle.correctFixId)) problems.push(`correctFixId "${puzzle.correctFixId}" is not in fixes.`);
  return problems;
}
