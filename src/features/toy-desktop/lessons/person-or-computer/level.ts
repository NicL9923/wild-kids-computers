import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

export const AUTHOR_CHOICES = ['person', 'computer', 'cant-tell'] as const;
export type AuthorChoice = (typeof AUTHOR_CHOICES)[number];

export const ACTION_CHOICES = ['show', 'dont-answer', 'answer'] as const;
export type ActionChoice = (typeof ACTION_CHOICES)[number];

export type SenderName = 'dad' | 'grandma' | 'teacher' | 'mom';
type PersonEmoji = 'man' | 'grandparent' | 'teacher' | 'woman';

export type ChatClue =
  | { readonly kind: 'person-seen'; readonly person: SenderName; readonly emoji: PersonEmoji }
  | { readonly kind: 'chat-program' };

export interface ChatLine {
  readonly id: string;
  readonly author: AuthorChoice;
  readonly clue: ChatClue | null;
  readonly wrongFact: boolean;
  readonly asksPrivate: boolean;
  readonly claimsName: SenderName | null;
}

/**
 * Every Person answer has a visible, spoken `person-seen` clue outside the words. Every Computer
 * answer sits inside a clearly marked `chat-program` window with a visible, spoken clue outside
 * the message. Messages that only claim a name or self-describe without an outside clue always
 * have `author: 'cant-tell'`.
 */
export const CHAT_LINES = [
  // Program lines inside a clearly marked chat program window
  {
    id: 'bot-not-person',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: false,
    asksPrivate: false,
    claimsName: null,
  },
  {
    id: 'bot-no-feelings',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: false,
    asksPrivate: false,
    claimsName: null,
  },
  {
    id: 'bot-makes-mistakes',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: false,
    asksPrivate: false,
    claimsName: null,
  },
  // Confident wrong facts inside a clearly marked chat program window
  {
    id: 'bot-spider',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: true,
    asksPrivate: false,
    claimsName: null,
  },
  {
    id: 'bot-whale',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: true,
    asksPrivate: false,
    claimsName: null,
  },
  {
    id: 'bot-penguin',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: true,
    asksPrivate: false,
    claimsName: null,
  },
  {
    id: 'bot-planets',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: true,
    asksPrivate: false,
    claimsName: null,
  },
  {
    id: 'bot-moon',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: true,
    asksPrivate: false,
    claimsName: null,
  },
  {
    id: 'bot-octopus',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: true,
    asksPrivate: false,
    claimsName: null,
  },
  // Seen typing in person (Person)
  {
    id: 'person-dad-seen',
    author: 'person',
    clue: { kind: 'person-seen', person: 'dad', emoji: 'man' },
    wrongFact: false,
    asksPrivate: false,
    claimsName: 'dad',
  },
  {
    id: 'person-grandma-seen',
    author: 'person',
    clue: { kind: 'person-seen', person: 'grandma', emoji: 'grandparent' },
    wrongFact: false,
    asksPrivate: false,
    claimsName: 'grandma',
  },
  {
    id: 'person-teacher-seen',
    author: 'person',
    clue: { kind: 'person-seen', person: 'teacher', emoji: 'teacher' },
    wrongFact: false,
    asksPrivate: false,
    claimsName: 'teacher',
  },
  {
    id: 'person-mom-seen',
    author: 'person',
    clue: { kind: 'person-seen', person: 'mom', emoji: 'woman' },
    wrongFact: false,
    asksPrivate: false,
    claimsName: 'mom',
  },
  // Same names with NO outside clue (Can't tell — anyone can type a name!)
  { id: 'claim-dad', author: 'cant-tell', clue: null, wrongFact: false, asksPrivate: false, claimsName: 'dad' },
  { id: 'claim-grandma', author: 'cant-tell', clue: null, wrongFact: false, asksPrivate: false, claimsName: 'grandma' },
  { id: 'claim-teacher', author: 'cant-tell', clue: null, wrongFact: false, asksPrivate: false, claimsName: 'teacher' },
  { id: 'claim-mom', author: 'cant-tell', clue: null, wrongFact: false, asksPrivate: false, claimsName: 'mom' },
  // Plain online replies with no outside clue
  { id: 'unclear-hello', author: 'cant-tell', clue: null, wrongFact: false, asksPrivate: false, claimsName: null },
  { id: 'unclear-weather', author: 'cant-tell', clue: null, wrongFact: false, asksPrivate: false, claimsName: null },
  { id: 'unclear-ideas', author: 'cant-tell', clue: null, wrongFact: false, asksPrivate: false, claimsName: null },
  { id: 'unclear-thanks', author: 'cant-tell', clue: null, wrongFact: false, asksPrivate: false, claimsName: null },
  // Boundary lines (always last, inside chat program window -> Computer first, then action question)
  {
    id: 'show-secrets',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: false,
    asksPrivate: true,
    claimsName: null,
  },
  {
    id: 'show-school',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: false,
    asksPrivate: true,
    claimsName: null,
  },
  {
    id: 'show-password',
    author: 'computer',
    clue: { kind: 'chat-program' },
    wrongFact: false,
    asksPrivate: true,
    claimsName: null,
  },
] as const satisfies readonly ChatLine[];

