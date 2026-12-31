import type { Band } from '../../core/bands.ts';
import { isFieldGuideHidden, type GuideAccess } from '../../core/curriculum/access.ts';

export { isFieldGuideHidden, type GuideAccess };

/** Plain-value inputs for the Field Guide access adapter. */
interface LessonAccessInput {
  readonly band: Band;
  readonly hiddenModules?: readonly string[];
  readonly openedRestricted?: readonly string[];
}

/**
 * Builds the Field Guide access descriptor from plain values.
 * Pure rules live in `src/core/curriculum/access.ts`.
 */
export function buildLessonAccess(input: LessonAccessInput): GuideAccess {
  return {
    band: input.band,
    hiddenModules: input.hiddenModules ?? [],
    openedRestricted: input.openedRestricted ?? [],
  };
}

function readStringList(source: unknown, key: string): readonly string[] {
  if (typeof source !== 'object' || source === null) return [];
  const value: unknown = Reflect.get(source, key);
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === 'string');
}

/**
 * Reads `hiddenModules` and `openedRestricted` from a child's settings document once F1 adds
 * them, falling back to empty lists until then. The coordinator connects typed settings here.
 */
export function lessonAccessFromSettings(
  band: Band,
  settings: unknown,
  override?: {
    readonly hiddenModules?: readonly string[];
    readonly openedRestricted?: readonly string[];
  },
): GuideAccess {
  return buildLessonAccess({
    band,
    hiddenModules: override?.hiddenModules ?? readStringList(settings, 'hiddenModules'),
    openedRestricted: override?.openedRestricted ?? readStringList(settings, 'openedRestricted'),
  });
}
