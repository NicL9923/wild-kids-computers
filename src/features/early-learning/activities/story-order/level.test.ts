import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_DIFFICULTY, shuffledTray, type StoryOrderLevel } from './level.ts';
import { STORIES, WHY_ANSWER } from './stories.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 4_903 + 7);

function problems(level: StoryOrderLevel): string[] {
  const found: string[] = [];
  if (new Set(level.tray).size !== level.tray.length) found.push('tray beat repeats');
  const expectedTrayCount = level.firstFixed ? level.beats.length - 1 : level.beats.length;
  if (level.tray.length !== expectedTrayCount) found.push('wrong tray length');
  const inOrder = level.tray.every((beat, idx) => idx === 0 || beat > (level.tray[idx - 1] ?? -1));
  if (inOrder) found.push('tray is already in chronological order');
  if (level.askWhy) {
    if (level.whyChoices.length !== 3) found.push('why choices should have 3 options');
    if (new Set(level.whyChoices).size !== 3) found.push('why choice repeats');
    if (!level.whyChoices.includes(WHY_ANSWER)) found.push('why answer missing');
  } else if (level.whyChoices.length !== 0) {
    found.push('why choices present when askWhy is false');
  }
  return found;
}

describe('story-order generateLevel', () => {
  it.each([
    [1, 3, true, false, 4],
    [2, 3, false, false, 6],
    [3, 3, false, false, 8],
    [4, 3, false, true, 8],
    [5, 4, false, true, 8],
    [6, 4, false, true, 8],
  ] as const)(
    'at difficulty %i gives %i beats (firstFixed=%s, askWhy=%s) across %i stories',
    (difficulty, beats, firstFixed, askWhy, storyCount) => {
      const seenStories = new Set<string>();
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-3-5');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        expect(level.beats).toHaveLength(beats);
        expect(level.firstFixed).toBe(firstFixed);
        expect(level.askWhy).toBe(askWhy);
        seenStories.add(level.storyId);
      }
      expect(seenStories.size).toBe(storyCount);
    },
  );

  it('has at least six original stories and puts the why answer in every slot', () => {
    expect(STORIES.length).toBeGreaterThanOrEqual(6);
    const positions = new Set(SEEDS.map((seed) => generateLevel(seed, 4, 'band-6-8').whyChoices.indexOf(WHY_ANSWER)));
    expect([...positions].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it('repeats a round for the same seed and changes it for another', () => {
    expect(generateLevel(5, 3, 'band-3-5')).toEqual(generateLevel(5, 3, 'band-3-5'));
    expect(generateLevel(5, 3, 'band-3-5')).not.toEqual(generateLevel(6, 3, 'band-3-5'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 6, not/);
  });

  it('falls back to a rotated order when shuffle stays chronological', () => {
    const identity = {
      next: () => 0,
      int: (min: number) => min,
      pick: <T>(items: readonly T[]) => {
        const first = items[0];
        if (first === undefined) throw new RangeError('empty');
        return first;
      },
      shuffle: <T>(items: readonly T[]) => [...items],
      sample: <T>(items: readonly T[], count: number) => items.slice(0, count),
    };
    expect(shuffledTray(identity, [0, 1, 2])).toEqual([1, 2, 0]);
  });
});
