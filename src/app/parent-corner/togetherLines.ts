/**
 * The "try together" line of every activity, either on its definition (`togetherLine`) or in
 * `src/features/<area>/together/strings.ts`, keyed by activity id. The activity's own value wins.
 * A test fails when an activity has neither or leaves an orphaned entry behind.
 */
import type { ActivityDefinition } from '../../core/activityKit/defineActivity.ts';
import type { StringHandle } from '../../core/strings/defineStrings.ts';

const modules = import.meta.glob<{ strings: Readonly<Record<string, StringHandle>> }>(
  ['/src/features/*/together/strings.ts'],
  { eager: true },
);

export const TOGETHER_LINES: ReadonlyMap<string, StringHandle> = new Map(
  Object.values(modules).flatMap((module) => Object.entries(module.strings)),
);

/** Returns the "try together" line for an activity, preferring `activity.togetherLine` over `TOGETHER_LINES`. */
export function togetherLineFor(
  activity: string | Pick<ActivityDefinition, 'id' | 'togetherLine'>,
): StringHandle | undefined {
  if (typeof activity !== 'string' && activity.togetherLine !== undefined) return activity.togetherLine;
  const id = typeof activity === 'string' ? activity : activity.id;
  return TOGETHER_LINES.get(id);
}

/** Checks that every activity has a together line (either on its definition or in `lines`) and no orphans remain. */
export function findTogetherLineProblems(
  activities: readonly { readonly id: string; readonly togetherLine?: StringHandle }[],
  lines: ReadonlyMap<string, StringHandle>,
): string[] {
  const ids = new Set(activities.map((activity) => activity.id));
  const problems: string[] = [];
  for (const activity of activities) {
    if (activity.togetherLine !== undefined) continue;
    if (!lines.has(activity.id)) {
      problems.push(
        `${activity.id}: missing together line. Set togetherLine in activity.ts or add it to together/strings.ts.`,
      );
    }
  }
  for (const id of lines.keys()) {
    if (!ids.has(id)) {
      problems.push(`${id}: together line has no matching activity. Remove it from its area's together/strings.ts.`);
    }
  }
  return problems;
}
