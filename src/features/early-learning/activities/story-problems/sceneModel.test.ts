import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import { generateLevel, MAX_STORY_DIFFICULTY, STORY_SETTINGS, type StoryLevel, type StoryType } from './level.ts';
import { buildSceneLayout, SCENE_HEIGHT, SCENE_WIDTH, type SceneItem } from './sceneModel.ts';

const SEEDS = Array.from({ length: 120 }, (_, i) => i * 2_903 + 17);
const BANDS: readonly Band[] = ['band-3-5', 'band-6-8', 'band-9-12'];

function overlaps(a: SceneItem, b: SceneItem): boolean {
  const aLeft = a.x - a.width / 2;
  const aRight = a.x + a.width / 2;
  const aTop = a.y - a.height / 2;
  const aBottom = a.y + a.height / 2;
  const bLeft = b.x - b.width / 2;
  const bRight = b.x + b.width / 2;
  const bTop = b.y - b.height / 2;
  const bBottom = b.y + b.height / 2;
  return Math.min(aRight, bRight) - Math.max(aLeft, bLeft) > 1 && Math.min(aBottom, bBottom) - Math.max(aTop, bTop) > 1;
}

function layoutProblems(level: StoryLevel, answered: boolean): string[] {
  const found: string[] = [];
  const layout = buildSceneLayout(level, answered);
  const tag = `${level.mode} ${level.setting} (${String(level.first)},${String(level.second)})`;

  for (const item of layout.items) {
    const left = item.x - item.width / 2;
    const right = item.x + item.width / 2;
    const top = item.y - item.height / 2;
    const bottom = item.y + item.height / 2;
    if (left < 8) found.push(`${tag} ${item.id} left=${String(left)}`);
    if (right > SCENE_WIDTH - 8) found.push(`${tag} ${item.id} right=${String(right)}`);
    if (top < 8) found.push(`${tag} ${item.id} top=${String(top)}`);
    if (bottom > SCENE_HEIGHT - 8) found.push(`${tag} ${item.id} bottom=${String(bottom)}`);
    // Every loose emoji stays large enough to pass the 14pt phone counting minimum (54 viewBox units).
    if (item.value === 1 && item.size < 54) found.push(`${tag} ${item.id} size=${String(item.size)} < 54`);
  }

  for (let i = 0; i < layout.items.length; i++) {
    const a = layout.items[i];
    if (a === undefined) continue;
    for (let j = i + 1; j < layout.items.length; j++) {
      const b = layout.items[j];
      if (b === undefined) continue;
      if (overlaps(a, b)) found.push(`${tag} ${a.id} overlaps ${b.id}`);
    }
  }
  return found;
}

function storyProblems(level: StoryLevel): string[] {
  const found: string[] = [];
  const before = buildSceneLayout(level, false);
  const after = buildSceneLayout(level, true);
  const tag = `${level.mode} ${level.setting} (${String(level.first)},${String(level.second)})`;

  switch (level.mode) {
    case 'join-result':
      if (before.summary.mainCount !== level.first) found.push(`${tag} mainCount`);
      if (before.summary.arrivingCount !== level.second) found.push(`${tag} arrivingCount`);
      if (before.summary.mainCount + before.summary.arrivingCount !== level.answer) found.push(`${tag} total`);
      if (before.summary.hasHiddenCover) found.push(`${tag} unexpected cover`);
      break;
    case 'separate':
      if (before.summary.mainCount !== level.answer) found.push(`${tag} remaining`);
      if (before.summary.ghostCount !== level.second) found.push(`${tag} ghosts`);
      if (before.summary.departedCount !== level.second) found.push(`${tag} departed`);
      if (before.summary.mainCount + before.summary.ghostCount !== level.first) found.push(`${tag} whole`);
      break;
    case 'join-part':
      if (level.first <= 10) {
        if (before.summary.mainCount !== level.second) found.push(`${tag} known`);
        if (before.summary.ghostCount !== level.answer) found.push(`${tag} missing spots`);
        if (before.summary.mainCount + before.summary.ghostCount !== level.first) found.push(`${tag} whole`);
        if (after.summary.mainCount !== level.first || after.summary.ghostCount !== 0) found.push(`${tag} after`);
      } else {
        if (before.summary.mainCount !== level.second) found.push(`${tag} known large`);
        if (!before.summary.hasHiddenCover) found.push(`${tag} missing cover`);
        if (after.summary.mainCount !== level.first || after.summary.hasHiddenCover) found.push(`${tag} after large`);
      }
      break;
    case 'compare':
      if (before.summary.compareTopCount !== level.first) found.push(`${tag} top`);
      if (before.summary.compareBottomCount !== level.second) found.push(`${tag} bottom`);
      if (before.summary.compareTopCount - before.summary.compareBottomCount !== level.answer)
        found.push(`${tag} diff`);
      if (before.compareChildren === null) found.push(`${tag} missing compareChildren`);
      for (let i = 0; i < level.second; i++) {
        const topItem = before.items.find((item) => item.role === 'compare-top' && item.index === i);
        const botItem = before.items.find((item) => item.role === 'compare-bottom' && item.index === i);
        if (topItem === undefined || botItem === undefined || topItem.x !== botItem.x) {
          found.push(`${tag} misaligned column ${String(i)}`);
        }
      }
      break;
    case 'start-joined':
      if (!before.summary.hasHiddenCover) found.push(`${tag} missing start cover`);
      if (before.summary.mainCount !== 0) found.push(`${tag} leaked start`);
      if (before.summary.arrivingCount !== level.second) found.push(`${tag} arriving`);
      if (after.summary.hasHiddenCover || after.summary.mainCount !== level.answer) found.push(`${tag} revealed`);
      break;
    case 'start-left':
      if (!before.summary.hasUnknownStartMark) found.push(`${tag} missing start mark`);
      if (before.summary.mainCount !== level.first) found.push(`${tag} remaining`);
      if (before.summary.ghostCount !== level.second) found.push(`${tag} ghosts`);
      if (before.summary.departedCount !== level.second) found.push(`${tag} departed`);
      if (before.summary.mainCount + before.summary.ghostCount !== level.answer) found.push(`${tag} start sum`);
      break;
  }
  return found;
}

