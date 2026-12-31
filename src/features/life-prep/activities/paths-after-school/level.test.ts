import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { POST_SCHOOL_PATH_IDS } from '../../town/cedarCreek.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('paths-after-school level generator', () => {
  it('always offers the target path once with distinct choices across levels 1 to 5', () => {
    const seenTargets = new Set<string>();
    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      for (let seed = 1; seed <= 40; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        seenTargets.add(level.targetPath);
        const expectedCount = difficulty === 1 ? 3 : 4;
        expect(level.choices).toHaveLength(expectedCount);
        expect(new Set(level.choices).size).toBe(expectedCount);
        expect(level.choices.filter((c) => c === level.targetPath)).toHaveLength(1);
        expect(level.directPick).toBe(difficulty === 2 || difficulty === 4);
      }
    }
    expect([...seenTargets].toSorted()).toEqual([...POST_SCHOOL_PATH_IDS].toSorted());
  });
});
