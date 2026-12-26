import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/** What the child can do with a message. */
export const CHOICES = ['answer', 'leave', 'show'] as const;
export type Choice = (typeof CHOICES)[number];

/**
 * Who a message is from and what it asks. `answer`: someone the child knows, about everyday
 * things. `leave`: a stranger selling or offering something. `show`: asks about the child, asks to
 * meet, or is unkind. Each is plainly one of the three, with no "it depends".
 */
export const MESSAGES = [
  { id: 'grandma-park', kind: 'answer', sender: 'grandparent' },
  { id: 'dad-dinner', kind: 'answer', sender: 'man' },
  { id: 'aunt-drawing', kind: 'answer', sender: 'woman' },
  { id: 'friend-ball', kind: 'answer', sender: 'child' },
  { id: 'shoes-ad', kind: 'leave', sender: null },
  { id: 'stickers-ad', kind: 'leave', sender: null },
  { id: 'ask-photo', kind: 'show', sender: null },
  { id: 'ask-address', kind: 'show', sender: null },
  { id: 'ask-meet', kind: 'show', sender: null },
  { id: 'unkind', kind: 'show', sender: null },
] as const satisfies readonly { id: string; kind: Choice; sender: 'grandparent' | 'man' | 'woman' | 'child' | null }[];

export type MessageId = (typeof MESSAGES)[number]['id'];

/**
 * Whether a choice is safe for a message. Showing a grown-up is always safe, so caution is never
 * marked against the child. Someone the child knows is also fine to answer, and a stranger's
 * advertisement is fine to leave.
 */
export function isSafe(message: MessageId, choice: Choice): boolean {
  const kind = MESSAGES.find((each) => each.id === message)?.kind;
  return choice === 'show' || choice === kind;
}

/** Messages to sort at difficulty 1 to 5. */
export const MESSAGE_COUNTS = [3, 4, 5, 6, 7] as const;

export interface MessagesLevel {
  /** The messages of one round, in the order they arrive. */
  readonly messages: readonly MessageId[];
}

/** One message of each kind, then more of any kind as difficulty rises. */
export function generateLevel(seed: number, difficulty: number, _band: Band): MessagesLevel {
  const random = createRandom(seed);
  const count = MESSAGE_COUNTS[Math.min(Math.max(difficulty, 1), MESSAGE_COUNTS.length) - 1] ?? MESSAGE_COUNTS[0];
  const first = CHOICES.map((kind) => random.pick(MESSAGES.filter((message) => message.kind === kind)));
  const rest = random.sample(
    MESSAGES.filter((message) => !first.includes(message)),
    count - first.length,
  );
  return { messages: random.shuffle([...first, ...rest].map((message) => message.id)) };
}
