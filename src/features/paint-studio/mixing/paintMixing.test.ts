import { describe, expect, it } from 'vitest';
import { BANDS } from '../../../core/bands.ts';
import {
  BASE_PAINT_IDS,
  WARM_COOL_ITEMS,
  basePaintsFor,
  buildPredictMixRounds,
  buildWarmCoolDeck,
  mixPaints,
  temperatureOf,
} from './paintMixing.ts';

describe('real pigment paint mixing table', () => {
  it('follows subtractive paint mixing rather than RGB screen light mixing', () => {
    // Blue + yellow paint makes green (not gray/white as in RGB light).
    expect(mixPaints('blue', 'yellow').id).toBe('green');
    expect(mixPaints('red', 'yellow').id).toBe('orange');
    expect(mixPaints('red', 'blue').id).toBe('purple');
    // Tints with white
    expect(mixPaints('red', 'white').id).toBe('pink');
    expect(mixPaints('blue', 'white').id).toBe('sky-blue');
    expect(mixPaints('black', 'white').id).toBe('gray');
    // Complementary paints make brown (not yellow/white as in RGB light).
    expect(mixPaints('red', 'green').id).toBe('brown');
    expect(mixPaints('orange', 'blue').id).toBe('brown');
    expect(mixPaints('yellow', 'purple').id).toBe('brown');
  });

  it('is commutative and defined for every pair of base paints', () => {
    for (const a of BASE_PAINT_IDS) {
      expect(mixPaints(a, a).id).toBe(a);
      for (const b of BASE_PAINT_IDS) {
        expect(mixPaints(a, b)).toEqual(mixPaints(b, a));
      }
    }
  });

  it('offers five core paints to ages 3-5 and all eight to older bands', () => {
    expect(basePaintsFor('band-3-5')).toHaveLength(5);
    expect(basePaintsFor('band-6-8')).toHaveLength(8);
    expect(basePaintsFor('band-9-12')).toHaveLength(8);
  });
});

describe('buildPredictMixRounds', () => {
  it('generates solvable, distinct-choice prediction rounds across bands and seeds', () => {
    for (const band of BANDS) {
      for (let seed = 0; seed < 25; seed += 1) {
        const rounds = buildPredictMixRounds(band, seed);
        expect(rounds.length).toBeGreaterThanOrEqual(6);
        const ids = new Set(rounds.map((r) => r.id));
        expect(ids.size).toBe(rounds.length);
        for (const round of rounds) {
          const realId = mixPaints(round.first, round.second).id;
          expect(round.answer).toBe(realId);
          expect(round.choices).toHaveLength(3);
          expect(new Set(round.choices).size).toBe(3);
          expect(round.choices.filter((c) => c === realId)).toHaveLength(1);
        }
      }
    }
  });
});

describe('warm and cool sorting', () => {
  it('classifies red, orange, yellow as warm and blue, green, purple as cool', () => {
    expect(WARM_COOL_ITEMS).toHaveLength(6);
    expect(temperatureOf('red')).toBe('warm');
    expect(temperatureOf('orange')).toBe('warm');
    expect(temperatureOf('yellow')).toBe('warm');
    expect(temperatureOf('blue')).toBe('cool');
    expect(temperatureOf('green')).toBe('cool');
    expect(temperatureOf('purple')).toBe('cool');
    expect(temperatureOf('white')).toBeNull();
    expect(temperatureOf('black')).toBeNull();

    const deckA = buildWarmCoolDeck(1);
    const deckB = buildWarmCoolDeck(2);
    expect(deckA).toHaveLength(6);
    expect(new Set(deckA.map((i) => i.id)).size).toBe(6);
    expect(deckA.map((i) => i.id)).not.toEqual(deckB.map((i) => i.id));
  });
});