describe('buildSceneLayout', () => {
  it.each(Array.from({ length: MAX_STORY_DIFFICULTY }, (_, index) => index + 1))(
    'matches the story with zero clipping or overlap at difficulty %i',
    (difficulty) => {
      const issues: string[] = [];
      for (const band of BANDS) {
        for (const seed of SEEDS) {
          const level = generateLevel(seed, difficulty, band);
          issues.push(...storyProblems(level), ...layoutProblems(level, false), ...layoutProblems(level, true));
        }
      }
      expect(issues).toEqual([]);
    },
  );

  it('keeps ages 3 to 5 items large (at least 76 viewBox units) with small numbers', () => {
    const small: string[] = [];
    for (const setting of STORY_SETTINGS) {
      for (const mode of ['join-result', 'separate', 'join-part'] as const) {
        const level: StoryLevel =
          mode === 'join-result'
            ? { mode, setting: setting.id, kind: setting.object, first: 3, second: 2, answer: 5, choices: [1, 4, 5] }
            : mode === 'separate'
              ? { mode, setting: setting.id, kind: setting.object, first: 5, second: 2, answer: 3, choices: [2, 3, 4] }
              : { mode, setting: setting.id, kind: setting.object, first: 5, second: 2, answer: 3, choices: [2, 3, 4] };
        const layout = buildSceneLayout(level, false);
        for (const item of layout.items) {
          if (item.size < 76) small.push(`${mode} ${setting.id} ${item.id}=${String(item.size)}`);
        }
      }
    }
    expect(small).toEqual([]);
  });

  it('never draws a single item for a double-digit count at extreme values up to 20', () => {
    const extremes: readonly StoryLevel[] = [
      {
        mode: 'join-result',
        setting: 'pond',
        kind: 'duck',
        first: 12,
        second: 8,
        answer: 20,
        choices: [18, 19, 20, 4],
      },
      { mode: 'separate', setting: 'log', kind: 'frog', first: 20, second: 19, answer: 1, choices: [1, 2, 3, 19] },
      {
        mode: 'separate',
        setting: 'kitchen',
        kind: 'cookie',
        first: 20,
        second: 8,
        answer: 12,
        choices: [11, 12, 13, 14],
      },
      {
        mode: 'join-part',
        setting: 'orchard',
        kind: 'apple',
        first: 20,
        second: 12,
        answer: 8,
        choices: [7, 8, 9, 10],
      },
      { mode: 'compare', setting: 'beach', kind: 'shell', first: 20, second: 13, answer: 7, choices: [6, 7, 8, 9] },
      {
        mode: 'start-joined',
        setting: 'garden',
        kind: 'flower',
        first: 20,
        second: 12,
        answer: 8,
        choices: [7, 8, 9, 12],
      },
      {
        mode: 'start-left',
        setting: 'treehouse',
        kind: 'bird',
        first: 18,
        second: 2,
        answer: 20,
        choices: [16, 19, 20, 21],
      },
      {
        mode: 'start-left',
        setting: 'picnic',
        kind: 'strawberry',
        first: 2,
        second: 18,
        answer: 20,
        choices: [16, 19, 20, 21],
      },
    ];
    const issues = extremes.flatMap((level) => [
      ...storyProblems(level),
      ...layoutProblems(level, false),
      ...layoutProblems(level, true),
    ]);
    expect(issues).toEqual([]);
  });

  it('covers every setting and story type cleanly', () => {
    const modes: readonly StoryType[] = [
      'separate',
      'join-result',
      'join-part',
      'compare',
      'start-joined',
      'start-left',
    ];
    const issues: string[] = [];
    for (const setting of STORY_SETTINGS) {
      for (const mode of modes) {
        const level: StoryLevel =
          mode === 'join-result'
            ? { mode, setting: setting.id, kind: setting.object, first: 4, second: 3, answer: 7, choices: [6, 7, 8, 9] }
            : mode === 'separate'
              ? {
                  mode,
                  setting: setting.id,
                  kind: setting.object,
                  first: 7,
                  second: 3,
                  answer: 4,
                  choices: [3, 4, 5, 6],
                }
              : mode === 'join-part'
                ? {
                    mode,
                    setting: setting.id,
                    kind: setting.object,
                    first: 7,
                    second: 4,
                    answer: 3,
                    choices: [2, 3, 4, 5],
                  }
                : mode === 'compare'
                  ? {
                      mode,
                      setting: setting.id,
                      kind: setting.object,
                      first: 8,
                      second: 5,
                      answer: 3,
                      choices: [2, 3, 4, 5],
                    }
                  : mode === 'start-joined'
                    ? {
                        mode,
                        setting: setting.id,
                        kind: setting.object,
                        first: 9,
                        second: 4,
                        answer: 5,
                        choices: [4, 5, 6, 7],
                      }
                    : {
                        mode,
                        setting: setting.id,
                        kind: setting.object,
                        first: 5,
                        second: 4,
                        answer: 9,
                        choices: [1, 8, 9, 10],
                      };
        issues.push(...storyProblems(level), ...layoutProblems(level, false), ...layoutProblems(level, true));
      }
    }
    expect(issues).toEqual([]);
  });
});
