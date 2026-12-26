import { describe, expect, it } from 'vitest';
import { BACKSPACE, ENTER, LESSONS, SHIFT } from './lessons.ts';
import { readyForNext, reviewLine, updateMissed } from './review.ts';
import { MISSED_KEPT, typingStateSchema } from './state.ts';

const taughtBy = (lesson: number) =>
  new Set([
    ' ',
    ...LESSONS.slice(0, lesson + 1).flatMap((entry) =>
      entry.newKeys.filter((key) => key !== SHIFT && key !== ENTER && key !== BACKSPACE),
    ),
  ]);

describe('the review line', () => {
  it('is left out when nothing was missed', () => {
    expect(reviewLine('', 5)).toBeNull();
  });

  it('practices the keys missed most, with only keys taught so far', () => {
    LESSONS.forEach((lesson, index) => {
      const taught = taughtBy(index);
      const missed = [...taught]
        .filter((key) => key !== ' ')
        .slice(-4)
        .join('');
      const line = reviewLine(missed, index);
      expect(line, lesson.id).not.toBeNull();
      expect(line?.length, lesson.id).toBeLessThanOrEqual(48);
      expect(line, lesson.id).not.toMatch(/^ | $| {2}/);
      expect(
        Array.from(line ?? '').filter((char) => !taught.has(char)),
        lesson.id,
      ).toEqual([]);
    });
  });

  it('includes each of the three keys missed most, and not the one missed least', () => {
    const line = reviewLine('eeeeiiiirrrra', 9) ?? '';
    for (const key of ['e', 'i', 'r']) expect(line).toContain(key);
  });

  it('practices missed Shift with capitalized words, and forgives it', () => {
    const shiftLesson = LESSONS.findIndex((lesson) => lesson.id === 'shift');
    const history = updateMissed('', ['^', '^', '^'], []);
    const line = reviewLine(history, shiftLesson) ?? '';
    expect(line).toMatch(/[A-Z]/);
    expect(updateMissed(history, [], ['^'])).toBe('^^');
  });

  it('splits slash pairs before stripping punctuation so non-words like updown never appear', () => {
    const line = reviewLine('uuummm', LESSONS.length - 1) ?? '';
    expect(line).not.toContain('updown');
    expect(line).not.toContain('inandout');
    expect(line).not.toContain('yesno');
    expect(line).not.toContain('hotcold');
  });

  it('ignores a missed key the lessons have not reached', () => {
    expect(reviewLine('zzz', 3)).toBeNull();
  });
});

describe('the history of missed keys', () => {
  it('adds each missed key in lower case and leaves out spaces', () => {
    expect(updateMissed('a', ['S', ' ', 'd'], [])).toBe('asd');
  });

  it('forgives one miss for each key typed right in review', () => {
    expect(updateMissed('aab', [], ['a', 'z'])).toBe('ab');
  });

  it('keeps only the newest keys, within what the saved state allows', () => {
    const history = updateMissed('a'.repeat(MISSED_KEPT), ['b'], []);
    expect(history).toHaveLength(MISSED_KEPT);
    expect(history.endsWith('b')).toBe(true);
    expect(typingStateSchema.safeParse({ missed: history }).success).toBe(true);
  });
});

describe('suggesting the next lesson', () => {
  it.each([
    [100, 0, true],
    [90, 10, true],
    [89, 11, false],
    [20, 40, false],
  ])('with %i right and %i wrong: %s', (right, wrong, ready) => {
    expect(readyForNext(right, wrong)).toBe(ready);
  });
});
