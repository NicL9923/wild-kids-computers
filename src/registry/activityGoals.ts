/**
 * The learning goal of every activity, for the parent corner's "skills practiced" view. It reads
 * the registry the app already holds, so asking for goals loads no further files.
 */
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

/** The parent-facing fields of a definition, or null when the value is not one. Exported for its test. */
export function toActivityGoal(definition: unknown): ActivityGoal | null {
  if (typeof definition !== 'object' || definition === null) return null;
  const id = field(definition, 'id');
  const area = field(definition, 'area');
  const order = field(definition, 'order');
  const goal = field(definition, 'goal');
  const goalText = typeof goal === 'object' && goal !== null ? field(goal, 'text') : undefined;
  if (typeof id !== 'string' || typeof area !== 'string' || typeof goalText !== 'string') return null;
  return { id, area, order: typeof order === 'number' ? order : 0, goal: goalText };
}

/** Every activity's goal. Resolves to an empty list before any activity exists. */
export function loadActivityGoals(): Promise<ActivityGoal[]> {
  const goals = allActivityModules.map((module) => toActivityGoal(module.definition));
  return Promise.resolve(goals.filter((goal): goal is ActivityGoal => goal !== null));
}
