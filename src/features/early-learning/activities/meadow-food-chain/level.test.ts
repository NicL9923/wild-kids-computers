import { describe, expect, it } from 'vitest';
import { FOOD_CHAINS, PREDICT_ANSWER } from './chains.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type FoodChainLevel } from './level.ts';

const SEEDS = Array.from({ length: 240 }, (_, index) => index * 4_421 + 9);

function problems(level: FoodChainLevel): string[] {
  const found: string[] = [];
  const open = level.anchorFirst ? level.links.slice(1) : level.links;
  if (level.tray.length !== open.length) found.push('tray length mismatch');
  if (new Set(level.tray).size !== level.tray.length) found.push('tray repeats');
  if (level.tray.every((id, index) => id === open[index])) found.push('tray is already in order');
  if (level.removedIndex < 0 || level.removedIndex >= level.links.length) found.push('removedIndex out of bounds');
  if (level.choices.length !== 3) found.push('predict choices should have 3 options');
  if (new Set(level.choices).size !== 3) found.push('predict choice repeats');
  if (!level.choices.includes(PREDICT_ANSWER)) found.push('predict answer missing');
  return found;
}

describe('meadow-food-chain generateLevel', () => {
  it('orders every chain from food/energy source toward eater', () => {
    for (const chain of FOOD_CHAINS) {
      expect(chain.links.length).toBeGreaterThanOrEqual(3);
      expect(new Set(chain.links).size).toBe(chain.links.length);
      // Every chain begins with the sun or a plant.
      expect(['sun', 'clover', 'flower', 'leaf']).toContain(chain.links[0]);
    }
  });

  it.each([
    [1, 3, 3, true],
    [2, 3, 3, false],
    [3, 3, 4, false],
    [4, 4, 4, false],
    [5, 4, 5, false],
    [6, 4, 5, false],
    [7, 4, 5, false],
  ] as const)(
    'at difficulty %i builds chains of %i..%i links (anchorFirst=%s)',
    (difficulty, minLinks, maxLinks, anchorFirst) => {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        expect(level.links.length).toBeGreaterThanOrEqual(minLinks);
        expect(level.links.length).toBeLessThanOrEqual(maxLinks);
        expect(level.anchorFirst).toBe(anchorFirst);
      }
    },
  );

  it('places the prediction answer in every slot across seeds', () => {
    const slots = new Set(SEEDS.map((seed) => generateLevel(seed, 3, 'band-6-8').choices.indexOf(PREDICT_ANSWER)));
    expect([...slots].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it('is pure for the same seed and changes for another', () => {
    expect(generateLevel(7, 3, 'band-6-8')).toEqual(generateLevel(7, 3, 'band-6-8'));
    expect(generateLevel(7, 3, 'band-6-8')).not.toEqual(generateLevel(8, 3, 'band-6-8'));
  });

  it.each([0, MAX_PAST_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(
      `Meadow food chain has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  });

  it('keeps MAX_DIFFICULTY within past ceiling', () => {
    expect(MAX_DIFFICULTY).toBe(6);
    expect(MAX_PAST_DIFFICULTY).toBe(7);
  });

  it('generates a valid Find the slip food chain on past level 7 with unambiguous distractors', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const level = generateLevel(seed, MAX_PAST_DIFFICULTY, 'band-9-12');
      expect(level.slip).not.toBeNull();
      const slip = level.slip;
      if (slip === null) continue;
      expect(slip.steps.length).toBe(level.links.length);
      expect(slip.fixes.length).toBe(3);
      expect(new Set(slip.fixes.map((f) => f.id)).size).toBe(3);
      expect(slip.fixes.some((f) => f.id === slip.correctFixId)).toBe(true);
      const slipStep = slip.steps.find((s) => s.id === slip.slipStepId);
      expect(slipStep?.meta?.shown).not.toBe(slipStep?.meta?.fixed);
    }
  });
});
