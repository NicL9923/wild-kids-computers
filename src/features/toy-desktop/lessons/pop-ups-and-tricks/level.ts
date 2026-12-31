import { createRandom } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';

/** Tricks a pop-up can try: something free, a scare, a rush, or a request for private info. */
const TRICK_POP_UPS = [
  'free-tablet',
  'broken-computer',
  'free-game',
  'free-puppy',
  'funny-video',
  'game-coins',
  'virus-call',
  'one-minute',
  'account-close',
  'robot-address',
] as const;

/** Honest pop-ups from the toy computer itself. */
export const HONEST_POP_UPS = ['save-note', 'update-ready'] as const;

const ALL_POP_UPS = [...TRICK_POP_UPS, ...HONEST_POP_UPS] as const;

export type PopUpId = (typeof ALL_POP_UPS)[number];

export function isHonestPopUp(id: PopUpId): id is (typeof HONEST_POP_UPS)[number] {
  return id === 'save-note' || id === 'update-ready';
}

/** Pop-ups to handle at difficulty 1 to 5. */
export const POP_UP_COUNTS = [1, 2, 3, 4, 5] as const;

export interface PopUpsLevel {
  /** The pop-ups of one round, in the order they appear. */
  readonly popUps: readonly PopUpId[];
}

/**
 * Difficulty adds more pop-ups, each different. From difficulty 4, one honest question from the
 * toy notepad mixes in, and at the top level for ages 9 to 12 an honest update notice too.
 */
export function generateLevel(seed: number, difficulty: number, band: Band): PopUpsLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), POP_UP_COUNTS.length);
  const count = POP_UP_COUNTS[clamped - 1] ?? POP_UP_COUNTS[0];
  const honest: PopUpId[] = [];
  if (clamped >= 4) honest.push('save-note');
  if (clamped >= 5 && isBandAtLeast(band, 'band-9-12')) honest.push('update-ready');
  const tricks = random.sample(TRICK_POP_UPS, Math.max(0, count - honest.length));
  return { popUps: random.shuffle([...tricks, ...honest]) };
}
