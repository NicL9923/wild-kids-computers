import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import { STORIES, WHY_ANSWER, type BeatIndex, type StoryId, type WhyKey } from './stories.ts';

/**
 * Story order: a child hears a short warm story, then puts its pictures in chronological order.
 * Ages 3 to 5 place 3 pictures with zero reading needed. Ages 6 to 8 place 3 or 4 pictures and
 * then answer a "why did it happen?" question about the story.
 */

interface Tier {
  readonly storyPool: number;
  readonly beats: 3 | 4;
  /** On the opening tier, the first picture starts in slot 1 as a gentle scaffold. */
  readonly firstFixed: boolean;
  readonly askWhy: boolean;
}

const TIERS: readonly Tier[] = [
  { storyPool: 4, beats: 3, firstFixed: true, askWhy: false },
  { storyPool: 6, beats: 3, firstFixed: false, askWhy: false },
  { storyPool: 8, beats: 3, firstFixed: false, askWhy: false },
  { storyPool: 8, beats: 3, firstFixed: false, askWhy: true },
  { storyPool: 8, beats: 4, firstFixed: false, askWhy: true },
  { storyPool: 8, beats: 4, firstFixed: false, askWhy: true },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface StoryOrderLevel {
  readonly storyId: StoryId;
  /** Chronological beats in this round: [0, 1, 2] or [0, 1, 2, 3]. */
  readonly beats: readonly BeatIndex[];
  /** Beats that start in the tray, shuffled out of order. */
  readonly tray: readonly BeatIndex[];
  /** When true, beat 0 starts placed in slot 1. */
  readonly firstFixed: boolean;
  readonly askWhy: boolean;
  /** Choice order for the "why did it happen?" step when `askWhy` is true, or empty. */
  readonly whyChoices: readonly WhyKey[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Story order has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

function isInOrder(beats: readonly BeatIndex[]): boolean {
  return beats.every((beat, index) => index === 0 || beat > (beats[index - 1] ?? -1));
}

/** Shuffles tray items so they are never already in chronological order. */
export function shuffledTray(random: Random, beats: readonly BeatIndex[]): BeatIndex[] {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const order = random.shuffle(beats);
    if (!isInOrder(order)) return order;
  }
  return [...beats.slice(1), ...beats.slice(0, 1)];
}

const ALL_WHY_KEYS: readonly WhyKey[] = [WHY_ANSWER, 'x', 'y'];

/** Pure: same seed and difficulty always yield the same story and order. */
export function generateLevel(seed: number, difficulty: number, _band: Band): StoryOrderLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const story = random.pick(STORIES.slice(0, tier.storyPool));
  const beats: readonly BeatIndex[] = tier.beats === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  const toPlace = tier.firstFixed ? beats.slice(1) : beats;
  const tray = shuffledTray(random, toPlace);
  const whyChoices = tier.askWhy ? random.shuffle(ALL_WHY_KEYS) : [];
  return {
    storyId: story.id,
    beats,
    tray,
    firstFixed: tier.firstFixed,
    askWhy: tier.askWhy,
    whyChoices,
  };
}
