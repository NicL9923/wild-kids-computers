import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('a-pretend-tax-form level generator', () => {
  it('generates exact, solvable two-step tax returns across levels 1 to 5 and 30 seeds', () => {
    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        const sumWages = level.slips.reduce((acc, s) => acc + s.wagesCents, 0);
        const sumWithheld = level.slips.reduce((acc, s) => acc + s.withheldCents, 0);
        expect(sumWages).toBe(level.taxReturn.grossWagesCents);
        expect(sumWithheld).toBe(level.taxReturn.taxWithheldCents);
        expect(level.taxReturn.outcome).not.toBe('even');

        expect(level.step1Choices).toHaveLength(4);
        expect(new Set(level.step1Choices).size).toBe(4);
        expect(level.step1Choices).toContain(level.step1AnswerCents);

        expect(level.step2Choices).toHaveLength(4);
        expect(new Set(level.step2Choices.map((c) => c.id)).size).toBe(4);
        expect(level.step2Choices.filter((c) => c.id === level.step2AnswerId)).toHaveLength(1);
      }
    }
  });

  it('adds progressive brackets at L3/L5 and two wage slips at L4/L5', () => {
    const l1 = generateLevel(4, 1, CONTENT, LOOK);
    const l3 = generateLevel(4, 3, CONTENT, LOOK);
    const l4 = generateLevel(4, 4, CONTENT, LOOK);
    const l5 = generateLevel(4, 5, CONTENT, LOOK);

    expect(l1.slips).toHaveLength(1);
    expect(l1.taxReturn.outcome).toBe('refund');
    expect(l1.taxReturn.bracketSlices).toHaveLength(1);
    expect(l3.taxReturn.bracketSlices).toHaveLength(2);
    expect(l4.slips).toHaveLength(2);
    expect(l4.step1Mode).toBe('combine-wages');
    expect(l5.slips).toHaveLength(2);
    expect(l5.taxReturn.bracketSlices).toHaveLength(2);
  });
});
