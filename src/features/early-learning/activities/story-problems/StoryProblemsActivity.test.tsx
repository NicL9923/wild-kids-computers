// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand, type Band } from '../../../../core/bands.ts';
import { generateLevel, MAX_STORY_DIFFICULTY, STORY_SETTINGS, type StoryLevel } from './level.ts';
import StoryProblemsActivity from './StoryProblemsActivity.tsx';

afterEach(cleanup);

/** Counts actual visual objects drawn inside the DOM for a given scene role, checking ten-bundles draw all 10 icons. */
function renderedCount(container: HTMLElement, roles: readonly string[], issues: string[], tag: string): number {
  let total = 0;
  for (const role of roles) {
    const items = container.querySelectorAll(`.stp-item[data-role="${role}"]`);
    for (const item of items) {
      const value = Number(item.getAttribute('data-value'));
      if (value === 10) {
        const icons = item.querySelectorAll('.stp-ten-svg image');
        if (icons.length !== 10) issues.push(`${tag} ten-bundle drew ${String(icons.length)} icons`);
        total += icons.length;
      } else {
        const drawn = role === 'ghost' ? item.querySelectorAll('.stp-ghost-svg image') : item.querySelectorAll('img');
        if (drawn.length !== 1) issues.push(`${tag} single ${role} drew ${String(drawn.length)} icons`);
        total += drawn.length;
      }
    }
  }
  return total;
}

function renderedProblems(container: HTMLElement, level: StoryLevel, band: Band): string[] {
  const issues: string[] = [];
  const tag = `${band} ${level.mode} ${level.setting} (${String(level.first)},${String(level.second)})`;
  const picture = container.querySelector('.stp-picture');
  if (picture === null) return [`${tag} missing .stp-picture`];
  if (picture.getAttribute('data-setting') !== level.setting) issues.push(`${tag} wrong data-setting`);
  if (picture.getAttribute('data-mode') !== level.mode) issues.push(`${tag} wrong data-mode`);

  // Ages 3 to 5 never see equations, operator signs, words, or counter '+' buttons.
  if (band === 'band-3-5') {
    if (container.querySelectorAll('.stp-diagram').length !== 0) issues.push(`${tag} showed diagram at 3-5`);
    if (container.querySelectorAll('.stp-chain-op').length !== 0) issues.push(`${tag} showed operator at 3-5`);
    if (container.querySelectorAll('.stp-bar-label').length !== 0) issues.push(`${tag} showed label at 3-5`);
    if (container.querySelectorAll('[data-action="add-counter"]').length !== 0) issues.push(`${tag} showed + counter`);
    if ((container.querySelector('.stp-scene-stage')?.textContent?.trim() ?? '') !== '') {
      issues.push(`${tag} had scene text at 3-5`);
    }
  } else {
    if (container.querySelectorAll('.stp-diagram').length !== 1) issues.push(`${tag} missing diagram`);
    const blank = container.querySelector('.stp-blank');
    if (blank?.getAttribute('data-filled') !== 'false') issues.push(`${tag} blank filled early`);
    if (blank?.textContent?.includes(String(level.answer)) === true) issues.push(`${tag} leaked answer in blank`);
  }

  if (level.answer === 10 && container.querySelectorAll('.stp-ten-svg text').length !== 0) {
    issues.push(`${tag} printed the answer on a tray`);
  }

  switch (level.mode) {
    case 'join-result': {
      const start = renderedCount(container, ['present'], issues, tag);
      const added = renderedCount(container, ['arriving'], issues, tag);
      if (start !== level.first || added !== level.second || start + added !== level.answer) {
        issues.push(`${tag} join-result drew ${String(start)}+${String(added)}`);
      }
      break;
    }
    case 'separate': {
      const staying = renderedCount(container, ['present'], issues, tag);
      const ghosts = renderedCount(container, ['ghost'], issues, tag);
      const departed = renderedCount(container, ['departed'], issues, tag);
      if (staying !== level.answer || ghosts !== level.second || departed !== level.second) {
        issues.push(`${tag} separate drew stay=${String(staying)} ghost=${String(ghosts)} dep=${String(departed)}`);
      }
      break;
    }
    case 'join-part': {
      const known = renderedCount(container, ['present'], issues, tag);
      if (known !== level.second) issues.push(`${tag} join-part known=${String(known)}`);
      if (level.first <= 10) {
        const missingSpots = renderedCount(container, ['ghost'], issues, tag);
        if (missingSpots !== level.answer || known + missingSpots !== level.first) {
          issues.push(`${tag} join-part ghosts=${String(missingSpots)}`);
        }
      } else {
        if (container.querySelectorAll('.stp-hiding-prop[data-kind="cover"]').length !== 1) {
          issues.push(`${tag} missing cover`);
        }
        if (renderedCount(container, ['revealed'], issues, tag) !== 0) issues.push(`${tag} leaked revealed`);
      }
      break;
    }
    case 'compare': {
      const top = renderedCount(container, ['compare-top'], issues, tag);
      const bottom = renderedCount(container, ['compare-bottom'], issues, tag);
      if (top !== level.first || bottom !== level.second) {
        issues.push(`${tag} compare drew ${String(top)} vs ${String(bottom)}`);
      }
      if (container.querySelectorAll('.stp-compare-kid').length !== 2) issues.push(`${tag} missing 2 kids`);
      break;
    }
    case 'start-joined': {
      if (container.querySelectorAll('.stp-hiding-prop[data-kind="cover"]').length !== 1) {
        issues.push(`${tag} missing cover`);
      }
      if (renderedCount(container, ['present', 'revealed'], issues, tag) !== 0) issues.push(`${tag} leaked start`);
      if (renderedCount(container, ['arriving'], issues, tag) !== level.second) issues.push(`${tag} wrong arriving`);
      break;
    }
    case 'start-left': {
      if (container.querySelectorAll('.stp-hiding-prop[data-kind="peek"]').length !== 1) {
        issues.push(`${tag} missing peek`);
      }
      const remaining = renderedCount(container, ['present'], issues, tag);
      const ghosts = renderedCount(container, ['ghost'], issues, tag);
      const departed = renderedCount(container, ['departed'], issues, tag);
      if (remaining !== level.first || ghosts !== level.second || departed !== level.second) {
        issues.push(`${tag} start-left drew ${String(remaining)}/${String(ghosts)}/${String(departed)}`);
      }
      break;
    }
  }
  return issues;
}

