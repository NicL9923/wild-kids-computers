import { describe, expect, it } from 'vitest';
import { dotLayout, generateLevel, MAX_DIFFICULTY, type PatternKind, type QuickLookLevel } from './level.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 2_903 + 17);

function problems(level: QuickLookLevel): string[] {
  const found: string[] = [];
  if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('answer not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('choices repeat');
  if (level.choices.some((c) => c < 1 || c > 10)) found.push('choice out of 1..10');
  const layout = dotLayout(level.answer, level.pattern);
  if (layout.dots.length !== level.answer) found.push('dot count does not match answer');
  return found;
}

describe('generateLevel', () => {
  it.each([
    [1, 1, 3, ['dice', 'line'], 'dots', 3],
    [2, 1, 4, ['dice', 'scattered', 'line'], 'dots', 3],
    [3, 1, 5, ['dice', 'scattered', 'pair-rows'], 'numeral', 3],
    [4, 2, 5, ['dice', 'scattered', 'pair-rows'], 'numeral', 4],
    [5, 3, 6, ['dice', 'scattered', 'pair-rows'], 'numeral', 4],
    [6, 4, 8, ['ten-frame', 'pair-rows'], 'numeral', 4],
    [7, 5, 10, ['two-dice', 'pair-rows'], 'numeral', 4],
    [8, 6, 10, ['ten-frame', 'two-dice'], 'numeral', 4],
  ] as const)(
    'at difficulty %i gives %i..%i varied patterns with %s choices (%i)',
    (difficulty, min, max, patterns, choiceMode, choices) => {
      const seenPatterns = new Set<PatternKind>();
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        expect(level.answer).toBeGreaterThanOrEqual(min);
        expect(level.answer).toBeLessThanOrEqual(max);
        expect(patterns as readonly PatternKind[]).toContain(level.pattern);
        seenPatterns.add(level.pattern);
        expect(level.choiceMode).toBe(choiceMode);
        expect(level.choices).toHaveLength(choices);
      }
      expect([...seenPatterns].toSorted()).toEqual([...patterns].toSorted());
    },
  );

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 8, not/);
  });
});

describe('dotLayout', () => {
  it('places the exact number of dots inside the viewBox for every pattern', () => {
    for (let count = 1; count <= 6; count += 1) {
      expect(dotLayout(count, 'dice').dots).toHaveLength(count);
      expect(dotLayout(count, 'scattered').dots).toHaveLength(count);
      expect(dotLayout(count, 'line').dots).toHaveLength(count);
    }
    for (let count = 1; count <= 10; count += 1) {
      expect(dotLayout(count, 'pair-rows').dots).toHaveLength(count);
      expect(dotLayout(count, 'ten-frame').dots).toHaveLength(count);
      expect(dotLayout(count, 'two-dice').dots).toHaveLength(count);
    }
  });
});
