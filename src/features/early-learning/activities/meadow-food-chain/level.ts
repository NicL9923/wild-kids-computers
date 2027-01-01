import type { Band } from '../../../../core/bands.ts';
import {
  SLIP_CHARACTERS,
  type FindTheSlipPuzzle,
  type SlipCharacterId,
} from '../../../../core/activityKit/deeper/findTheSlip.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { FOOD_CHAINS, PREDICT_ANSWER, type ChainId, type PredictKey } from './chains.ts';

/**
 * Meadow food chain: build a food chain with arrows pointing from food to eater, then remove one
 * link and predict what happens to the rest of the meadow.
 */

interface Tier {
  readonly minLinks: number;
  readonly maxLinks: number;
  /** On tier 1, the first link starts anchored so the child learns the arrow direction immediately. */
  readonly anchorFirst: boolean;
  /** On the past tier, a friendly character shares a food chain with one slip to spot and fix. */
  readonly slipMode?: boolean;
}

const TIERS: readonly Tier[] = [
  { minLinks: 3, maxLinks: 3, anchorFirst: true },
  { minLinks: 3, maxLinks: 3, anchorFirst: false },
  { minLinks: 3, maxLinks: 4, anchorFirst: false },
  { minLinks: 4, maxLinks: 4, anchorFirst: false },
  { minLinks: 4, maxLinks: 5, anchorFirst: false },
  { minLinks: 4, maxLinks: 5, anchorFirst: false },
  { minLinks: 4, maxLinks: 5, anchorFirst: false, slipMode: true },
];

export const MAX_DIFFICULTY = 6;
export const MAX_PAST_DIFFICULTY = TIERS.length;

type TrophicRole = 'source' | 'plant' | 'herbivore' | 'predator';

const ROLE_OF: Readonly<Partial<Record<EmojiId, TrophicRole>>> = {
  sun: 'source',
  clover: 'plant',
  leaf: 'plant',
  flower: 'plant',
  caterpillar: 'herbivore',
  rabbit: 'herbivore',
  mouse: 'herbivore',
  bee: 'herbivore',
  snail: 'herbivore',
  frog: 'predator',
  bird: 'predator',
  snake: 'predator',
  fox: 'predator',
  owl: 'predator',
  eagle: 'predator',
};

const STRICT_PLANTS: readonly EmojiId[] = ['clover', 'leaf', 'flower'];
const STRICT_CARNIVORES: readonly EmojiId[] = ['eagle', 'owl', 'snake', 'frog'];

interface FoodChainSlipStepMeta {
  readonly shown: EmojiId;
  readonly fixed: EmojiId;
}

interface FoodChainSlipFixMeta {
  readonly organism: EmojiId;
}

export interface FoodChainLevel {
  readonly chainId: ChainId;
  /** Links in energy-flow order: arrow points from links[i] -> links[i+1] (to the eater). */
  readonly links: readonly EmojiId[];
  /** Links in the tray, shuffled out of chain order. */
  readonly tray: readonly EmojiId[];
  readonly anchorFirst: boolean;
  /** Index of the link removed in step 2. */
  readonly removedIndex: number;
  /** Shuffled prediction choices for step 2. */
  readonly choices: readonly PredictKey[];
  /** Non-null on past tier 7: Find the slip in a character's worked food chain. */
  readonly slip: FindTheSlipPuzzle<FoodChainSlipStepMeta, FoodChainSlipFixMeta> | null;
}

function wrongOrganismsFor(correct: EmojiId, chain: readonly EmojiId[]): EmojiId[] {
  const role = ROLE_OF[correct];
  const pool: readonly EmojiId[] =
    role === 'plant'
      ? STRICT_CARNIVORES
      : role === 'herbivore'
        ? [...STRICT_PLANTS, 'eagle', 'owl']
        : [...STRICT_PLANTS, 'sun'];
  return pool.filter((candidate) => candidate !== correct && !chain.includes(candidate));
}

function buildFoodChainSlip(
  random: Random,
  links: readonly EmojiId[],
): FindTheSlipPuzzle<FoodChainSlipStepMeta, FoodChainSlipFixMeta> {
  const character: SlipCharacterId = random.pick(SLIP_CHARACTERS);
  const candidateIndices = links
    .map((_, i) => i)
    .filter((i) => i >= 1 && wrongOrganismsFor(links[i] ?? 'clover', links).length >= 3);
  const slipIndex = random.pick(candidateIndices);
  const correct = links[slipIndex] ?? 'caterpillar';
  const wrongPool = random.sample(wrongOrganismsFor(correct, links), 3);
  const slipOrganism = wrongPool[0] ?? 'eagle';
  const distractors = wrongPool.slice(1, 3);

  const steps = links.map((organism, index) => ({
    id: `link-${String(index)}`,
    meta: {
      shown: index === slipIndex ? slipOrganism : organism,
      fixed: organism,
    },
  }));
  const fixOrganisms = random.shuffle([correct, ...distractors]);
  return {
    character,
    steps,
    slipStepId: `link-${String(slipIndex)}`,
    fixes: fixOrganisms.map((organism) => ({ id: organism, meta: { organism } })),
    correctFixId: correct,
  };
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Meadow food chain has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

function shuffledLinks(random: Random, expected: readonly EmojiId[]): EmojiId[] {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const order = random.shuffle(expected);
    if (!order.every((id, index) => id === expected[index])) return order;
  }
  return [...expected.slice(1), ...expected.slice(0, 1)];
}

const PREDICT_KEYS: readonly PredictKey[] = [PREDICT_ANSWER, 'x', 'y'];

/** Pure: same seed and difficulty give the same food chain and prediction choices. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FoodChainLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const eligible = FOOD_CHAINS.filter(
    (chain) => chain.links.length >= tier.minLinks && chain.links.length <= tier.maxLinks,
  );
  const picked = random.pick(eligible);
  const open = tier.anchorFirst ? picked.links.slice(1) : picked.links;
  return {
    chainId: picked.id,
    links: picked.links,
    tray: shuffledLinks(random, open),
    anchorFirst: tier.anchorFirst,
    removedIndex: picked.removedIndex,
    choices: random.shuffle(PREDICT_KEYS),
    slip: tier.slipMode === true ? buildFoodChainSlip(random, picked.links) : null,
  };
}
