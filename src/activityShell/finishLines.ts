/**
 * The spoken finish line of every activity, found by file convention:
 * `src/features/<area>/finish/strings.ts`, keyed by activity id. A registry test fails when an
 * activity has none or leaves an orphaned entry behind.
 */
import type { ActivityDefinition, AreaId } from '../core/activityKit/defineActivity.ts';
import type { SpokenHandle, StringHandle } from '../core/strings/defineStrings.ts';

const modules = import.meta.glob<{ strings: Readonly<Record<string, StringHandle>> }>(
  ['/src/features/*/finish/strings.ts'],
  { eager: true },
);

export const FINISH_LINES: ReadonlyMap<string, StringHandle> = new Map(
  Object.values(modules).flatMap((module) => Object.entries(module.strings)),
);

/** Where an activity's spoken finish line belongs, for error messages and docs. */
export function finishLinesPath(area: AreaId): string {
  return `src/features/${area}/finish/strings.ts`;
}

/**
 * Returns the spoken finish line for an activity, preferring `activity.finishLine` over the area's
 * `finish/strings.ts` table, or undefined if missing or not spoken.
 */
export function finishLineFor(
  activity: string | Pick<ActivityDefinition, 'id' | 'finishLine'>,
): SpokenHandle | undefined {
  if (typeof activity !== 'string' && activity.finishLine !== undefined) {
    return activity.finishLine.kind === 'spoken' ? activity.finishLine : undefined;
  }
  const id = typeof activity === 'string' ? activity : activity.id;
  const handle = FINISH_LINES.get(id);
  return handle?.kind === 'spoken' ? handle : undefined;
}

/**
 * Checks that every activity has a spoken finish line — either on its definition (`finishLine`) or
 * in `src/features/<area>/finish/strings.ts` — and that no orphaned entry remains.
 */
export function findFinishLineProblems(
  activities: readonly { readonly id: string; readonly area: AreaId; readonly finishLine?: StringHandle }[],
  lines: ReadonlyMap<string, StringHandle>,
): string[] {
  const ids = new Set(activities.map((activity) => activity.id));
  const problems: string[] = [];
  for (const activity of activities) {
    if (activity.finishLine !== undefined) {
      if (activity.finishLine.kind !== 'spoken') {
        problems.push(`${activity.id}: finishLine on the activity definition must be spoken (remove silent).`);
      }
      continue;
    }
    const line = lines.get(activity.id);
    const file = finishLinesPath(activity.area);
    if (line === undefined) {
      problems.push(
        `${activity.id}: missing finish line. Set finishLine in activity.ts or add '${activity.id}': { text: 'You ...' } to ${file}.`,
      );
    } else if (line.kind !== 'spoken') {
      problems.push(`${activity.id}: finish line in ${file} must be spoken (remove silent).`);
    }
  }
  for (const id of lines.keys()) {
    if (!ids.has(id)) {
      problems.push(`${id}: finish line has no matching activity. Remove it from its area's finish/strings.ts.`);
    }
  }
  return problems;
}
