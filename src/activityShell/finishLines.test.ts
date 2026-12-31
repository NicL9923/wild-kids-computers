import { describe, expect, it } from 'vitest';
import { defineStrings, type StringHandle } from '../core/strings/defineStrings.ts';
import { findFinishLineProblems, finishLineFor, finishLinesPath } from './finishLines.ts';

describe('finishLineFor', () => {
  it('prefers the activity definition finishLine over the area table', () => {
    const own = defineStrings('test-own-finish', { done: { text: 'You finished your own activity.' } });
    expect(finishLineFor({ id: 'count-the-flowers', finishLine: own.done })).toBe(own.done);
    expect(finishLineFor('count-the-flowers')?.id).toBe('finish-early-learning.count-the-flowers');
  });
});

describe('findFinishLineProblems', () => {
  it('passes when every activity has a spoken finish line in the area file or on its definition', () => {
    const lines = defineStrings('test-finish', {
      'count-the-flowers': { text: 'You counted flowers.' },
    });
    const own = defineStrings('test-finish-own', {
      done: { text: 'You checked a pay stub.' },
    });
    expect(
      findFinishLineProblems(
        [
          { id: 'count-the-flowers', area: 'early-learning' },
          { id: 'read-a-paycheck', area: 'early-learning', finishLine: own.done },
        ],
        new Map(Object.entries(lines)),
      ),
    ).toEqual([]);
  });

  it('names the activity and the exact area file when a finish line is missing', () => {
    const problems = findFinishLineProblems([{ id: 'new-math-game', area: 'early-learning' }], new Map());
    expect(problems).toEqual([
      `new-math-game: missing finish line. Set finishLine in activity.ts or add 'new-math-game': { text: 'You ...' } to ${finishLinesPath('early-learning')}.`,
    ]);
  });

  it('rejects a silent finish line and names the file', () => {
    const lines = defineStrings('test-finish-silent', {
      'new-ai-lesson': { text: 'You sorted examples.', silent: 'parent' },
    });
    const problems = findFinishLineProblems(
      [{ id: 'new-ai-lesson', area: 'toy-desktop' }],
      new Map<string, StringHandle>(Object.entries(lines)),
    );
    expect(problems).toEqual([
      'new-ai-lesson: finish line in src/features/toy-desktop/finish/strings.ts must be spoken (remove silent).',
    ]);
  });

  it('flags an orphaned finish line with no matching activity', () => {
    const lines = defineStrings('test-finish-orphan', {
      'old-game': { text: 'You played the old game.' },
    });
    expect(findFinishLineProblems([], new Map(Object.entries(lines)))).toEqual([
      "old-game: finish line has no matching activity. Remove it from its area's finish/strings.ts.",
    ]);
  });
});
