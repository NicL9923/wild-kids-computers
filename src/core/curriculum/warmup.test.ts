import { describe, expect, it } from 'vitest';
import { modules } from './catalog/index.ts';
import { completeLesson, journalDocument, recordWarmupReview, type Journal } from './journal.ts';
import { calendarDaysBetween, pickWarmup } from './warmup.ts';

const empty = (): Journal => journalDocument.defaults().state;

describe('Field Guide warm-up', () => {
  it('computes exact signed calendar days and returns negative when clock moves backward', () => {
    expect(calendarDaysBetween('2026-11-01', '2026-11-08')).toBe(7);
    expect(calendarDaysBetween('2026-11-01', '2026-11-07')).toBe(6);
    expect(calendarDaysBetween('2026-11-15', '2026-11-01')).toBe(-14);
    expect(calendarDaysBetween('not-a-date', '2026-11-01')).toBeNull();
  });

  it('never offers a warm-up for ages 3 to 5', () => {
    const journal = completeLesson(empty(), 'five-senses-band-3-5', new Date(2026, 10, 1));
    expect(pickWarmup(modules, journal, { band: 'band-3-5' }, new Date(2026, 10, 20))).toBeNull();
  });

  it('offers one warm-up from age 6 once at least 7 calendar days have passed, not before', () => {
    const journal = completeLesson(empty(), 'skeleton-band-6-8', new Date(2026, 10, 1));
    // 6 days later: too soon.
    expect(pickWarmup(modules, journal, { band: 'band-6-8' }, new Date(2026, 10, 7))).toBeNull();
    // 7 days later: eligible!
    const picked = pickWarmup(modules, journal, { band: 'band-6-8' }, new Date(2026, 10, 8));
    expect(picked?.lesson.id).toBe('skeleton-band-6-8');
    expect(picked?.question.choices).toHaveLength(3);
  });

  it('works for stepped lessons that include a choose step', () => {
    const journal = completeLesson(empty(), 'muscles-band-6-8', new Date(2026, 10, 1));
    const picked = pickWarmup(modules, journal, { band: 'band-6-8' }, new Date(2026, 10, 10));
    expect(picked?.lesson.id).toBe('muscles-band-6-8');
    expect(picked?.question.prompt.text).toBe('How does a muscle move a bone?');
  });

  it('prefers hard lessons first and then oldest lastDay', () => {
    let journal = completeLesson(empty(), 'skeleton-band-6-8', new Date(2026, 9, 1));
    journal = completeLesson(journal, 'muscles-band-6-8', new Date(2026, 10, 1), { hard: true });
    const picked = pickWarmup(modules, journal, { band: 'band-6-8' }, new Date(2026, 10, 15));
    expect(picked?.lesson.id).toBe('muscles-band-6-8');
  });

  it('respects reviewed day and handles a clock that moves backward safely', () => {
    let journal = completeLesson(empty(), 'skeleton-band-6-8', new Date(2026, 10, 1));
    // Reviewed on Nov 10 -> not eligible on Nov 15, eligible again on Nov 17.
    journal = recordWarmupReview(journal, 'skeleton-band-6-8', new Date(2026, 10, 10), { clean: true });
    expect(pickWarmup(modules, journal, { band: 'band-6-8' }, new Date(2026, 10, 15))).toBeNull();
    expect(pickWarmup(modules, journal, { band: 'band-6-8' }, new Date(2026, 10, 17))?.lesson.id).toBe(
      'skeleton-band-6-8',
    );

    // Clock jumps backward to before completion or review: returns null without throwing.
    expect(pickWarmup(modules, journal, { band: 'band-6-8' }, new Date(2026, 9, 1))).toBeNull();
    expect(pickWarmup(modules, journal, { band: 'band-6-8' }, new Date(2026, 10, 9))).toBeNull();
  });

  it('never selects a restricted lesson or a lesson from a hidden topic', () => {
    const journal = completeLesson(empty(), 'growing-at-your-own-pace-band-9-12', new Date(2026, 10, 1));
    const openedRestricted = ['growing-at-your-own-pace-band-9-12'];
    // Younger band: restrictedTo blocks warm-up, finished and opened or not.
    expect(pickWarmup(modules, journal, { band: 'band-6-8', openedRestricted }, new Date(2026, 10, 20))).toBeNull();
    // 9-12 before a parent opens it: blocked.
    expect(pickWarmup(modules, journal, { band: 'band-9-12' }, new Date(2026, 10, 20))).toBeNull();
    // 9-12 with hidden topic: blocked.
    expect(
      pickWarmup(
        modules,
        journal,
        { band: 'band-9-12', openedRestricted, hiddenModules: { places: [], topics: ['health'] } },
        new Date(2026, 10, 20),
      ),
    ).toBeNull();
    // 9-12 with the topic and the lesson open: allowed.
    expect(
      pickWarmup(modules, journal, { band: 'band-9-12', openedRestricted }, new Date(2026, 10, 20))?.lesson.id,
    ).toBe('growing-at-your-own-pace-band-9-12');
  });
});
