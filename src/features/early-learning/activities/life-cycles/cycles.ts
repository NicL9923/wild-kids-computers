import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export type StageVisual =
  | { readonly kind: 'emoji'; readonly id: EmojiId }
  | { readonly kind: 'art'; readonly ref: string };

export const CYCLE_IDS = ['butterfly', 'frog', 'sunflower', 'chicken', 'ladybug', 'apple-tree'] as const;
export type CycleId = (typeof CYCLE_IDS)[number];

export interface StageDef {
  readonly id: string;
  readonly visual: StageVisual;
}

export interface CycleDef {
  readonly id: CycleId;
  /** Three key stages for ages 3 to 5. */
  readonly youngStages: readonly [StageDef, StageDef, StageDef];
  /** Full 4- or 5-stage cycle for ages 6 to 12. */
  readonly fullStages: readonly StageDef[];
}

export const CYCLES: readonly CycleDef[] = [
  {
    id: 'butterfly',
    youngStages: [
      { id: 'caterpillar', visual: { kind: 'emoji', id: 'caterpillar' } },
      { id: 'chrysalis', visual: { kind: 'art', ref: 'life-cycles/chrysalis' } },
      { id: 'butterfly', visual: { kind: 'emoji', id: 'butterfly' } },
    ],
    fullStages: [
      { id: 'butterfly-eggs', visual: { kind: 'art', ref: 'life-cycles/butterfly-eggs' } },
      { id: 'caterpillar', visual: { kind: 'emoji', id: 'caterpillar' } },
      { id: 'chrysalis', visual: { kind: 'art', ref: 'life-cycles/chrysalis' } },
      { id: 'butterfly', visual: { kind: 'emoji', id: 'butterfly' } },
    ],
  },
  {
    id: 'frog',
    youngStages: [
      { id: 'frog-eggs', visual: { kind: 'art', ref: 'life-cycles/frog-eggs' } },
      { id: 'tadpole', visual: { kind: 'art', ref: 'life-cycles/tadpole' } },
      { id: 'frog', visual: { kind: 'emoji', id: 'frog' } },
    ],
    fullStages: [
      { id: 'frog-eggs', visual: { kind: 'art', ref: 'life-cycles/frog-eggs' } },
      { id: 'tadpole', visual: { kind: 'art', ref: 'life-cycles/tadpole' } },
      { id: 'froglet', visual: { kind: 'art', ref: 'life-cycles/froglet' } },
      { id: 'frog', visual: { kind: 'emoji', id: 'frog' } },
    ],
  },
  {
    id: 'sunflower',
    youngStages: [
      { id: 'seeds', visual: { kind: 'art', ref: 'life-cycles/seeds' } },
      { id: 'sprout', visual: { kind: 'emoji', id: 'seedling' } },
      { id: 'sunflower', visual: { kind: 'emoji', id: 'sunflower' } },
    ],
    fullStages: [
      { id: 'seeds', visual: { kind: 'art', ref: 'life-cycles/seeds' } },
      { id: 'sprout', visual: { kind: 'emoji', id: 'seedling' } },
      { id: 'leafy-stem', visual: { kind: 'art', ref: 'life-cycles/leafy-stem' } },
      { id: 'sunflower', visual: { kind: 'emoji', id: 'sunflower' } },
      { id: 'seed-pod', visual: { kind: 'art', ref: 'life-cycles/seed-pod' } },
    ],
  },
  {
    id: 'chicken',
    youngStages: [
      { id: 'egg', visual: { kind: 'emoji', id: 'egg' } },
      { id: 'chick', visual: { kind: 'emoji', id: 'chick' } },
      { id: 'chicken', visual: { kind: 'emoji', id: 'chicken' } },
    ],
    fullStages: [
      { id: 'egg', visual: { kind: 'emoji', id: 'egg' } },
      { id: 'hatching-chick', visual: { kind: 'emoji', id: 'hatching-chick' } },
      { id: 'chick', visual: { kind: 'emoji', id: 'chick' } },
      { id: 'chicken', visual: { kind: 'emoji', id: 'chicken' } },
    ],
  },
  {
    id: 'ladybug',
    youngStages: [
      { id: 'ladybug-eggs', visual: { kind: 'art', ref: 'life-cycles/ladybug-eggs' } },
      { id: 'ladybug-larva', visual: { kind: 'art', ref: 'life-cycles/ladybug-larva' } },
      { id: 'ladybug', visual: { kind: 'emoji', id: 'ladybug' } },
    ],
    fullStages: [
      { id: 'ladybug-eggs', visual: { kind: 'art', ref: 'life-cycles/ladybug-eggs' } },
      { id: 'ladybug-larva', visual: { kind: 'art', ref: 'life-cycles/ladybug-larva' } },
      { id: 'ladybug-pupa', visual: { kind: 'art', ref: 'life-cycles/ladybug-pupa' } },
      { id: 'ladybug', visual: { kind: 'emoji', id: 'ladybug' } },
    ],
  },
  {
    id: 'apple-tree',
    youngStages: [
      { id: 'seeds', visual: { kind: 'art', ref: 'life-cycles/seeds' } },
      { id: 'sprout', visual: { kind: 'emoji', id: 'seedling' } },
      { id: 'tree', visual: { kind: 'emoji', id: 'tree' } },
    ],
    fullStages: [
      { id: 'seeds', visual: { kind: 'art', ref: 'life-cycles/seeds' } },
      { id: 'sprout', visual: { kind: 'emoji', id: 'seedling' } },
      { id: 'tree', visual: { kind: 'emoji', id: 'tree' } },
      { id: 'blossoms', visual: { kind: 'emoji', id: 'cherry-blossom' } },
      { id: 'apple', visual: { kind: 'emoji', id: 'apple' } },
    ],
  },
];

