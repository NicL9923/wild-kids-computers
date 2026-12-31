import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_STORY_DIFFICULTY, type StoryLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 4_421 + 9);

function problems(level: StoryLevel): string[] {
  const found: string[] = [];
  if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('answer not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('duplicate choices');
  if (level.answer < 1) found.push('answer must be positive');
  if (level.mode === 'part-whole' && level.second + level.answer !== level.first) found.push('part-whole mismatch');
  if (level.mode === 'compare' && level.first - level.second !== level.answer) found.push('compare mismatch');
  if (level.mode === 'start-unknown') {
    const ok =
      level.action === 'joined'
        ? level.answer + level.second === level.first
        : level.answer - level.second === level.first;
    if (!ok) found.push('start-unknown mismatch');
  }
  return found;
}

describe('generateLevel', () => {
  it.each(Array.from({ length: MAX_STORY_DIFFICULTY }, (_, index) => index + 1))(
    'produces valid solvable rounds at difficulty %i',
    (difficulty) => {
      for (const seed of SEEDS) {
        expect(problems(generateLevel(seed, difficulty, 'band-6-8')), `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('covers part-whole, compare, and start-unknown modes across tiers', () => {
    expect(SEEDS.every((seed) => generateLevel(seed, 1, 'band-3-5').mode === 'part-whole')).toBe(true);
    expect(SEEDS.every((seed) => generateLevel(seed, 4, 'band-6-8').mode === 'compare')).toBe(true);
    expect(SEEDS.every((seed) => generateLevel(seed, 7, 'band-6-8').mode === 'start-unknown')).toBe(true);
    const pastModes = new Set(SEEDS.map((seed) => generateLevel(seed, MAX_STORY_DIFFICULTY, 'band-6-8').mode));
    expect([...pastModes].toSorted()).toEqual(['compare', 'part-whole', 'start-unknown']);
  });

  it('is pure and rejects invalid difficulties', () => {
    expect(generateLevel(42, 5, 'band-6-8')).toEqual(generateLevel(42, 5, 'band-6-8'));
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 9/);
    expect(() => generateLevel(1, MAX_STORY_DIFFICULTY + 1, 'band-6-8')).toThrow(/difficulty 1 to 9/);
  });
});
