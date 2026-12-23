import { describe, expect, it } from 'vitest';
import { allActivityModules } from '../../registry/activities.ts';
import { TOGETHER_LINES } from './togetherLines.ts';

describe('try together lines', () => {
  const activities = allActivityModules.map((module) => module.definition.id);

  it('has one for every activity, so the overview can always name something to do', () => {
    expect(activities.filter((id) => !TOGETHER_LINES.has(id))).toEqual([]);
  });

  it('has none left behind by an activity that was renamed or removed', () => {
    expect([...TOGETHER_LINES.keys()].filter((id) => !activities.includes(id))).toEqual([]);
  });
});
