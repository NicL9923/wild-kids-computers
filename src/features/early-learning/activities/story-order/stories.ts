import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export const STORY_IDS = [
  'muddy-boots',
  'pancake-tower',
  'runaway-hat',
  'sleepy-snail',
  'duck-umbrella',
  'cat-sock',
  'penguin-sled',
  'frog-band',
] as const;

export type StoryId = (typeof STORY_IDS)[number];

export type BeatIndex = 0 | 1 | 2 | 3;

export interface StoryMeta {
  readonly id: StoryId;
  readonly hero: EmojiId;
}

export const STORIES: readonly StoryMeta[] = [
  { id: 'muddy-boots', hero: 'dog' },
  { id: 'pancake-tower', hero: 'bear' },
  { id: 'runaway-hat', hero: 'fox' },
  { id: 'sleepy-snail', hero: 'snail' },
  { id: 'duck-umbrella', hero: 'duck' },
  { id: 'cat-sock', hero: 'cat' },
  { id: 'penguin-sled', hero: 'penguin' },
  { id: 'frog-band', hero: 'frog' },
];

export type WhyKey = 'a' | 'x' | 'y';
export const WHY_ANSWER: WhyKey = 'a';
