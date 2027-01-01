import { describe, expect, it } from 'vitest';
import {
  createFindTheSlipState,
  pickSlipFix,
  pickSlipStep,
  validateFindTheSlipPuzzle,
  type FindTheSlipPuzzle,
} from './findTheSlip.ts';

const samplePuzzle: FindTheSlipPuzzle = {
  character: 'fox',
  steps: [{ id: 's1' }, { id: 's2' }, { id: 's3' }],
  slipStepId: 's2',
  fixes: [{ id: 'f1' }, { id: 'f2' }, { id: 'f3' }],
  correctFixId: 'f2',
};

describe('findTheSlip', () => {
  it('validates structural invariants and catches broken puzzles', () => {
    expect(validateFindTheSlipPuzzle(samplePuzzle)).toEqual([]);
    expect(
      validateFindTheSlipPuzzle({
        ...samplePuzzle,
        steps: [{ id: 'only' }],
        slipStepId: 'missing',
        fixes: [{ id: 'dup' }, { id: 'dup' }],
        correctFixId: 'nope',
      }).length,
    ).toBeGreaterThanOrEqual(4);
  });

  it('walks through finding the slip and fixing it, lighting up the answer after two misses in each phase', () => {
    let state = createFindTheSlipState();
    expect(state.phase).toBe('find');

    // First miss on step
    const miss1 = pickSlipStep(state, samplePuzzle, 's1');
    expect(miss1.result).toBe('not-slip');
    expect(miss1.state.litStepId).toBeNull();
    // Repeating a ruled-out step is ignored
    expect(pickSlipStep(miss1.state, samplePuzzle, 's1').result).toBe('ignored');

    // Second miss lights up the slip step
    const miss2 = pickSlipStep(miss1.state, samplePuzzle, 's3');
    expect(miss2.result).toBe('hint');
    expect(miss2.state.litStepId).toBe('s2');

    // Picking the slip advances to fix phase
    const found = pickSlipStep(miss2.state, samplePuzzle, 's2');
    expect(found.result).toBe('found-slip');
    expect(found.state.phase).toBe('fix');
    expect(found.state.litStepId).toBeNull();
    state = found.state;

    // Step picks are ignored once in fix phase
    expect(pickSlipStep(state, samplePuzzle, 's2').result).toBe('ignored');

    // Two misses on fix light up the right fix
    const fixMiss1 = pickSlipFix(state, samplePuzzle, 'f1');
    expect(fixMiss1.result).toBe('not-fix');
    expect(fixMiss1.state.litFixId).toBeNull();

    const fixMiss2 = pickSlipFix(fixMiss1.state, samplePuzzle, 'f3');
    expect(fixMiss2.result).toBe('hint');
    expect(fixMiss2.state.litFixId).toBe('f2');

    // Picking the right fix completes the round
    const fixed = pickSlipFix(fixMiss2.state, samplePuzzle, 'f2');
    expect(fixed.result).toBe('fixed');
    expect(fixed.state.phase).toBe('fixed');
    expect(fixed.state.fixedChoiceId).toBe('f2');

    // Further fix picks are ignored once fixed
    expect(pickSlipFix(fixed.state, samplePuzzle, 'f2').result).toBe('ignored');
  });
});
