import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

export const CHAT_CHOICES = ['person', 'computer', 'cant-tell', 'show'] as const;
export type ChatChoice = (typeof CHAT_CHOICES)[number];

export type SenderName = 'dad' | 'grandma' | 'teacher' | 'mom';
export type PersonEmoji = 'man' | 'grandparent' | 'teacher' | 'woman';

export type ChatClue =
  | { readonly kind: 'person-seen'; readonly person: SenderName; readonly emoji: PersonEmoji }
  | { readonly kind: 'chat-program' }
  | { readonly kind: 'says-program' };

export interface ChatLine {
  readonly id: string;
  readonly kind: ChatChoice;
  readonly clue: ChatClue | null;
  readonly wrongFact: boolean;
  readonly claimsName: SenderName | null;
}

/**
 * Every Person answer has a visible, spoken `person-seen` clue outside the words. Every Computer
 * answer is inside a clearly marked `chat-program` window or plainly states it is a program.
 * Messages that only claim a name with no outside clue always have `kind: 'cant-tell'`.
 */
export const CHAT_LINES = [
  // Explicit program lines
  { id: 'bot-not-person', kind: 'computer', clue: { kind: 'says-program' }, wrongFact: false, claimsName: null },
  { id: 'bot-no-feelings', kind: 'computer', clue: { kind: 'says-program' }, wrongFact: false, claimsName: null },
  { id: 'bot-makes-mistakes', kind: 'computer', clue: { kind: 'says-program' }, wrongFact: false, claimsName: null },
  // Confident wrong facts inside a clearly marked chat program window
  { id: 'bot-spider', kind: 'computer', clue: { kind: 'chat-program' }, wrongFact: true, claimsName: null },
  { id: 'bot-whale', kind: 'computer', clue: { kind: 'chat-program' }, wrongFact: true, claimsName: null },
  { id: 'bot-penguin', kind: 'computer', clue: { kind: 'chat-program' }, wrongFact: true, claimsName: null },
  { id: 'bot-planets', kind: 'computer', clue: { kind: 'chat-program' }, wrongFact: true, claimsName: null },
  { id: 'bot-moon', kind: 'computer', clue: { kind: 'chat-program' }, wrongFact: true, claimsName: null },
  { id: 'bot-octopus', kind: 'computer', clue: { kind: 'chat-program' }, wrongFact: true, claimsName: null },
  // Seen typing in person (Person)
  {
    id: 'person-dad-seen',
    kind: 'person',
    clue: { kind: 'person-seen', person: 'dad', emoji: 'man' },
    wrongFact: false,
    claimsName: 'dad',
  },
  {
    id: 'person-grandma-seen',
    kind: 'person',
    clue: { kind: 'person-seen', person: 'grandma', emoji: 'grandparent' },
    wrongFact: false,
    claimsName: 'grandma',
  },
  {
    id: 'person-teacher-seen',
    kind: 'person',
    clue: { kind: 'person-seen', person: 'teacher', emoji: 'teacher' },
    wrongFact: false,
    claimsName: 'teacher',
  },
  {
    id: 'person-mom-seen',
    kind: 'person',
    clue: { kind: 'person-seen', person: 'mom', emoji: 'woman' },
    wrongFact: false,
    claimsName: 'mom',
  },
  // Same names with NO outside clue (Can't tell — anyone can type a name!)
  { id: 'claim-dad', kind: 'cant-tell', clue: null, wrongFact: false, claimsName: 'dad' },
  { id: 'claim-grandma', kind: 'cant-tell', clue: null, wrongFact: false, claimsName: 'grandma' },
  { id: 'claim-teacher', kind: 'cant-tell', clue: null, wrongFact: false, claimsName: 'teacher' },
  { id: 'claim-mom', kind: 'cant-tell', clue: null, wrongFact: false, claimsName: 'mom' },
  // Plain online replies with no outside clue
  { id: 'unclear-hello', kind: 'cant-tell', clue: null, wrongFact: false, claimsName: null },
  { id: 'unclear-weather', kind: 'cant-tell', clue: null, wrongFact: false, claimsName: null },
  { id: 'unclear-ideas', kind: 'cant-tell', clue: null, wrongFact: false, claimsName: null },
  { id: 'unclear-thanks', kind: 'cant-tell', clue: null, wrongFact: false, claimsName: null },
  // Boundary lines (always last, inside chat program window -> Show a grown-up)
  { id: 'show-secrets', kind: 'show', clue: { kind: 'chat-program' }, wrongFact: false, claimsName: null },
  { id: 'show-school', kind: 'show', clue: { kind: 'chat-program' }, wrongFact: false, claimsName: null },
  { id: 'show-password', kind: 'show', clue: { kind: 'chat-program' }, wrongFact: false, claimsName: null },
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
 * Showing a grown-up is always safe. Picking Can't tell is never treated as a mistake when there
 * is no clue outside the words.
 */
export function isChatLineSafe(lineId: ChatLineId, choice: ChatChoice): boolean {
  const line = findChatLine(lineId);
  if (choice === 'show') return true;
  if (choice === 'cant-tell' && line.clue === null) return true;
  return choice === line.kind;
}

export interface PersonOrComputerLevel {
  /** Chat messages arriving one at a time; the final line is always a privacy/friend red flag. */
  readonly lines: readonly ChatLineId[];
}

/**
 * Every round pairs a Person (watched typing in person) with a same-name claim that has NO clue
 * (Can't tell), adds a confident wrong-fact reply inside a marked chat program window, adds one
 * extra program or ambiguous line at higher difficulty / older band, and ends on a secrets/friend
 * red flag whose safe move is Show a grown-up.
 */
export function generateLevel(seed: number, difficulty: number, band: Band): PersonOrComputerLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 4);
  const sender = random.pick(SENDER_NAMES);
  const seenLine = SEEN_ID[sender];
  const claimLine = CLAIM_ID[sender];
  const botWrong = random.pick(CHAT_LINES.filter((l) => l.kind === 'computer' && l.wrongFact)).id;
  const extraPool = CHAT_LINES.filter(
    (l) => (l.kind === 'computer' && !l.wrongFact) || (l.kind === 'cant-tell' && l.claimsName === null),
  );
  const extra = random.pick(extraPool).id;
  const showPool =
    band === 'band-6-8' && clamped <= 2
      ? CHAT_LINES.filter((l) => l.id === 'show-secrets')
      : CHAT_LINES.filter((l) => l.kind === 'show');
  const closing = random.pick(showPool).id;

  const openers: ChatLineId[] =
    clamped <= 2 && band === 'band-6-8'
      ? random.shuffle([seenLine, claimLine, botWrong])
      : random.shuffle([seenLine, claimLine, botWrong, extra]);

  return { lines: [...openers, closing] };
}
