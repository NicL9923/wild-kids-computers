/**
 * What the overview says about a child: facts about what they did, never scores, counts, or
 * comparisons.
 */
import { STRUGGLE_THRESHOLD } from '../../core/activityKit/difficulty.ts';
import type { ActivityProgress } from '../../core/storage/schemas.ts';

/** How many of the latest rounds speak for how a game is going, and the fewest that can. */
const LATEST_ROUNDS = 5;
const ENOUGH_ROUNDS = 3;

export type HowItGoes = 'often-alone' | 'still-helped' | null;

/** Null when there is too little to say, or the latest rounds point neither way. */
export function howItGoes(activity: ActivityProgress): HowItGoes {
  const rounds = activity.recentRounds.slice(-LATEST_ROUNDS);
  if (rounds.length < ENOUGH_ROUNDS) return null;
  const helped = rounds.filter((round) => round.hintsUsed > 0 || round.mistakes >= STRUGGLE_THRESHOLD).length;
  if (helped * 2 >= rounds.length) return 'still-helped';
  const alone = rounds.filter((round) => round.hintsUsed === 0 && round.mistakes === 0).length;
  return alone * 3 >= rounds.length * 2 ? 'often-alone' : null;
}

export interface LatelyInput {
  /** The games played last, newest first, with their local day. */
  readonly games: ReadonlyArray<{ id: string; day: string; going: HowItGoes }>;
  /** The local day of the newest saved picture, or null with none. */
  readonly pictureDay: string | null;
  /** The Field guide lesson finished last, or null with none. */
  readonly lesson: { title: string; day: string | null } | null;
}

export type Together =
  | { readonly kind: 'game'; readonly id: string; readonly needsHelp: boolean }
  | { readonly kind: 'picture' }
  | { readonly kind: 'lesson'; readonly title: string }
  | { readonly kind: 'first' };

/**
 * One thing to try together: a game the child still gets help with, or else whatever they did
 * last. On the same day, a game comes before a picture and a picture before a lesson.
 */
export function suggestTogether({ games, pictureDay, lesson }: LatelyInput): Together {
  const hard = games.find((game) => game.going === 'still-helped');
  if (hard !== undefined) return { kind: 'game', id: hard.id, needsHelp: true };
  const latest: Array<{ day: string; together: Together }> = [];
  const game = games[0];
  if (game !== undefined) latest.push({ day: game.day, together: { kind: 'game', id: game.id, needsHelp: false } });
  if (pictureDay !== null) latest.push({ day: pictureDay, together: { kind: 'picture' } });
  if (lesson !== null) latest.push({ day: lesson.day ?? '', together: { kind: 'lesson', title: lesson.title } });
  // The sort keeps the order above between things of one day.
  return latest.toSorted((a, b) => b.day.localeCompare(a.day))[0]?.together ?? { kind: 'first' };
}
