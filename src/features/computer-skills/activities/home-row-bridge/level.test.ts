import { describe, expect, it } from 'vitest';
import { translations as spanish } from '../../../../i18n/es/home-row-bridge.ts';
import { codeFor, fingerFor } from '../typing-course/lessons.ts';
import { ALLOWED_KEYS_BY_TIER, generateLevel, LEVEL_POOLS, WORDS_PER_ROUND, type HomeRowTier } from './level.ts';
import { strings } from './strings.ts';

const TIERS: readonly HomeRowTier[] = [1, 2, 3, 4, 5, 6, 7];

describe('home-row-bridge level generator', () => {
  it('is deterministic and picks unique prompts per round at every tier including past levels', () => {
    for (const tier of TIERS) {
      for (const seed of [1, 17, 42, 999]) {
        const level = generateLevel(seed, tier, 'band-6-8');
        expect(generateLevel(seed, tier, 'band-6-8')).toEqual(level);
        expect(level.difficulty).toBe(tier);
        expect(level.words).toHaveLength(WORDS_PER_ROUND);
        expect(new Set(level.words).size).toBe(WORDS_PER_ROUND);
        expect(level.restFirst).toBe(tier <= 2);
        expect(level.lookAtScreen).toBe(tier >= 5);
      }
    }
  });

  it('clamps out-of-range difficulties to 1..7', () => {
    expect(generateLevel(5, 0, 'band-6-8').difficulty).toBe(1);
    expect(generateLevel(5, 12, 'band-6-8').difficulty).toBe(7);
  });

  it('uses only the allowed home-row keys at each tier in both English and Spanish', () => {
    const esByKey = new Map(spanish.entries.map((entry) => [entry.id.replace('home-row-bridge.', ''), entry.text]));
    for (const tier of TIERS) {
      const allowed = new Set(ALLOWED_KEYS_BY_TIER[tier]);
      for (const key of LEVEL_POOLS[tier]) {
        const enText = strings[key].text;
        const esText = esByKey.get(key);
        expect(esText, `missing Spanish for ${key}`).toBeDefined();
        for (const [locale, text] of [
          ['en', enText],
          ['es', esText ?? ''],
        ] as const) {
          expect(text.length, `${locale} ${key}`).toBeGreaterThan(0);
          expect(text, `${locale} ${key}`).not.toMatch(/^ | $| {2}/);
          for (const char of text) {
            expect(allowed.has(char), `${locale} tier ${String(tier)} ${key}: "${char}" not in tier keys`).toBe(true);
            expect(() => fingerFor(char)).not.toThrow();
            expect(() => codeFor(char)).not.toThrow();
          }
        }
      }
    }
  });
});
