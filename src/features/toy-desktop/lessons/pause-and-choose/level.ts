import { createRandom } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export const DESIGN_PULLS = ['autoplay', 'endless', 'alert', 'giant-next'] as const;
export type DesignPullId = (typeof DESIGN_PULLS)[number];

export interface ToyClip {
  readonly id: 'otters' | 'clouds' | 'frogs' | 'bread' | 'kites' | 'snails';
  readonly emoji: EmojiId;
}

export const TOY_CLIPS: readonly ToyClip[] = [
  { id: 'otters', emoji: 'otter' },
  { id: 'clouds', emoji: 'cloud' },
  { id: 'frogs', emoji: 'frog' },
  { id: 'bread', emoji: 'bread' },
  { id: 'kites', emoji: 'kite' },
  { id: 'snails', emoji: 'snail' },
];

export type ReflectChoiceId = 'right' | 'colors' | 'sound';

export interface PauseAndChooseLevel {
  readonly difficulty: number;
  readonly clip: ToyClip;
  /** The design pulls active in this round's toy video app (1 at lower levels, 2 at higher levels). */
  readonly activePulls: readonly DesignPullId[];
  /** Whether to include the brief blame-free reflection check after switching pulls off. */
  readonly askReflect: boolean;
  readonly reflectChoices: readonly ReflectChoiceId[];
}

export function generateLevel(seed: number, difficulty: number, band: Band): PauseAndChooseLevel {
  const random = createRandom(seed);
  const older = isBandAtLeast(band, 'band-9-12');
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 6);
  const clip = random.pick(TOY_CLIPS);

  let activePulls: DesignPullId[];
  if (!older && clamped <= 1) {
    // Start gently with Autoplay so every child sees the clearest pull first.
    activePulls = ['autoplay'];
  } else if (clamped <= 3) {
    activePulls = [random.pick(DESIGN_PULLS)];
  } else {
    // Levels 4..6 (9-12 and past): two design pulls active at once.
    activePulls = random.sample(DESIGN_PULLS, 2);
  }

  const askReflect = older ? clamped >= 3 : clamped >= 3;
  const reflectChoices = random.shuffle<ReflectChoiceId>(['right', 'colors', 'sound']);

  return {
    difficulty: clamped,
    clip,
    activePulls,
    askReflect,
    reflectChoices,
  };
}
