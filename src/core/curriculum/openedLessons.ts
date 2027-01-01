import { BANDS, servesBand, type Band } from '../bands.ts';

/** The band a lesson was made for. The catalog schema makes every lesson ID end in its band. */
function bandOfLessonId(lessonId: string): Band | undefined {
  return BANDS.find((band) => lessonId.endsWith(`-${band}`));
}

/**
 * The parent-opened lessons that stay open for a child in `band`: only those made for that age.
 * A grown-up reads each lesson with one age in mind, so a change of age, or a backup restored at
 * another age, turns the rest off instead of saving them to open unread years later. Returns the
 * same list when nothing changes, so a caller can skip the write.
 */
export function openedLessonsFor(opened: readonly string[], band: Band): readonly string[] {
  const kept = opened.filter((lessonId) => {
    const made = bandOfLessonId(lessonId);
    return made !== undefined && servesBand([made], band);
  });
  return kept.length === opened.length ? opened : kept;
}
