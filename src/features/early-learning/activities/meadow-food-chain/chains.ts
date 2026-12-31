import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export const CHAIN_IDS = [
  'clover-caterpillar-bird',
  'clover-rabbit-fox',
  'clover-mouse-owl',
  'flower-bee-frog',
  'clover-caterpillar-frog-snake',
  'clover-mouse-snake-eagle',
  'leaf-snail-frog-owl',
  'sun-clover-rabbit-fox',
  'sun-clover-caterpillar-bird-fox',
  'clover-caterpillar-frog-snake-owl',
] as const;

export type ChainId = (typeof CHAIN_IDS)[number];

export type PredictKey = 'a' | 'x' | 'y';
export const PREDICT_ANSWER: PredictKey = 'a';

export interface FoodChainDef {
  readonly id: ChainId;
  /** Organisms in exact energy-flow order: each arrow points from links[i] to its eater links[i+1]. */
  readonly links: readonly EmojiId[];
  /** Index of the link removed in step 2. */
  readonly removedIndex: number;
}

export const FOOD_CHAINS: readonly FoodChainDef[] = [
  { id: 'clover-caterpillar-bird', links: ['clover', 'caterpillar', 'bird'], removedIndex: 0 },
  { id: 'clover-rabbit-fox', links: ['clover', 'rabbit', 'fox'], removedIndex: 1 },
  { id: 'clover-mouse-owl', links: ['clover', 'mouse', 'owl'], removedIndex: 0 },
  { id: 'flower-bee-frog', links: ['flower', 'bee', 'frog'], removedIndex: 1 },
  { id: 'clover-caterpillar-frog-snake', links: ['clover', 'caterpillar', 'frog', 'snake'], removedIndex: 1 },
  { id: 'clover-mouse-snake-eagle', links: ['clover', 'mouse', 'snake', 'eagle'], removedIndex: 2 },
  { id: 'leaf-snail-frog-owl', links: ['leaf', 'snail', 'frog', 'owl'], removedIndex: 2 },
  { id: 'sun-clover-rabbit-fox', links: ['sun', 'clover', 'rabbit', 'fox'], removedIndex: 3 },
  { id: 'sun-clover-caterpillar-bird-fox', links: ['sun', 'clover', 'caterpillar', 'bird', 'fox'], removedIndex: 2 },
  {
    id: 'clover-caterpillar-frog-snake-owl',
    links: ['clover', 'caterpillar', 'frog', 'snake', 'owl'],
    removedIndex: 3,
  },
];

export function chainById(id: ChainId): FoodChainDef {
  const found = FOOD_CHAINS.find((chain) => chain.id === id);
  if (found === undefined) throw new Error(`Unknown food chain ${id}.`);
  return found;
}
