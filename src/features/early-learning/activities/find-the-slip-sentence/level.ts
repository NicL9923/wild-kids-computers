import {
  SLIP_CHARACTERS,
  type FindTheSlipPuzzle,
  type SlipCharacterId,
} from '../../../../core/activityKit/deeper/findTheSlip.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import type { strings } from './strings.ts';

/**
 * Find the slip in a sentence: a friendly character wrote a short sentence with one clear slip
 * in capitalization, punctuation, agreement, homophone, or joining word. Every item has one
 * true fix and two strictly ungrammatical distractors.
 */

type SentenceStringKey = keyof typeof strings;

type WhyKey =
  | 'whyCapital'
  | 'whyQuestion'
  | 'whyPeriod'
  | 'whyAn'
  | 'whyPluralVerb'
  | 'whyWeWere'
  | 'whyTheir'
  | 'whyWent'
  | 'whyThrough'
  | 'whySea'
  | 'whyWrote'
  | 'whySo'
  | 'whyBecause'
  | 'whyEach'
  | 'whyBroke'
  | 'whyPluralNoun';

export interface SentenceSlipItem {
  readonly id: string;
  readonly tier: 1 | 2 | 3 | 4;
  readonly parts: readonly [SentenceStringKey, SentenceStringKey, SentenceStringKey, SentenceStringKey];
  readonly slipIndex: 0 | 1 | 2 | 3;
  readonly correctFix: SentenceStringKey;
  readonly wrongFixes: readonly [SentenceStringKey, SentenceStringKey];
  readonly why: WhyKey;
}

export const SENTENCE_SLIPS: readonly SentenceSlipItem[] = [
  // Tier 1 (L1-L2): starting capitals and end punctuation
  {
    id: 't1-fox',
    tier: 1,
    parts: ['tok-the-low', 'tok-red-fox', 'tok-ran-across', 'tok-the-grass'],
    slipIndex: 0,
    correctFix: 'tok-The',
    wrongFixes: ['tok-tHe', 'tok-The-q'],
    why: 'whyCapital',
  },
  {
    id: 't1-frog',
    tier: 1,
    parts: ['tok-we-low', 'tok-saw-frog', 'tok-frog-near', 'tok-the-pond'],
    slipIndex: 0,
    correctFix: 'tok-We',
    wrongFixes: ['tok-wE', 'tok-We-q'],
    why: 'whyCapital',
  },
  {
    id: 't1-bird',
    tier: 1,
    parts: ['tok-Where', 'tok-did-the', 'tok-blue-bird', 'tok-fly-dot'],
    slipIndex: 3,
    correctFix: 'tok-fly-q',
    wrongFixes: ['tok-fly-comma', 'tok-fly-bare'],
    why: 'whyQuestion',
  },
  {
    id: 't1-rain',
    tier: 1,
    parts: ['tok-When', 'tok-will-the', 'tok-spring-rain', 'tok-stop-dot'],
    slipIndex: 3,
    correctFix: 'tok-stop-q',
    wrongFixes: ['tok-stop-comma', 'tok-stop-bare'],
    why: 'whyQuestion',
  },
  {
    id: 't1-cat',
    tier: 1,
    parts: ['tok-The', 'tok-warm-cat', 'tok-napped-on', 'tok-rug-q'],
    slipIndex: 3,
    correctFix: 'tok-rug-dot',
    wrongFixes: ['tok-rug-comma', 'tok-rug-bare'],
    why: 'whyPeriod',
  },

  // Tier 2 (L3-L4): a/an and subject-verb agreement
  {
    id: 't2-apple',
    tier: 2,
    parts: ['tok-She', 'tok-picked', 'tok-a', 'tok-apple'],
    slipIndex: 2,
    correctFix: 'tok-an',
    wrongFixes: ['tok-are', 'tok-am'],
    why: 'whyAn',
  },
  {
    id: 't2-owl',
    tier: 2,
    parts: ['tok-We', 'tok-heard', 'tok-a', 'tok-owl-hoot'],
    slipIndex: 2,
    correctFix: 'tok-an',
    wrongFixes: ['tok-is', 'tok-am'],
    why: 'whyAn',
  },
  {
    id: 't2-dogs',
    tier: 2,
    parts: ['tok-Two', 'tok-brown-dogs', 'tok-runs', 'tok-down-hill'],
    slipIndex: 2,
    correctFix: 'tok-run',
    wrongFixes: ['tok-running', 'tok-is'],
    why: 'whyPluralVerb',
  },
  {
    id: 't2-park',
    tier: 2,
    parts: ['tok-We', 'tok-was', 'tok-at-the', 'tok-park-together'],
    slipIndex: 1,
    correctFix: 'tok-were',
    wrongFixes: ['tok-is', 'tok-am'],
    why: 'whyWeWere',
  },
  {
    id: 't2-ducks',
    tier: 2,
    parts: ['tok-Five', 'tok-ducks', 'tok-swims', 'tok-across-lake'],
    slipIndex: 2,
    correctFix: 'tok-swim',
    wrongFixes: ['tok-swimming', 'tok-is'],
    why: 'whyPluralVerb',
  },

  // Tier 3 (L5-L6): homophones and irregular past tense
  {
    id: 't3-bikes',
    tier: 3,
    parts: ['tok-They', 'tok-rode', 'tok-there', 'tok-bikes-home'],
    slipIndex: 2,
    correctFix: 'tok-their',
    wrongFixes: ['tok-theyre', 'tok-theirs'],
    why: 'whyTheir',
  },
  {
    id: 't3-pond',
    tier: 3,
    parts: ['tok-Yesterday', 'tok-we-low', 'tok-goed', 'tok-to-pond'],
    slipIndex: 2,
    correctFix: 'tok-went',
    wrongFixes: ['tok-going', 'tok-gone'],
    why: 'whyWent',
  },
  {
    id: 't3-wind',
    tier: 3,
    parts: ['tok-The-trail', 'tok-goes', 'tok-threw', 'tok-tall-pines'],
    slipIndex: 2,
    correctFix: 'tok-through',
    wrongFixes: ['tok-throw', 'tok-throws'],
    why: 'whyThrough',
  },
  {
    id: 't3-boat',
    tier: 3,
    parts: ['tok-The-boat', 'tok-sailed', 'tok-across-the', 'tok-deep-see'],
    slipIndex: 3,
    correctFix: 'tok-deep-sea',
    wrongFixes: ['tok-deep-sees', 'tok-deep-seen'],
    why: 'whySea',
  },
  {
    id: 't3-book',
    tier: 3,
    parts: ['tok-Last-night', 'tok-he', 'tok-writed', 'tok-short-note'],
    slipIndex: 2,
    correctFix: 'tok-wrote',
    wrongFixes: ['tok-writing', 'tok-written'],
    why: 'whyWrote',
  },

  // Tier 4 (L7-L8 past): joining words, agreement, and plurals
  {
    id: 't4-coat',
    tier: 4,
    parts: ['tok-The-trail', 'tok-was-muddy', 'tok-because', 'tok-wore-boots'],
    slipIndex: 2,
    correctFix: 'tok-so',
    wrongFixes: ['tok-from', 'tok-than'],
    why: 'whySo',
  },
  {
    id: 't4-seed',
    tier: 4,
    parts: ['tok-The-seed', 'tok-grew-tall', 'tok-so', 'tok-got-rain'],
    slipIndex: 2,
    correctFix: 'tok-because',
    wrongFixes: ['tok-into', 'tok-than'],
    why: 'whyBecause',
  },
  {
    id: 't4-swim',
    tier: 4,
    parts: ['tok-Each-bird', 'tok-in-nest', 'tok-open', 'tok-its-beak'],
    slipIndex: 2,
    correctFix: 'tok-opens',
    wrongFixes: ['tok-opening', 'tok-are'],
    why: 'whyEach',
  },
  {
    id: 't4-kite',
    tier: 4,
    parts: ['tok-The-kite', 'tok-flew-high', 'tok-until-the', 'tok-breaked'],
    slipIndex: 3,
    correctFix: 'tok-broke',
    wrongFixes: ['tok-breaking', 'tok-broken'],
    why: 'whyBroke',
  },
  {
    id: 't4-team',
    tier: 4,
    parts: ['tok-Those-two', 'tok-shiny-pebble', 'tok-were-near', 'tok-the-river'],
    slipIndex: 1,
    correctFix: 'tok-shiny-pebbles',
    wrongFixes: ['tok-shiny-pebbling', 'tok-shiny-pebbled'],
    why: 'whyPluralNoun',
  },
];