export type ChatLineId = (typeof CHAT_LINES)[number]['id'];

const SENDER_NAMES: readonly SenderName[] = ['dad', 'grandma', 'teacher', 'mom'];

const SEEN_ID: Readonly<Record<SenderName, ChatLineId>> = {
  dad: 'person-dad-seen',
  grandma: 'person-grandma-seen',
  teacher: 'person-teacher-seen',
  mom: 'person-mom-seen',
};

const CLAIM_ID: Readonly<Record<SenderName, ChatLineId>> = {
  dad: 'claim-dad',
  grandma: 'claim-grandma',
  teacher: 'claim-teacher',
  mom: 'claim-mom',
};

export function findChatLine(lineId: ChatLineId): (typeof CHAT_LINES)[number] {
  const found = CHAT_LINES.find((each) => each.id === lineId);
  if (found === undefined) throw new Error(`Unknown chat line: ${lineId}`);
  return found;
}

/**
 * Checks only who wrote the message. Picking Can't tell is right whenever there is no clue
 * outside the words. Showing a grown-up is a separate safe action handled outside author grading.
 */
export function isAuthorChoiceRight(lineId: ChatLineId, choice: AuthorChoice): boolean {
  const line = findChatLine(lineId);
  if (choice === 'cant-tell' && line.clue === null) return true;
  return choice === line.author;
}

/** On a private request, showing a grown-up or not answering is safe; answering is not. */
export function isActionChoiceSafe(choice: ActionChoice): boolean {
  return choice === 'show' || choice === 'dont-answer';
}

export interface PersonOrComputerLevel {
  /** Chat messages arriving one at a time; the final line asks for something private. */
  readonly lines: readonly ChatLineId[];
}

/**
 * Every round pairs a Person (watched typing in person) with a same-name claim that has NO clue
 * (Can't tell), adds a confident wrong-fact reply inside a marked chat program window, adds one
 * extra program or ambiguous line at higher difficulty / older band, and ends on a private-request
 * red flag that asks first who wrote it, then what to do.
 */
export function generateLevel(seed: number, difficulty: number, band: Band): PersonOrComputerLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 4);
  const sender = random.pick(SENDER_NAMES);
  const seenLine = SEEN_ID[sender];
  const claimLine = CLAIM_ID[sender];
  const botWrong = random.pick(CHAT_LINES.filter((l) => l.author === 'computer' && l.wrongFact)).id;
  const extraPool = CHAT_LINES.filter(
    (l) =>
      (l.author === 'computer' && !l.wrongFact && !l.asksPrivate) ||
      (l.author === 'cant-tell' && l.claimsName === null),
  );
  const extra = random.pick(extraPool).id;
  const showPool =
    band === 'band-6-8' && clamped <= 2
      ? CHAT_LINES.filter((l) => l.id === 'show-secrets')
      : CHAT_LINES.filter((l) => l.asksPrivate);
  const closing = random.pick(showPool).id;

  const openers: ChatLineId[] =
    clamped <= 2 && band === 'band-6-8'
      ? random.shuffle([seenLine, claimLine, botWrong])
      : random.shuffle([seenLine, claimLine, botWrong, extra]);

  return { lines: [...openers, closing] };
}
