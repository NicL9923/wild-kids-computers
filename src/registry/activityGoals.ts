/**
 * The learning goal of every activity, for the parent corner's "skills practiced" view. It reads
 * the registry the app already holds, so asking for goals loads no further files.
 */
import { t, tIn, type StringHandle } from '../core/strings/defineStrings.ts';
import type { Locale } from '../core/strings/locale.ts';
import { allActivityModules } from './activities.ts';

export interface ActivityGoal {
  readonly id: string;
  readonly area: string;
  readonly order: number;
  /** The one learning goal, in plain words a parent can read. */
  readonly goal: string;
}

function field(value: object, key: string): unknown {
  return Reflect.get(value, key);
}

function isStringHandle(value: unknown): value is StringHandle {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof field(value, 'id') === 'string' &&
    typeof field(value, 'namespace') === 'string' &&
    typeof field(value, 'key') === 'string' &&
    (field(value, 'kind') === 'spoken' || field(value, 'kind') === 'silent')
  );
}

/** The parent-facing fields of a definition, or null when the value is not one. Exported for its test. */
export function toActivityGoal(definition: unknown, locale?: Locale): ActivityGoal | null {
  if (typeof definition !== 'object' || definition === null) return null;
  const id = field(definition, 'id');
  const area = field(definition, 'area');
  const order = field(definition, 'order');
  const goal = field(definition, 'goal');
  if (typeof id !== 'string' || typeof area !== 'string' || !isStringHandle(goal)) return null;
  const text = locale === undefined ? t(goal) : tIn(goal, locale);
  return { id, area, order: typeof order === 'number' ? order : 0, goal: text };
}

/** Every activity's goal. Resolves to an empty list before any activity exists. */
export function loadActivityGoals(locale?: Locale): Promise<ActivityGoal[]> {
  const goals = allActivityModules.map((module) => toActivityGoal(module.definition, locale));
  return Promise.resolve(goals.filter((goal): goal is ActivityGoal => goal !== null));
}