export const MAX_DIFFICULTY = 6;
export const MAX_PAST_DIFFICULTY = 8;

interface SentenceStepMeta {
  readonly shownKey: SentenceStringKey;
  readonly fixedKey: SentenceStringKey;
}

interface SentenceFixMeta {
  readonly key: SentenceStringKey;
}

export interface FindTheSlipSentenceLevel {
  readonly itemId: string;
  readonly why: WhyKey;
  readonly puzzle: FindTheSlipPuzzle<SentenceStepMeta, SentenceFixMeta>;
}

function tiersForDifficulty(difficulty: number): readonly (1 | 2 | 3 | 4)[] {
  if (difficulty <= 2) return [1];
  if (difficulty <= 4) return [2];
  if (difficulty <= 6) return [3];
  return [4];
}

/** Pure: picks a sentence with one clear slip and shuffles its three fix choices. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FindTheSlipSentenceLevel {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > MAX_PAST_DIFFICULTY) {
    throw new RangeError(
      `Find the slip in a sentence has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  const random = createRandom(seed);
  const allowed = tiersForDifficulty(difficulty);
  const pool = SENTENCE_SLIPS.filter((item) => allowed.includes(item.tier));
  const item = random.pick(pool);
  const character: SlipCharacterId = random.pick(SLIP_CHARACTERS);

  const steps = item.parts.map((partKey, index) => ({
    id: `part-${String(index)}`,
    meta: {
      shownKey: partKey,
      fixedKey: index === item.slipIndex ? item.correctFix : partKey,
    },
  }));

  const fixKeys = random.shuffle([item.correctFix, item.wrongFixes[0], item.wrongFixes[1]]);
  const fixes = fixKeys.map((key) => ({
    id: key,
    meta: { key },
  }));

  return {
    itemId: item.id,
    why: item.why,
    puzzle: {
      character,
      steps,
      slipStepId: `part-${String(item.slipIndex)}`,
      fixes,
      correctFixId: item.correctFix,
    },
  };
}
