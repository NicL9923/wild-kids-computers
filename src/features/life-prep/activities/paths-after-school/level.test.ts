import { describe, expect, it, vi } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { POST_SCHOOL_PATH_IDS, type PostSchoolPathId } from '../../town/cedarCreek.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

const ALL_PATHS = new Set<PostSchoolPathId>(POST_SCHOOL_PATH_IDS);
const EASY_TARGETS = new Set<PostSchoolPathId>(['apprenticeship', 'college', 'work', 'trade-school']);

// Close trade-off peers paired with each target on L4-L5 so teens compare realistic alternatives.
const CLOSE_PEERS: Readonly<Record<PostSchoolPathId, ReadonlySet<PostSchoolPathId>>> = {
  college: new Set(['community-college', 'trade-school', 'apprenticeship']),
  'community-college': new Set(['college', 'trade-school', 'time-to-decide']),
  'trade-school': new Set(['apprenticeship', 'community-college', 'work']),
  apprenticeship: new Set(['trade-school', 'work', 'military']),
  military: new Set(['apprenticeship', 'work', 'college']),
  work: new Set(['apprenticeship', 'time-to-decide', 'military']),
  'time-to-decide': new Set(['work', 'community-college', 'college']),
};

describe('paths-after-school level generator', () => {
  it('offers valid, distinct choices with the target path once across levels 1 to 5', async () => {
    vi.resetModules();
    const { generateLevel: freshGenerateLevel } = await import('./level.ts');
    const seenTargetsByLevel = new Map<number, Set<PostSchoolPathId>>();

    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      const seenTargets = new Set<PostSchoolPathId>();
      seenTargetsByLevel.set(difficulty, seenTargets);
      const allowedTargets = difficulty === 1 ? EASY_TARGETS : ALL_PATHS;

      for (let seed = 1; seed <= 80; seed += 1) {
        const level = freshGenerateLevel(seed, difficulty, CONTENT, LOOK);
        expect(
          allowedTargets.has(level.targetPath),
          `L${String(difficulty)} seed ${String(seed)} target matches level pool`,
        ).toBe(true);
        expect(ALL_PATHS.has(level.initialSelectedPath), `valid initial selected path`).toBe(true);
        seenTargets.add(level.targetPath);

        const expectedCount = difficulty === 1 ? 3 : 4;
        expect(level.choices, `L${String(difficulty)} seed ${String(seed)} choice count`).toHaveLength(expectedCount);
        expect(new Set(level.choices).size, `L${String(difficulty)} seed ${String(seed)} distinct choices`).toBe(
          expectedCount,
        );
        expect(
          level.choices.every((id) => ALL_PATHS.has(id)),
          `L${String(difficulty)} seed ${String(seed)} every choice must be a known post-school path`,
        ).toBe(true);
        expect(level.choices.filter((c) => c === level.targetPath)).toHaveLength(1);
        expect(level.directPick).toBe(difficulty === 2 || difficulty === 4);
      }
    }

    expect(seenTargetsByLevel.get(1)).toEqual(EASY_TARGETS);
    for (const difficulty of [2, 3, 4, 5]) {
      expect(seenTargetsByLevel.get(difficulty), `L${String(difficulty)} covers all 7 paths`).toEqual(ALL_PATHS);
    }
  });

  it('uses broad distractors on levels 1 to 3 and close trade-off peers on levels 4 and 5', () => {
    for (const difficulty of [1, 2, 3]) {
      let sawNonPeer = false;
      for (let seed = 1; seed <= 60; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        const distractors = level.choices.filter((id) => id !== level.targetPath);
        if (distractors.some((id) => !CLOSE_PEERS[level.targetPath].has(id))) {
          sawNonPeer = true;
        }
      }
      expect(
        sawNonPeer,
        `L${String(difficulty)} should draw distractors from all other paths, not only close peers`,
      ).toBe(true);
    }

    for (const difficulty of [4, 5]) {
      for (let seed = 1; seed <= 80; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        const distractors = level.choices.filter((id) => id !== level.targetPath);
        expect(
          new Set(distractors),
          `L${String(difficulty)} seed ${String(seed)} target ${level.targetPath} distractors should be its close peers`,
        ).toEqual(CLOSE_PEERS[level.targetPath]);
      }
    }
  });

  it('clamps difficulty, stays deterministic per seed, and varies across seeds', () => {
    expect(generateLevel(5, 0, CONTENT, LOOK)).toEqual(generateLevel(5, 1, CONTENT, LOOK));
    expect(generateLevel(5, 9, CONTENT, LOOK)).toEqual(generateLevel(5, 5, CONTENT, LOOK));
    expect(generateLevel(5, 3.4, CONTENT, LOOK).difficulty).toBe(3);
    expect(generateLevel(5, 3.6, CONTENT, LOOK).difficulty).toBe(4);

    expect(generateLevel(17, 5, CONTENT, LOOK)).toEqual(generateLevel(17, 5, CONTENT, LOOK));
    const distinctTargets = new Set(
      Array.from({ length: 30 }, (_, i) => generateLevel(i + 1, 3, CONTENT, LOOK).targetPath),
    );
    expect(distinctTargets.size).toBeGreaterThanOrEqual(5);
  });
});