export function cycleById(id: CycleId): CycleDef {
  const found = CYCLES.find((cycle) => cycle.id === id);
  if (found === undefined) throw new Error(`Unknown life cycle ${id}.`);
  return found;
}

export type CompareKey = 'a' | 'x' | 'y';
export const COMPARE_ANSWER: CompareKey = 'a';

export const COMPARE_IDS = [
  'butterfly-frog-chrysalis',
  'butterfly-frog-alike',
  'frog-chicken-water',
  'butterfly-ladybug-pupa',
  'sunflower-apple-seeds',
  'butterfly-sunflower-restart',
  'chicken-ladybug-young',
  'frog-ladybug-tail',
  'butterfly-chicken-chrysalis',
  'sunflower-frog-first-growth',
  'apple-chicken-flowers',
  'frog-sunflower-loop',
] as const;

export type CompareId = (typeof COMPARE_IDS)[number];

export interface CompareDef {
  readonly id: CompareId;
  readonly left: CycleId;
  readonly right: CycleId;
  /** Minimum tier among 7, 8, 9 where this question can appear. */
  readonly minTier: 7 | 8 | 9;
}

export const COMPARISONS: readonly CompareDef[] = [
  { id: 'butterfly-frog-chrysalis', left: 'butterfly', right: 'frog', minTier: 7 },
  { id: 'frog-chicken-water', left: 'frog', right: 'chicken', minTier: 7 },
  { id: 'sunflower-apple-seeds', left: 'sunflower', right: 'apple-tree', minTier: 7 },
  { id: 'frog-ladybug-tail', left: 'frog', right: 'ladybug', minTier: 7 },
  { id: 'butterfly-frog-alike', left: 'butterfly', right: 'frog', minTier: 7 },
  { id: 'sunflower-frog-first-growth', left: 'sunflower', right: 'frog', minTier: 7 },
  { id: 'butterfly-ladybug-pupa', left: 'butterfly', right: 'ladybug', minTier: 8 },
  { id: 'butterfly-sunflower-restart', left: 'butterfly', right: 'sunflower', minTier: 8 },
  { id: 'chicken-ladybug-young', left: 'chicken', right: 'ladybug', minTier: 8 },
  { id: 'butterfly-chicken-chrysalis', left: 'butterfly', right: 'chicken', minTier: 9 },
  { id: 'apple-chicken-flowers', left: 'apple-tree', right: 'chicken', minTier: 9 },
  { id: 'frog-sunflower-loop', left: 'frog', right: 'sunflower', minTier: 9 },
];

export function compareById(id: CompareId): CompareDef {
  const found = COMPARISONS.find((entry) => entry.id === id);
  if (found === undefined) throw new Error(`Unknown comparison ${id}.`);
  return found;
}
