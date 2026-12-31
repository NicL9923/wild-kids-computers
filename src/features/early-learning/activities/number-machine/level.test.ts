import { describe, expect, it } from 'vitest';
import { applyRule, generateLevel, MAX_MACHINE_DIFFICULTY, type MachineLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 5_381 + 7);

function problems(level: MachineLevel): string[] {
  const found: string[] = [];
  for (const row of level.rows) {
    if (applyRule(level.rule, row.input) !== row.output) found.push('row does not match rule');
  }
  if (applyRule(level.rule, level.askInput) !== level.askOutput) found.push('ask pair does not match rule');
  if (level.mode === 'rule') {
    if (level.ruleChoices.length !== 4) found.push('rule mode needs 4 choices');
    const fitting = level.ruleChoices.filter((r) => level.rows.every((row) => applyRule(r, row.input) === row.output));
    if (fitting.length !== 1 || fitting[0]?.id !== level.rule.id) found.push('ambiguous or missing rule choice');
  } else {
    const answer = level.mode === 'output' ? level.askOutput : level.askInput;
    if (level.numberChoices.length !== 4) found.push('number mode needs 4 choices');
    if (level.numberChoices.filter((c) => c === answer).length !== 1) found.push('answer not offered once');
    if (new Set(level.numberChoices).size !== level.numberChoices.length) found.push('duplicate number choice');
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_MACHINE_DIFFICULTY }, (_, index) => index + 1))(
    'produces valid rounds at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-9-12')), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('covers output, rule discovery, and backward input solving', () => {
    expect(generateLevel(1, 1, 'band-6-8').mode).toBe('output');
    expect(generateLevel(1, 3, 'band-6-8').mode).toBe('rule');
    expect(generateLevel(1, 7, 'band-9-12').mode).toBe('input');
    expect(generateLevel(1, 8, 'band-9-12').mode).toBe('input');
  });

  it('is pure and rejects invalid difficulties', () => {
    expect(generateLevel(12, 4, 'band-9-12')).toEqual(generateLevel(12, 4, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-6-8')).toThrow(/difficulty 1 to 8/);
    expect(() => generateLevel(1, MAX_MACHINE_DIFFICULTY + 1, 'band-9-12')).toThrow(/difficulty 1 to 8/);
  });
});
