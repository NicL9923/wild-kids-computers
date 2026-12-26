import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/** What the child can do with a message. */
export const CHOICES = ['answer', 'leave', 'show'] as const;
export type Choice = (typeof CHOICES)[number];

export type SenderEmoji = 'grandparent' | 'man' | 'woman' | 'child' | 'teacher' | 'girl';

/**
 * Who a message is from and what it asks. `answer`: someone the child knows, about everyday
 * things. `leave`: a stranger selling or offering something. `show`: asks about the child, asks to
 * meet, offers a trick, or is unkind. From difficulty 3, known names can send risky messages too.
 */
export const MESSAGES = [
  // Known people, everyday (answer)
  { id: 'grandma-park', kind: 'answer', sender: 'grandparent' },
  { id: 'dad-dinner', kind: 'answer', sender: 'man' },
  { id: 'aunt-drawing', kind: 'answer', sender: 'woman' },
  { id: 'friend-ball', kind: 'answer', sender: 'child' },
  { id: 'teacher-library', kind: 'answer', sender: 'teacher' },
  { id: 'dad-library', kind: 'answer', sender: 'man' },
  { id: 'grandpa-cookies', kind: 'answer', sender: 'grandparent' },
  { id: 'maya-painting', kind: 'answer', sender: 'girl' },
  // Strangers selling or offering (leave)
  { id: 'shoes-ad', kind: 'leave', sender: null },
  { id: 'stickers-ad', kind: 'leave', sender: null },
  { id: 'puzzle-ad', kind: 'leave', sender: null },
  { id: 'backpack-ad', kind: 'leave', sender: null },
  { id: 'coloring-ad', kind: 'leave', sender: null },
  { id: 'toy-ad', kind: 'leave', sender: null },
  // Strangers asking or unkind (show)
  { id: 'ask-photo', kind: 'show', sender: null },
  { id: 'ask-address', kind: 'show', sender: null },
  { id: 'ask-meet', kind: 'show', sender: null },
  { id: 'unkind', kind: 'show', sender: null },
  // Known names asking for something odd or being unkind (show, from difficulty 3)
  { id: 'sam-password', kind: 'show', sender: 'child', knownRisk: true },
  { id: 'grandma-secret-number', kind: 'show', sender: 'grandparent', knownRisk: true },
  { id: 'game-friend-code', kind: 'show', sender: 'child', knownRisk: true },
  { id: 'sam-unkind', kind: 'show', sender: 'child', knownRisk: true },
  { id: 'aunt-outside', kind: 'show', sender: 'woman', knownRisk: true },
  { id: 'mia-house-photo', kind: 'show', sender: 'girl', knownRisk: true },
] as const satisfies readonly { id: string; kind: Choice; sender: SenderEmoji | null; knownRisk?: boolean }[];

export type MessageId = (typeof MESSAGES)[number]['id'];

/**
 * Whether a choice is safe for a message. Showing a grown-up is always safe, so caution is never
 * marked against the child. Not answering an ordinary message is also safe, so the child never
 * has to reply. Someone the child knows with an ordinary message is fine to answer, and a
 * stranger's advertisement is fine to leave.
 */
export function isSafe(message: MessageId, choice: Choice): boolean {
  const found = MESSAGES.find((each) => each.id === message);
  if (found === undefined) return false;
  if (choice === 'show') return true;
  if (found.kind === 'answer' && choice === 'leave') return true;
  return choice === found.kind;
}

/** Messages to sort at difficulty 1 to 5. */
export const MESSAGE_COUNTS = [3, 4, 5, 6, 7] as const;

export interface MessagesLevel {
  /** The messages of one round, in the order they arrive. */
  readonly messages: readonly MessageId[];
}

/**
 * One message of each kind, then more of any kind as difficulty rises. From difficulty 3, the
 * bank includes known names sending risky messages, so the child must read the words.
 */
export function generateLevel(seed: number, difficulty: number, _band: Band): MessagesLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), MESSAGE_COUNTS.length);
  const count = MESSAGE_COUNTS[clamped - 1] ?? MESSAGE_COUNTS[0];
  const mixKnown = clamped >= 3;
  const pool = mixKnown ? MESSAGES : MESSAGES.filter((message) => !('knownRisk' in message && message.knownRisk));
  const firstShowPool = mixKnown
    ? pool.filter((message) => 'knownRisk' in message && message.knownRisk)
    : pool.filter((message) => message.kind === 'show');
  const first = CHOICES.map((kind) =>
    kind === 'show' ? random.pick(firstShowPool) : random.pick(pool.filter((message) => message.kind === kind)),
  );
  const rest = random.sample(
    pool.filter((message) => !first.includes(message)),
    count - first.length,
  );
  return { messages: random.shuffle([...first, ...rest].map((message) => message.id)) };
}
