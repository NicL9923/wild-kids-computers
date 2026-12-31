import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel, isBuildBadKey } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('apply-for-a-first-job level generator', () => {
  it('generates distinct build lines, removable lines, and 3-way interview choices across levels 1 to 5', () => {
    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.buildGood).toHaveLength(3);
        expect(level.buildBad).toHaveLength(2);
        expect(level.buildCandidates).toHaveLength(5);
        expect(new Set(level.buildCandidates).size).toBe(5);
        expect(level.buildGood.every((k) => !isBuildBadKey(k))).toBe(true);
        expect(level.buildBad.every((k) => isBuildBadKey(k))).toBe(true);

        expect(level.removeLines).toHaveLength(4);
        expect(new Set(level.removeLines).size).toBe(4);
        expect(level.removeLines.filter((k) => k === level.removeAnswer)).toHaveLength(1);

        expect(level.interviewChoices).toHaveLength(3);
        expect(new Set(level.interviewChoices).size).toBe(3);
        expect(level.interviewChoices.filter((c) => c === level.interviewAnswer)).toHaveLength(1);
      }
    }
  });

  it('progresses from résumé building and editing to interview weighing and two-step applications', () => {
    expect(generateLevel(2, 1, CONTENT, LOOK).mode).toBe('build-resume');
    expect(generateLevel(2, 2, CONTENT, LOOK).mode).toBe('remove-resume');
    expect(generateLevel(2, 3, CONTENT, LOOK).mode).toBe('interview');
    expect(generateLevel(2, 4, CONTENT, LOOK).mode).toBe('two-step');
    expect(generateLevel(2, 4, CONTENT, LOOK).resumeStepKind).toBe('build');
    expect(generateLevel(2, 5, CONTENT, LOOK).mode).toBe('two-step');
    expect(generateLevel(2, 5, CONTENT, LOOK).resumeStepKind).toBe('remove');
  });
});
