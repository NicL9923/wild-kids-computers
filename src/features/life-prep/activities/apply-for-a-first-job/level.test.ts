import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('apply-for-a-first-job level generator', () => {
  it('generates distinct, unambiguous résumé and interview choices across levels 1 to 5', () => {
    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.resumeChoices).toHaveLength(4);
        expect(new Set(level.resumeChoices).size).toBe(4);
        expect(level.resumeChoices.filter((c) => c === level.resumeAnswer)).toHaveLength(1);

        expect(level.interviewChoices).toHaveLength(4);
        expect(new Set(level.interviewChoices).size).toBe(4);
        expect(level.interviewChoices.filter((c) => c === level.interviewAnswer)).toHaveLength(1);
      }
    }
  });

  it('progresses from single résumé/interview steps to two-step applications', () => {
    expect(generateLevel(2, 1, CONTENT, LOOK).mode).toBe('add-resume');
    expect(generateLevel(2, 2, CONTENT, LOOK).mode).toBe('remove-resume');
    expect(generateLevel(2, 3, CONTENT, LOOK).mode).toBe('interview');
    expect(generateLevel(2, 4, CONTENT, LOOK).mode).toBe('two-step');
    expect(generateLevel(2, 5, CONTENT, LOOK).mode).toBe('two-step');
  });
});
