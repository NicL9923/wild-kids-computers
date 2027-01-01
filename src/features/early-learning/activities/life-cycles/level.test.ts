import { describe, expect, it } from 'vitest';
import { COMPARE_ANSWER, COMPARISONS, CYCLES } from './cycles.ts';
import { generateLevel, MAX_DIFFICULTY, type LifeCyclesLevel } from './level.ts';
import { strings } from './strings.ts';

const SEEDS = Array.from({ length: 240 }, (_, index) => index * 5_381 + 3);

function problems(level: LifeCyclesLevel): string[] {
  const found: string[] = [];
  if (level.mode === 'order') {
    const open = level.anchorFirst ? level.stages.slice(1) : level.stages;
    const expectedIds = open.map((stage) => stage.id);
    if (level.tray.length !== expectedIds.length) found.push('tray length mismatch');
    if (new Set(level.tray).size !== level.tray.length) found.push('tray repeats');
    if (level.tray.every((id, index) => id === expectedIds[index])) found.push('tray is already in order');
    for (const id of expectedIds) {
      if (!level.tray.includes(id)) found.push(`missing ${id} from tray`);
    }
  } else {
    if (level.left === level.right) found.push('comparing a cycle with itself');
    if (level.choices.length !== 3) found.push('compare should offer 3 choices');
    if (new Set(level.choices).size !== 3) found.push('compare choice repeats');
    if (!level.choices.includes(COMPARE_ANSWER)) found.push('compare answer missing');
  }
  return found;
}

describe('life-cycles generateLevel', () => {
  it('uses chrysalis and never calls a butterfly pupa a cocoon', () => {
    const butterfly = CYCLES.find((cycle) => cycle.id === 'butterfly');
    expect(butterfly?.fullStages.map((stage) => stage.id)).toEqual([
      'butterfly-eggs',
      'caterpillar',
      'chrysalis',
      'butterfly',
    ]);
    expect(strings['stage-chrysalis'].text).toBe('Chrysalis');
  });

  it.each([1, 2, 3])('at difficulty %i (ages 3-5) offers 3 stages in a line', (difficulty) => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-3-5');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      if (level.mode !== 'order') throw new Error('Expected order mode');
      expect(level.stages).toHaveLength(3);
      expect(level.loop).toBe(false);
    }
  });

  it.each([
    [4, 1, [4]],
    [5, 4, [4]],
    [6, 5, [4, 5]],
  ] as const)(
    'at difficulty %i (ages 6-8) offers %i starting offsets and stage lengths %j in a loop',
    (difficulty, expectedOffsets, expectedLengths) => {
      const offsets = new Set<number>();
      const lengths = new Set<number>();
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        if (level.mode !== 'order') throw new Error('Expected order mode');
        expect(level.loop).toBe(true);
        expect(level.anchorFirst).toBe(true);
        lengths.add(level.stages.length);
        offsets.add(level.startOffset);
      }
      expect(offsets.size).toBe(expectedOffsets);
      expect([...lengths].toSorted((a, b) => a - b)).toEqual([...expectedLengths]);
    },
  );

  it.each([7, 8, 9])('at difficulty %i (ages 9-12) compares two life cycles side by side', (difficulty) => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-9-12');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      if (level.mode !== 'compare') throw new Error('Expected compare mode');
      seen.add(level.compareId);
    }
    expect(seen.size).toBe(COMPARISONS.filter((entry) => entry.minTier <= difficulty).length);
  });

  it('is pure for the same seed and changes for another', () => {
    expect(generateLevel(4, 5, 'band-6-8')).toEqual(generateLevel(4, 5, 'band-6-8'));
    expect(generateLevel(4, 5, 'band-6-8')).not.toEqual(generateLevel(5, 5, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 9, not/);
  });
});
