import { describe, expect, it } from 'vitest';
import { modules } from './catalog/index.ts';
import { openedLessonsFor } from './openedLessons.ts';

const gated = modules.flatMap((topic) => topic.lessons).filter((lesson) => lesson.parentOpens === true);
const all = gated.map((lesson) => lesson.id);
const madeFor = (...bands: string[]) =>
  gated.filter((lesson) => bands.includes(lesson.band)).map((lesson) => lesson.id);

describe('openedLessonsFor', () => {
  it('keeps only the lessons made for the age, and a teen keeps those for 9 to 12', () => {
    expect(openedLessonsFor(all, 'band-3-5')).toEqual(madeFor('band-3-5'));
    expect(openedLessonsFor(all, 'band-6-8')).toEqual(madeFor('band-6-8'));
    expect(openedLessonsFor(all, 'band-9-12')).toEqual(madeFor('band-9-12'));
    expect(openedLessonsFor(all, 'band-13-17')).toEqual(madeFor('band-9-12', 'band-13-17'));
    for (const band of ['band-3-5', 'band-6-8', 'band-9-12', 'band-13-17']) {
      expect(madeFor(band).length, band).toBeGreaterThanOrEqual(2);
    }
  });

  it('turns off an ID with no age in it', () => {
    expect(openedLessonsFor(['mystery', 'private-parts-band-3-5'], 'band-3-5')).toEqual(['private-parts-band-3-5']);
  });

  it('returns the same list when every lesson stays', () => {
    const opened = ['private-parts-band-3-5'];
    expect(openedLessonsFor(opened, 'band-3-5')).toBe(opened);
  });
});
