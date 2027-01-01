// @vitest-environment jsdom
import { asLookBand } from '../../../../core/bands.ts';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { fakeLessonKit } from '../harness/fakeLessonKit.ts';
import { LESSON_DONE_PAUSE_MS, LessonDesktop } from '../harness/LessonDesktop.tsx';
import { buildDesktop } from '../../model/build.ts';
import { searchPageId } from '../../model/apps/toyWebPages.ts';
import { LESSON_DESKTOP_SIZE } from '../harness/lesson.ts';
import { generateLevel, type ToyWebLevel } from './level.ts';
import { strings } from './strings.ts';
import { toyWebSteps } from './steps.ts';

function setup(level: ToyWebLevel, band: 'band-6-8' | 'band-9-12' = 'band-6-8') {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  const fake = fakeLessonKit(scheduler);
  const wrong = vi.fn<() => void>();
  const roundComplete = vi.fn<() => void>();
  const kit = { ...fake.kit, feedback: { ...fake.kit.feedback, wrong }, roundComplete };
  render(<LessonDesktop level={level} band={asLookBand(band)} kit={kit} steps={toyWebSteps(level)} />);
  return { ...fake, scheduler, wrong, roundComplete };
}

describe('TheToyWebActivity', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('completes a link-and-back round for ages 6 to 8', () => {
    const level: ToyWebLevel = {
      mode: 'link-back',
      startPage: 'frogs',
      targetPage: 'ponds',
      topicId: null,
      feedTopic: null,
      searchSeed: 1,
      downloadName: null,
      downloadsFolderId: null,
      parts: {
        icons: [{ app: 'browser' }],
        launcher: [],
        windowControls: ['close'],
        resize: false,
        systemSound: false,
      },
      desktop: buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        windows: [{ app: 'browser', page: 'frogs', at: { x: 24, y: 20 }, size: { width: 780, height: 590 } }],
      }),
    };
    const fake = setup(level);
    const link = document.querySelector<HTMLElement>('[data-browser-link="ponds"]');
    expect(link).not.toBeNull();
    if (link === null) return;
    fireEvent.click(link);
    expect(document.querySelector('[data-browser-page="ponds"]')).not.toBeNull();

    const back = document.querySelector<HTMLElement>('[data-browser-back]');
    expect(back).not.toBeNull();
    if (back === null) return;
    fireEvent.click(back);
    expect(document.querySelector('[data-browser-page="frogs"]')).not.toBeNull();
    act(() => {
      fake.scheduler.advance(LESSON_DONE_PAUSE_MS);
    });
    expect(fake.roundComplete).toHaveBeenCalledTimes(1);
  });

  it('nudges with the exact line when picking the ad or off-topic result, then finishes on the helpful one', () => {
    const level: ToyWebLevel = {
      mode: 'search',
      startPage: searchPageId('frogs'),
      targetPage: 'frogs',
      topicId: 'frogs',
      feedTopic: null,
      searchSeed: 3,
      downloadName: null,
      downloadsFolderId: null,
      parts: {
        icons: [{ app: 'browser' }],
        launcher: [],
        windowControls: ['close'],
        resize: false,
        systemSound: false,
      },
      desktop: buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        windows: [
          {
            app: 'browser',
            page: searchPageId('frogs'),
            searchSeed: 3,
            at: { x: 24, y: 20 },
            size: { width: 780, height: 590 },
          },
        ],
      }),
    };
    const fake = setup(level, 'band-9-12');
    const ad = document.querySelector<HTMLElement>('[data-browser-result="frog-hats"]');
    expect(ad?.querySelector('[data-ad-badge="true"]')?.textContent).toBe('Ad');
    if (ad === null) return;
    fireEvent.click(ad);
    expect(fake.wrong).toHaveBeenCalledWith(expect.objectContaining({ say: strings.wrongResult }));

    const back = document.querySelector<HTMLElement>('[data-browser-back]');
    if (back === null) return;
    fireEvent.click(back);

    const helpful = document.querySelector<HTMLElement>('[data-browser-result="frogs"]');
    expect(helpful).not.toBeNull();
    if (helpful === null) return;
    fireEvent.click(helpful);
    act(() => {
      fake.scheduler.advance(LESSON_DONE_PAUSE_MS);
    });
    expect(fake.roundComplete).toHaveBeenCalledTimes(1);
  });

  it('saves a download and completes once opened from Downloads in Files', () => {
    const base = generateLevel(7, 6, 'band-9-12');
    const fake = setup(base, 'band-9-12');
    const download = document.querySelector<HTMLElement>('[data-browser-download]');
    expect(download).not.toBeNull();
    if (download === null) return;
    fireEvent.click(download);

    const filesIcon = document.querySelector<HTMLElement>('[data-desktop-icon="app:file-explorer"]');
    expect(filesIcon).not.toBeNull();
    if (filesIcon === null) return;
    fireEvent.click(filesIcon);

    const downloads = document.querySelector<HTMLElement>('[data-item="Downloads"] .td-item-open');
    expect(downloads).not.toBeNull();
    if (downloads === null) return;
    fireEvent.click(downloads);

    const note = document.querySelector<HTMLElement>(`[data-item="${base.downloadName ?? ''}"] .td-item-open`);
    expect(note).not.toBeNull();
    if (note === null) return;
    fireEvent.click(note);
    act(() => {
      fake.scheduler.advance(LESSON_DONE_PAUSE_MS);
    });
    expect(fake.roundComplete).toHaveBeenCalledTimes(1);
  });

  it('shows search results for a typed keyword and finishes only when clicking the helpful result', () => {
    const base = generateLevel(8, 5, 'band-9-12');
    expect(base.mode).toBe('search-type');
    expect(base.topicId).toBe('bees');
    const fake = setup(base, 'band-9-12');
    const input = document.querySelector<HTMLInputElement>('.td-browser-address-input');
    const go = document.querySelector<HTMLElement>('[data-browser-go]');
    if (input === null || go === null) throw new Error('missing address bar controls');

    fireEvent.change(input, { target: { value: 'bees' } });
    fireEvent.click(go);

    expect(document.querySelector('[data-browser-page]')?.getAttribute('data-browser-page')).toBe('search:bees');
    expect(document.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('1');
    act(() => {
      fake.scheduler.advance(LESSON_DONE_PAUSE_MS);
    });
    expect(fake.roundComplete).not.toHaveBeenCalled();

    const helpful = document.querySelector<HTMLElement>('[data-browser-result="bees"]');
    expect(helpful).not.toBeNull();
    if (helpful === null) return;
    fireEvent.click(helpful);
    act(() => {
      fake.scheduler.advance(LESSON_DONE_PAUSE_MS);
    });
    expect(fake.roundComplete).toHaveBeenCalledTimes(1);
  });

  it('keeps the lesson search preference and seed after closing and reopening the browser on level 5 (finding 11)', () => {
    const base = generateLevel(8, 5, 'band-9-12');
    expect(base.mode).toBe('search-type');
    expect(base.topicId).toBe('bees');
    setup(base, 'band-9-12');

    const close = document.querySelector<HTMLElement>('[data-window-control="close"]');
    expect(close).not.toBeNull();
    if (close === null) return;
    fireEvent.click(close);
    expect(document.querySelector('[data-app="browser"]')).toBeNull();

    const browserIcon = document.querySelector<HTMLElement>('[data-desktop-icon="app:browser"]');
    expect(browserIcon).not.toBeNull();
    if (browserIcon === null) return;
    fireEvent.click(browserIcon);

    const input = document.querySelector<HTMLInputElement>('.td-browser-address-input');
    const go = document.querySelector<HTMLElement>('[data-browser-go]');
    if (input === null || go === null) throw new Error('missing address bar controls');
    fireEvent.change(input, { target: { value: 'bees' } });
    fireEvent.click(go);

    expect(document.querySelector('[data-browser-page]')?.getAttribute('data-browser-page')).toBe('search:bees');
    expect(document.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('1');
  });

  it('keeps the lesson search preference after closing and reopening the browser on level 4 search (finding 11)', () => {
    const level4 = (() => {
      for (let seed = 1; seed <= 100; seed += 1) {
        const candidate = generateLevel(seed, 4, 'band-9-12');
        if (candidate.mode === 'search' && candidate.topicId !== null) return candidate;
      }
      throw new Error('no level 4 search seed found');
    })();
    const topicId = level4.topicId;
    if (topicId === null) throw new Error('missing topicId');
    setup(level4, 'band-9-12');

    const close = document.querySelector<HTMLElement>('[data-window-control="close"]');
    expect(close).not.toBeNull();
    if (close === null) return;
    fireEvent.click(close);

    const browserIcon = document.querySelector<HTMLElement>('[data-desktop-icon="app:browser"]');
    expect(browserIcon).not.toBeNull();
    if (browserIcon === null) return;
    fireEvent.click(browserIcon);

    const input = document.querySelector<HTMLInputElement>('.td-browser-address-input');
    const go = document.querySelector<HTMLElement>('[data-browser-go]');
    if (input === null || go === null) throw new Error('missing address bar controls');
    fireEvent.change(input, { target: { value: topicId } });
    fireEvent.click(go);

    expect(document.querySelector('[data-browser-page]')?.getAttribute('data-browser-page')).toBe(`search:${topicId}`);
  });

  it('completes a level 8 search-download round from typed search through Downloads', () => {
    const level = (() => {
      for (let seed = 1; seed <= 100; seed += 1) {
        const candidate = generateLevel(seed, 8, 'band-9-12');
        if (candidate.mode === 'search-download' && candidate.topicId !== null) return candidate;
      }
      throw new Error('No level 8 search-download seed found');
    })();
    const fake = setup(level, 'band-9-12');

    const input = document.querySelector<HTMLInputElement>('.td-browser-address-input');
    const go = document.querySelector<HTMLElement>('[data-browser-go]');
    if (input === null || go === null || level.topicId === null) throw new Error('missing controls');
    fireEvent.change(input, { target: { value: level.topicId } });
    fireEvent.click(go);

    const helpful = document.querySelector<HTMLElement>(`[data-browser-result="${level.targetPage}"]`);
    if (helpful === null) throw new Error('missing helpful result');
    fireEvent.click(helpful);

    const download = document.querySelector<HTMLElement>('[data-browser-download]');
    if (download === null) throw new Error('missing download button');
    fireEvent.click(download);

    const filesIcon = document.querySelector<HTMLElement>('[data-desktop-icon="app:file-explorer"]');
    if (filesIcon === null) throw new Error('missing Files icon');
    fireEvent.click(filesIcon);

    const downloads = document.querySelector<HTMLElement>('[data-item="Downloads"] .td-item-open');
    if (downloads === null) throw new Error('missing Downloads folder');
    fireEvent.click(downloads);

    const note = document.querySelector<HTMLElement>(`[data-item="${level.downloadName ?? ''}"] .td-item-open`);
    if (note === null) throw new Error('missing downloaded note');
    fireEvent.click(note);

    act(() => {
      fake.scheduler.advance(LESSON_DONE_PAUSE_MS);
    });
    expect(fake.roundComplete).toHaveBeenCalledTimes(1);
  });

  it('completes a level 8 feed-and-tab round from Start through Videos and a new tab', () => {
    const level = (() => {
      for (let seed = 1; seed <= 100; seed += 1) {
        const candidate = generateLevel(seed, 8, 'band-9-12');
        if (candidate.mode === 'feed-and-tab' && candidate.feedTopic !== null) return candidate;
      }
      throw new Error('No level 8 feed-and-tab seed found');
    })();
    const fake = setup(level, 'band-9-12');
    const topic = level.feedTopic;
    if (topic === null) throw new Error('missing feedTopic');
    const otherTopic = topic === 'animals' ? 'space' : 'animals';

    const videosLink = document.querySelector<HTMLElement>('[data-browser-link="videos"]');
    if (videosLink === null) throw new Error('missing videos link');
    fireEvent.click(videosLink);

    const topicBtn = document.querySelector<HTMLElement>(
      `[data-testid="browser-all-topics"] [data-browse-topic="${topic}"]`,
    );
    if (topicBtn === null) throw new Error('missing topic button');
    fireEvent.click(topicBtn);
    fireEvent.click(topicBtn);

    const otherBtn = document.querySelector<HTMLElement>(
      `[data-testid="browser-all-topics"] [data-browse-topic="${otherTopic}"]`,
    );
    if (otherBtn === null) throw new Error('missing other topic button');
    fireEvent.click(otherBtn);

    const newTab = document.querySelector<HTMLElement>('[data-browser-new-tab]');
    if (newTab === null) throw new Error('missing new tab button');
    fireEvent.click(newTab);

    const input = document.querySelector<HTMLInputElement>('.td-browser-address-input');
    const go = document.querySelector<HTMLElement>('[data-browser-go]');
    if (input === null || go === null) throw new Error('missing address bar');
    fireEvent.change(input, { target: { value: level.targetPage } });
    fireEvent.click(go);

    act(() => {
      fake.scheduler.advance(LESSON_DONE_PAUSE_MS);
    });
    expect(fake.roundComplete).toHaveBeenCalledTimes(1);
  });
});
