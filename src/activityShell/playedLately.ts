import type { ActivityProgress } from '../core/storage/schemas.ts';

const SHOWN = 3;

/**
 * The activities of `ids` the child played last, newest first, from the progress already saved.
 * Lessons save the day but no time, so within a day a round, which has a time, comes first.
 */
export function playedLately(
  ids: readonly string[],
  progress: Readonly<Record<string, ActivityProgress>>,
  most: number = SHOWN,
): string[] {
  return ids
    .flatMap((id) => {
      const entry = Object.hasOwn(progress, id) ? progress[id] : undefined;
      const day = entry?.daysPracticed.at(-1);
      return day === undefined ? [] : [{ id, day, at: entry?.recentRounds.at(-1)?.at ?? 0 }];
    })
    .toSorted((a, b) => b.day.localeCompare(a.day) || b.at - a.at)
    .slice(0, most)
    .map((played) => played.id);
}
