/**
 * The "try together" line of every activity, found by file convention:
 * `src/features/<area>/together/strings.ts`, keyed by activity id. A test fails when an activity
 * has none.
 */
import type { StringHandle } from '../../core/strings/defineStrings.ts';

const modules = import.meta.glob<{ strings: Readonly<Record<string, StringHandle>> }>(
  ['/src/features/*/together/strings.ts'],
  { eager: true },
);

export const TOGETHER_LINES: ReadonlyMap<string, StringHandle> = new Map(
  Object.values(modules).flatMap((module) => Object.entries(module.strings)),
);
