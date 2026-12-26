import { describe, expect, it } from 'vitest';
import { BANDS } from '../../../../core/bands.ts';
import { currentPageId } from '../../model/apps/toyWeb.ts';
import { getSearchTopic, getToyWebPage } from '../../model/apps/toyWebPages.ts';
import activity from './activity.ts';
import { generateLevel } from './level.ts';

describe('the-toy-web level generator', () => {
  it('stays valid and fair across many seeds at every band and difficulty', () => {
    if (activity.kind !== 'rounds') throw new Error('the-toy-web must be a rounds activity');
    const failures: string[] = [];
    for (const band of BANDS) {
      const range = activity.difficulty[band];
      if (range === undefined) continue;
      for (let difficulty = range.min; difficulty <= range.max; difficulty += 1) {
        for (let seed = 1; seed <= 40; seed += 1) {
          const level = generateLevel(seed, difficulty, band);
          const browser = level.desktop.windows[0]?.app;
          if (browser?.kind !== 'browser') {
            failures.push(`${band}/${difficulty}/${seed}: browser missing`);
            continue;
          }
          if (currentPageId(browser) !== level.startPage) {
            failures.push(`${band}/${difficulty}/${seed}: wrong start page`);
          }
          if (
            (level.mode === 'link' || level.mode === 'link-back') &&
            !getToyWebPage(level.startPage)?.links.includes(level.targetPage)
          ) {
            failures.push(`${band}/${difficulty}/${seed}: bad link target`);
          }
          if (level.mode === 'search' || level.mode === 'search-type') {
            const topic = level.topicId === null ? undefined : getSearchTopic(level.topicId);
            if (topic?.helpful !== level.targetPage) failures.push(`${band}/${difficulty}/${seed}: bad search topic`);
          }
          if (level.mode === 'download') {
            if (level.downloadName === null || getToyWebPage(level.startPage)?.download?.name !== level.downloadName) {
              failures.push(`${band}/${difficulty}/${seed}: bad download`);
            }
            if (!level.parts?.icons?.some((icon) => 'app' in icon && icon.app === 'file-explorer')) {
              failures.push(`${band}/${difficulty}/${seed}: missing Files icon`);
            }
          }
          if (band === 'band-6-8' && !['link', 'link-back', 'address', 'new-tab'].includes(level.mode)) {
            failures.push(`${band}/${difficulty}/${seed}: unexpected mode ${level.mode}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('is deterministic for the same seed', () => {
    expect(generateLevel(123, 4, 'band-9-12')).toEqual(generateLevel(123, 4, 'band-9-12'));
  });
});
