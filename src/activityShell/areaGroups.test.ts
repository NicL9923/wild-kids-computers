import { describe, expect, it } from 'vitest';
import {
  defineActivity,
  EARLY_LEARNING_GROUPS,
  type ActivityDefinition,
  type ActivityGroup,
} from '../core/activityKit/defineActivity.ts';
import { defineStrings } from '../core/strings/defineStrings.ts';
import { activitiesFor } from '../registry/activities.ts';
import { groupActivities, groupIndexFor, groupPicture, MIN_GROUP_SIZE } from './areaGroups.ts';

const fixtureStrings = defineStrings('group-fixture', {
  title: { text: 'Fixture' },
  goal: { text: 'Goal.', silent: 'parent' },
  say: { text: 'Play.' },
});

function makeActivity(id: string, group: ActivityGroup, order: number): ActivityDefinition {
  return defineActivity({
    id,
    area: 'early-learning',
    group,
    order,
    bands: ['band-3-5', 'band-6-8', 'band-9-12'],
    goal: fixtureStrings.goal,
    title: fixtureStrings.title,
    icon: { emoji: 'flower' },
    inputs: ['click'],
    instruction: fixtureStrings.say,
    load: () => Promise.resolve({ default: () => null }),
    kind: 'free',
    generateLevel: () => null,
  });
}

describe('groupActivities', () => {
  it('returns no groups for areas without grouping', () => {
    expect(groupActivities('computer-skills', activitiesFor('computer-skills', 'band-3-5'))).toEqual([]);
    expect(groupActivities('toy-desktop', activitiesFor('toy-desktop', 'band-6-8'))).toEqual([]);
    expect(groupActivities('robot-painter', activitiesFor('robot-painter', 'band-9-12'))).toEqual([]);
  });

  it('gives every real early-learning band balanced groups of at least four', () => {
    const expected = {
      'band-3-5': ['letters', 'numbers', 'shapes-and-body', 'puzzles'],
      'band-6-8': ['letters', 'numbers', 'shapes-and-body', 'puzzles', 'our-world'],
      'band-9-12': ['letters', 'numbers', 'shapes-and-body', 'puzzles', 'our-world'],
    } as const;

    for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
      const activities = activitiesFor('early-learning', band);
      const groups = groupActivities('early-learning', activities);
      expect(groups.map((group) => group.id)).toEqual(expected[band]);
      for (const group of groups) {
        expect(group.activities.length).toBeGreaterThanOrEqual(MIN_GROUP_SIZE);
      }
      // Every activity appears once and keeps its place.
      const flattened = groups.flatMap((group) => group.activities.map((activity) => activity.id));
      expect(flattened).toHaveLength(activities.length);
      expect(new Set(flattened).size).toBe(activities.length);
    }
  });

  it('puts listening before letters in early-learning', () => {
    const ids = activitiesFor('early-learning', 'band-3-5').map((activity) => activity.id);
    expect(ids.slice(0, 8)).toEqual([
      'rhyming-pairs',
      'first-sound',
      'letter-sounds',
      'hear-it-blend-it',
      'find-the-letter',
      'big-and-little-letters',
      'build-the-word',
      'alphabet-order',
    ]);
  });

  it('opens share it out and big sums to 6-8 and starts 9-12 at 3', () => {
    const band68 = activitiesFor('early-learning', 'band-6-8').map((activity) => activity.id);
    expect(band68).toContain('share-it-out');
    expect(band68).toContain('big-sums');
    for (const [id, max] of [
      ['share-it-out', 3],
      ['big-sums', 4],
    ] as const) {
      const found = activitiesFor('early-learning', 'band-6-8').find((activity) => activity.id === id);
      if (found?.kind !== 'rounds') throw new Error(`${id} must be a rounds activity.`);
      expect(found.difficulty['band-6-8']).toEqual({ min: 1, max });
      expect(found.difficulty['band-9-12']?.min).toBe(3);
    }
  });

  it('keeps all five groups separate at 45 tiles when each has at least four', () => {
    const counts: Record<ActivityGroup, number> = {
      letters: 12,
      numbers: 12,
      'shapes-and-body': 7,
      puzzles: 9,
      'our-world': 5,
    };
    let order = 1;
    const activities = EARLY_LEARNING_GROUPS.flatMap((group) =>
      Array.from({ length: counts[group] }, (_, index) => makeActivity(`${group}-${String(index)}`, group, order++)),
    );
    expect(activities).toHaveLength(45);
    const groups = groupActivities('early-learning', activities);
    expect(groups.map((group) => [group.id, group.activities.length])).toEqual([
      ['letters', 12],
      ['numbers', 12],
      ['shapes-and-body', 7],
      ['puzzles', 9],
      ['our-world', 5],
    ]);
  });

  it('folds a small first group into the next neighbor and keeps items in order', () => {
    const activities = [
      makeActivity('a-1', 'letters', 10),
      makeActivity('a-2', 'letters', 20),
      makeActivity('n-1', 'numbers', 30),
      makeActivity('n-2', 'numbers', 40),
      makeActivity('n-3', 'numbers', 50),
      makeActivity('n-4', 'numbers', 60),
    ];
    const groups = groupActivities('early-learning', activities);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.id).toBe('numbers');
    expect(groups[0]?.activities.map((activity) => activity.id)).toEqual(['a-1', 'a-2', 'n-1', 'n-2', 'n-3', 'n-4']);
  });

  it('finds the group holding an anchor and provides a picture for every group', () => {
    const groups = groupActivities('early-learning', activitiesFor('early-learning', 'band-3-5'));
    expect(groupIndexFor(groups, null)).toBe(0);
    expect(groupIndexFor(groups, 'unknown')).toBe(0);
    expect(groupIndexFor(groups, 'count-the-flowers')).toBe(1);
    expect(groupIndexFor(groups, 'animal-homes')).toBe(3);
    for (const group of EARLY_LEARNING_GROUPS) {
      expect(groupPicture(group)).toBeTruthy();
    }
  });
});
