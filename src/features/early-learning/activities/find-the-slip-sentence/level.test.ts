import { describe, expect, it } from 'vitest';
import { validateFindTheSlipPuzzle } from '../../../../core/activityKit/deeper/findTheSlip.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, SENTENCE_SLIPS } from './level.ts';
import { strings } from './strings.ts';

describe('find-the-slip-sentence level', () => {
  it('gives every sentence item unique id, distinct fix choices, and non-matching slip text', () => {
    const ids = SENTENCE_SLIPS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of SENTENCE_SLIPS) {
      const shownText = strings[item.parts[item.slipIndex]].text;
      const correctText = strings[item.correctFix].text;
      const wrongA = strings[item.wrongFixes[0]].text;
      const wrongB = strings[item.wrongFixes[1]].text;
      expect(shownText).not.toBe(correctText);
      expect(new Set([correctText, wrongA, wrongB]).size).toBe(3);
      expect(wrongA).not.toBe(shownText);
      expect(wrongB).not.toBe(shownText);

      // Build the full printed sentences for shown, fixed, and both wrong fixes.
      const joinWith = (replacement: string) =>
        item.parts.map((part, idx) => (idx === item.slipIndex ? replacement : strings[part].text)).join(' ');
      const fixedSentence = joinWith(correctText);
      const wrongSentences = [joinWith(wrongA), joinWith(wrongB)];
      expect(fixedSentence).toMatch(/^[A-Z].*[.?]$/);
      for (const bad of wrongSentences) {
        expect(bad).not.toBe(fixedSentence);
      }
    }

    // Regression checks for ambiguous items that previously had a valid second reading or wrong fix.
    const wind = SENTENCE_SLIPS.find((item) => item.id === 't3-wind');
    if (wind === undefined) throw new Error('Missing t3-wind item');
    const sentenceWith = (key: (typeof wind.parts)[number]) =>
      wind.parts.map((part, idx) => (idx === wind.slipIndex ? strings[key].text : strings[part].text)).join(' ');
    expect(sentenceWith(wind.correctFix)).toBe('The trail goes through the tall pines.');
    expect(sentenceWith(wind.wrongFixes[0])).not.toContain('heard the wind throw');
    expect(sentenceWith(wind.wrongFixes[1])).not.toContain('heard the wind throw');

    for (const id of ['t4-coat', 't4-seed'] as const) {
      const item = SENTENCE_SLIPS.find((entry) => entry.id === id);
      if (item === undefined) throw new Error(`Missing ${id} item`);
      const wrongTexts = item.wrongFixes.map((key) => strings[key].text);
      expect(wrongTexts).not.toContain('or');
    }
  });

  it('generates deterministic valid puzzles with >= 3 distinct questions per difficulty', () => {
    for (let difficulty = 1; difficulty <= MAX_PAST_DIFFICULTY; difficulty += 1) {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(generateLevel(seed, difficulty, 'band-6-8')).toEqual(level);
        expect(validateFindTheSlipPuzzle(level.puzzle)).toEqual([]);
        seen.add(level.itemId);
      }
      expect(seen.size).toBeGreaterThanOrEqual(3);
    }
    expect(MAX_DIFFICULTY).toBe(6);
    expect(MAX_PAST_DIFFICULTY).toBe(8);
  });

  it.each([0, MAX_PAST_DIFFICULTY + 1, 1.5])('rejects invalid difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 8/);
  });
});
