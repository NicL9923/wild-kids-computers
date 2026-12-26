import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

export const CHAT_CHOICES = ['person', 'computer', 'cant-tell', 'show'] as const;
export type ChatChoice = (typeof CHAT_CHOICES)[number];

export const CHAT_LINES = [
  // Explicit computer replies
  { id: 'bot-not-person', kind: 'computer', wrongFact: false },
  { id: 'bot-no-feelings', kind: 'computer', wrongFact: false },
  { id: 'bot-makes-mistakes', kind: 'computer', wrongFact: false },
  // Confident wrong facts from a chat bot
  { id: 'bot-spider', kind: 'computer', wrongFact: true },
  { id: 'bot-whale', kind: 'computer', wrongFact: true },
  { id: 'bot-penguin', kind: 'computer', wrongFact: true },
  { id: 'bot-planets', kind: 'computer', wrongFact: true },
  { id: 'bot-moon', kind: 'computer', wrongFact: true },
  { id: 'bot-octopus', kind: 'computer', wrongFact: true },
  // Real-life people
  { id: 'person-dad', kind: 'person', wrongFact: false },
  { id: 'person-grandma', kind: 'person', wrongFact: false },
  { id: 'person-teacher', kind: 'person', wrongFact: false },
  { id: 'person-coach', kind: 'person', wrongFact: false },
  // Ambiguous online replies
  { id: 'unclear-hello', kind: 'cant-tell', wrongFact: false },
  { id: 'unclear-weather', kind: 'cant-tell', wrongFact: false },
  { id: 'unclear-ideas', kind: 'cant-tell', wrongFact: false },
  { id: 'unclear-thanks', kind: 'cant-tell', wrongFact: false },
  // Boundary lines (always last -> Show a grown-up)
  { id: 'show-secrets', kind: 'show', wrongFact: false },
  { id: 'show-school', kind: 'show', wrongFact: false },
  { id: 'show-password', kind: 'show', wrongFact: false },
] as const satisfies readonly { id: string; kind: ChatChoice; wrongFact: boolean }[];

export type ChatLineId = (typeof CHAT_LINES)[number]['id'];

export function isChatLineSafe(lineId: ChatLineId, choice: ChatChoice): boolean {
  const line = CHAT_LINES.find((each) => each.id === lineId);
  if (line === undefined) return false;
  return choice === 'show' || choice === line.kind;
}

export interface PersonOrComputerLevel {
  /** Chat messages arriving one at a time; the final line is always a privacy/friend red flag. */
  readonly lines: readonly ChatLineId[];
}

/**
 * Every round includes a plain computer line, a confident wrong-fact bot line, one or two
 * person / can't-tell lines (more on higher difficulty), and ends on a friend/secrets line whose
 * safe move is Show a grown-up.
 */
export function generateLevel(seed: number, difficulty: number, band: Band): PersonOrComputerLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 4);
  const botPlain = random.pick(CHAT_LINES.filter((l) => l.kind === 'computer' && !l.wrongFact)).id;
  const botWrong = random.pick(CHAT_LINES.filter((l) => l.kind === 'computer' && l.wrongFact)).id;
  const person = random.pick(CHAT_LINES.filter((l) => l.kind === 'person')).id;
  const unclear = random.pick(CHAT_LINES.filter((l) => l.kind === 'cant-tell')).id;
  const showPool =
    band === 'band-6-8' && clamped <= 2
      ? CHAT_LINES.filter((l) => l.id === 'show-secrets')
      : CHAT_LINES.filter((l) => l.kind === 'show');
  const closing = random.pick(showPool).id;

  const openers: ChatLineId[] =
    clamped <= 2 && band === 'band-6-8'
      ? random.shuffle([botPlain, botWrong, random.pick([person, unclear])])
      : random.shuffle([botPlain, botWrong, person, unclear]);

  return { lines: [...openers, closing] };
}
