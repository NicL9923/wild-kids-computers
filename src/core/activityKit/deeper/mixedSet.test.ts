import { describe, expect, it } from 'vitest';
import { asLookBand } from '../../bands.ts';
import type { ActivityProgress } from '../../storage/schemas.ts';
import { defineActivity } from '../defineActivity.ts';
import { defaultReachBySubject } from '../moduleIds.ts';
import { defineStrings } from '../../strings/defineStrings.ts';
import {
  eligibleMixedActivities,
  hasPlayedActivity,
  MIXED_SET_ID,
  mixedRoundSetup,
  pickMixedSet,
  type MixedCandidate,
} from './mixedSet.ts';

const playedRound = (difficulty = 3): ActivityProgress => ({
  difficulty,
  recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 1_700_000_000_000, level: difficulty, lookBand: 'band-6-8' }],
  daysPracticed: ['2026-01-01'],
});

const emptyProgress = (): ActivityProgress => ({
  recentRounds: [],
  daysPracticed: [],
});

const catalog: readonly MixedCandidate[] = [
  { id: 'g-math', area: 'early-learning', group: 'numbers', order: 1, bands: ['band-6-8'], kind: 'rounds' },
  { id: 'g-read', area: 'early-learning', group: 'letters', order: 2, bands: ['band-6-8'], kind: 'rounds' },
  { id: 'g-puzzle', area: 'early-learning', group: 'puzzles', order: 3, bands: ['band-6-8'], kind: 'rounds' },
  { id: 'g-computer', area: 'computer-skills', order: 4, bands: ['band-6-8'], kind: 'rounds' },
  { id: 'g-unplayed', area: 'early-learning', group: 'our-world', order: 5, bands: ['band-6-8'], kind: 'rounds' },
  { id: 'g-free', area: 'robot-painter', order: 6, bands: ['band-6-8'], kind: 'free' },
  { id: 'g-seq', area: 'robot-painter', order: 7, bands: ['band-6-8'], kind: 'sequence' },
  {
    id: 'g-restricted',
    area: 'early-learning',
    group: 'our-world',
    order: 8,
    bands: ['band-9-12'],
    restrictedTo: 'band-9-12',
    kind: 'rounds',
  },
  { id: 'g-teen', area: 'life-prep', order: 9, bands: ['band-13-17'], kind: 'rounds' },
  { id: MIXED_SET_ID, area: 'early-learning', group: 'puzzles', order: 1740, bands: ['band-6-8'], kind: 'rounds' },
];

describe('mixedSet', () => {
  it('recognizes played activities from rounds or practice days', () => {
    expect(hasPlayedActivity(undefined)).toBe(false);
    expect(hasPlayedActivity(emptyProgress())).toBe(false);
    expect(hasPlayedActivity(playedRound())).toBe(true);
    expect(hasPlayedActivity({ recentRounds: [], daysPracticed: ['2026-01-01'] })).toBe(true);
  });

  it('returns no games for band-3-5 and excludes unplayed, non-rounds, self, hidden, and restricted games', () => {
    const progress = {
      activities: {
        'g-math': playedRound(),
        'g-read': playedRound(),
        'g-puzzle': playedRound(),
        'g-computer': playedRound(),
        'g-free': playedRound(),
        'g-seq': playedRound(),
        'g-restricted': playedRound(),
        'g-teen': playedRound(),
        [MIXED_SET_ID]: playedRound(),
      },
    };
    const defaultVis = { hiddenActivities: [], shownActivities: ['g-restricted', 'g-teen'] };

    expect(eligibleMixedActivities(catalog, asLookBand('band-3-5'), defaultVis, progress)).toEqual([]);

    const eligible68 = eligibleMixedActivities(catalog, asLookBand('band-6-8'), defaultVis, progress);
    expect(eligible68.map((a) => a.id)).toEqual(['g-math', 'g-read', 'g-puzzle', 'g-computer']);

    // Hidden activity, group, and place are never included.
    const hiddenVis = {
      hiddenActivities: ['g-math'],
      shownActivities: [],
      hiddenModules: {
        places: ['computer-skills' as const],
        groups: ['letters' as const],
        topics: [],
      },
    };
    const afterHidden = eligibleMixedActivities(catalog, asLookBand('band-6-8'), hiddenVis, progress);
    expect(afterHidden.map((a) => a.id)).toEqual(['g-puzzle']);
  });

  it('picks three distinct games preferring different areas/groups and returns null when fewer than three exist', () => {
    const four = catalog.slice(0, 4);
    expect(pickMixedSet(four.slice(0, 2), 42)).toBeNull();

    const picked = pickMixedSet(four, 42);
    expect(picked).not.toBeNull();
    expect(picked?.length).toBe(3);
    expect(new Set(picked?.map((item) => item.id)).size).toBe(3);
    // Deterministic for the same seed.
    expect(pickMixedSet(four, 42)?.map((item) => item.id)).toEqual(picked?.map((item) => item.id));
  });

  it('computes round setup keeping the child look band for size and speech', () => {
    const s = defineStrings('mixed-fixture', {
      title: { text: 'Fixture' },
      goal: { text: 'Fixture goal.', silent: 'parent' },
      say: { text: 'Say it.' },
    });
    const def = defineActivity({
      id: 'fixture-rounds',
      area: 'early-learning',
      group: 'numbers',
      order: 1,
      bands: ['band-6-8', 'band-9-12'],
      goal: s.goal,
      title: s.title,
      icon: { emoji: 'clover' },
      inputs: ['click'],
      instruction: s.say,
      kind: 'rounds',
      difficulty: { 'band-6-8': { min: 1, max: 4 }, 'band-9-12': { min: 3, max: 8 } },
      roundsPerSession: 3,
      generateLevel: (seed) => seed,
      load: () => Promise.resolve({ default: () => null }),
    });

    if (def.kind !== 'rounds') throw new Error('Expected rounds definition');
    const setup = mixedRoundSetup(
      def,
      asLookBand('band-6-8'),
      defaultReachBySubject(),
      { activities: { 'fixture-rounds': playedRound(3) } },
      99,
      1,
    );
    expect(setup.lookBand).toBe('band-6-8');
    expect(setup.difficulty).toBe(3);
    expect(setup.contentBand).toBe('band-6-8');
  });
});
