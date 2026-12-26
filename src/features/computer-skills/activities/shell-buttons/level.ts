import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export type ButtonStep = 'replay' | 'sound-off' | 'sound-on' | 'next' | 'exit';

export const BUTTON_STEPS: readonly ButtonStep[] = ['replay', 'sound-off', 'sound-on', 'next', 'exit'];

export interface ShellButtonsLevel {
  readonly friend: EmojiId;
  readonly secondFriend: EmojiId;
  readonly wrongBeforeHint: number;
}

export const STEP_PAUSE_MS = 650;
export const EXIT_PAUSE_MS = 1000;

const FRIENDS: readonly EmojiId[] = ['duck', 'frog', 'cat', 'bear', 'rabbit', 'turtle'];

export function generateLevel(seed: number, difficulty: number, _band: Band): ShellButtonsLevel {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 2) {
    throw new RangeError(`What do these buttons do? has difficulty 1 to 2, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);
  const [friend = 'duck', secondFriend = 'frog'] = random.sample(FRIENDS, 2);
  return {
    friend,
    secondFriend,
    wrongBeforeHint: difficulty === 1 ? 1 : 2,
  };
}
