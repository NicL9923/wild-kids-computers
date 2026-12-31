import { describe, expect, it } from 'vitest';
import { defineStrings } from '../../core/strings/defineStrings.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { findTogetherLineProblems, TOGETHER_LINES, togetherLineFor } from './togetherLines.ts';

describe('try together lines', () => {
  const definitions = allActivityModules.map((module) => module.definition);

  it('has one for every activity (on its definition or in together/strings.ts) and no orphans', () => {
    expect(findTogetherLineProblems(definitions, TOGETHER_LINES)).toEqual([]);
  });

  it('prefers the activity definition togetherLine over the area table', () => {
    const own = defineStrings('test-own-together', { tryIt: { text: 'Count coins together.' } });
    expect(togetherLineFor({ id: 'count-the-flowers', togetherLine: own.tryIt })).toBe(own.tryIt);
    expect(togetherLineFor('count-the-flowers')).toBe(TOGETHER_LINES.get('count-the-flowers'));
  });

  it('accepts a definition togetherLine without an entry in together/strings.ts and flags missing or orphaned entries', () => {
    const own = defineStrings('test-together-check', { tryIt: { text: 'Look at a real receipt together.' } });
    const shared = defineStrings('test-together-shared', {
      'known-game': { text: 'Play together.', silent: 'parent' },
      'gone-game': { text: 'Old line.', silent: 'parent' },
    });
    expect(
      findTogetherLineProblems(
        [{ id: 'known-game' }, { id: 'new-game', togetherLine: own.tryIt }, { id: 'missing-game' }],
        new Map(Object.entries(shared)),
      ),
    ).toEqual([
      'missing-game: missing together line. Set togetherLine in activity.ts or add it to together/strings.ts.',
      "gone-game: together line has no matching activity. Remove it from its area's together/strings.ts.",
    ]);
  });
});
