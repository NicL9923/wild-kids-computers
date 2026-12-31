import { describe, expect, it } from 'vitest';
import { isWordDecodableAtStep, soundsOfWord } from '../../reading/phonics.ts';
import { generateLevel, MAX_DIFFICULTY, type ReadAndHearLevel } from './level.ts';
import { wordHandle } from './strings.ts';
import { ALL_WORDS, TIERS } from './words.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 2_657 + 17);

function problems(level: ReadAndHearLevel): string[] {
  const found: string[] = [];
  if (level.speakers.filter((word) => word === level.answer).length !== 1) found.push('answer not offered once');
  if (new Set(level.speakers).size !== 3) found.push('duplicate speaker word');
  const soundKeys = level.speakers.map((word) =>
    soundsOfWord(word)
      .map((s) => s.id)
      .join('|'),
  );
  if (new Set(soundKeys).size !== 3) found.push(`two speakers sound alike: ${level.speakers.join(', ')}`);
  return found;
}

describe('read-and-hear word bank', () => {
  it('uses only words strictly decodable at each tier phonics step', () => {
    const violations: string[] = [];
    for (const [index, tier] of TIERS.entries()) {
      for (const triad of tier.triads) {
        for (const word of triad.words) {
          if (!isWordDecodableAtStep(word, tier.phonicsStep)) {
            violations.push(`level ${String(index + 1)} (step ${String(tier.phonicsStep)}): ${word}`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('gives every word a spoken string handle and unique triad ids', () => {
    const triadIds = TIERS.flatMap((tier) => tier.triads.map((triad) => triad.id));
    expect(new Set(triadIds).size).toBe(triadIds.length);
    for (const word of ALL_WORDS) {
      expect(wordHandle(word).text, word).toBe(word);
    }
  });
});

describe('read-and-hear generateLevel', () => {
  it.each(Array.from({ length: MAX_DIFFICULTY }, (_, index) => index + 1))(
    'at difficulty %i offers 3 distinct speakers with the answer in every slot',
    (difficulty) => {
      const positions = new Set<number>();
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        positions.add(level.speakers.indexOf(level.answer));
      }
      expect([...positions].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
    },
  );

  it('repeats a round for the same seed', () => {
    expect(generateLevel(42, 4, 'band-6-8')).toEqual(generateLevel(42, 4, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 2.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 10, not/);
  });
});