describe('StoryProblemsActivity rendered agreement', () => {
  it('renders matching picture counts, settings, and no answer leak across many seeds, difficulties, and bands', () => {
    const seeds = Array.from({ length: 28 }, (_, i) => i * 701 + 31);
    const seenSettings = new Set<string>();
    const seenModes = new Set<string>();
    const issues: string[] = [];

    for (let difficulty = 1; difficulty <= MAX_STORY_DIFFICULTY; difficulty++) {
      const bands: readonly Band[] =
        difficulty <= 3 ? ['band-3-5', 'band-6-8'] : difficulty <= 8 ? ['band-6-8'] : ['band-6-8', 'band-9-12'];
      for (const band of bands) {
        for (const seed of seeds) {
          const level = generateLevel(seed, difficulty, band);
          seenSettings.add(level.setting);
          seenModes.add(level.mode);
          const fake = createFakeKit({ lookBand: asLookBand(band) });
          const { container, unmount } = render(
            <StoryProblemsActivity level={level} band={asLookBand(band)} kit={fake.kit} />,
          );
          issues.push(...renderedProblems(container, level, band));
          unmount();
        }
      }
    }

    expect(issues).toEqual([]);
    expect(seenSettings.size).toBe(STORY_SETTINGS.length);
    expect([...seenModes].toSorted()).toEqual([
      'compare',
      'join-part',
      'join-result',
      'separate',
      'start-joined',
      'start-left',
    ]);
  });

  it('reveals hidden starting items behind the hiding prop only after the child answers', () => {
    const level: StoryLevel = {
      mode: 'start-joined',
      setting: 'orchard',
      kind: 'apple',
      first: 15,
      second: 6,
      answer: 9,
      choices: [8, 9, 10, 21],
    };
    const fake = createFakeKit({ lookBand: asLookBand('band-6-8') });
    const { container } = render(<StoryProblemsActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const issues: string[] = [];

    expect(container.querySelectorAll('.stp-hiding-prop')).toHaveLength(1);
    expect(renderedCount(container, ['revealed'], issues, 'before')).toBe(0);
    expect(renderedCount(container, ['arriving'], issues, 'before')).toBe(6);

    const answerBtn = container.querySelector<HTMLButtonElement>('[data-choice="9"]');
    if (answerBtn === null) throw new Error('Missing answer choice');
    fireEvent.click(answerBtn);

    expect(container.querySelectorAll('.stp-hiding-prop')).toHaveLength(0);
    expect(renderedCount(container, ['revealed'], issues, 'after')).toBe(9);
    expect(container.querySelector('.stp-blank')?.getAttribute('data-filled')).toBe('true');
    expect(issues).toEqual([]);
  });

  it.each([
    [11, 1],
    [20, 10],
  ])('leaves the number off the tray of ten when %i take away %i is the question', (first, second) => {
    const level: StoryLevel = {
      mode: 'separate',
      setting: 'pond',
      kind: 'duck',
      first,
      second,
      answer: 10,
      choices: [9, 10, 11, 12],
    };
    const fake = createFakeKit({ lookBand: asLookBand('band-6-8') });
    const { container } = render(<StoryProblemsActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const stayingTray = '.stp-item[data-role="present"] .stp-ten-svg';

    expect(container.querySelectorAll(`${stayingTray} image`)).toHaveLength(10);
    expect(container.querySelector(`${stayingTray} text`)).toBeNull();

    const answerBtn = container.querySelector<HTMLButtonElement>('[data-choice="10"]');
    if (answerBtn === null) throw new Error('Missing answer choice');
    fireEvent.click(answerBtn);
    expect(container.querySelector(`${stayingTray} text`)?.textContent).toBe('10');
  });

  it('replays scene motion when Replay is clicked and skips motion when reducedMotion is on', () => {
    const level: StoryLevel = {
      mode: 'join-result',
      setting: 'log',
      kind: 'frog',
      first: 3,
      second: 2,
      answer: 5,
      choices: [1, 4, 5],
    };

    const replayButton = document.createElement('button');
    replayButton.setAttribute('data-control', 'replay');
    document.body.appendChild(replayButton);

    try {
      const fake = createFakeKit({ lookBand: asLookBand('band-3-5') });
      const { container, unmount } = render(
        <StoryProblemsActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />,
      );
      expect(container.querySelector('.stp-picture')?.getAttribute('data-motion-run')).toBe('0');
      expect(container.querySelectorAll('.stp-item-move')).toHaveLength(2);

      fireEvent.click(replayButton);
      expect(container.querySelector('.stp-picture')?.getAttribute('data-motion-run')).toBe('1');
      unmount();

      // Reduced motion: no animated items, immediate end state, replay does not animate.
      const reduced = createFakeKit({ lookBand: asLookBand('band-3-5') });
      Reflect.defineProperty(reduced.kit, 'reducedMotion', { value: true, configurable: true });
      const { container: reducedContainer } = render(
        <StoryProblemsActivity level={level} band={asLookBand('band-3-5')} kit={reduced.kit} />,
      );
      expect(reducedContainer.querySelectorAll('.stp-item-move')).toHaveLength(0);
      fireEvent.click(replayButton);
      expect(reducedContainer.querySelector('.stp-picture')?.getAttribute('data-motion-run')).toBe('0');
    } finally {
      replayButton.remove();
    }
  });
});
