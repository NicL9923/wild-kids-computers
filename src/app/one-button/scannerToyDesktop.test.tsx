// @vitest-environment jsdom
import { createElement, type ComponentType, type ReactNode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityProps } from '../../activityShell/kit.ts';
import { createFakeKit } from '../../activityShell/testing/fakeKit.ts';
import type { ActivityDefinition } from '../../core/activityKit/defineActivity.ts';
import { supportsOneButtonPlay } from '../../core/activityKit/inputAccess.ts';
import { asContentBand, asLookBand } from '../../core/bands.ts';
import toyDesktopFreePlay from '../../features/toy-desktop/activities/toy-desktop-free-play/activity.ts';
import isItReal from '../../features/toy-desktop/lessons/is-it-real/activity.ts';
import menus from '../../features/toy-desktop/lessons/menus/activity.ts';
import messagesAndStrangers from '../../features/toy-desktop/lessons/messages-and-strangers/activity.ts';
import mineYoursAskFirst from '../../features/toy-desktop/lessons/mine-yours-ask-first/activity.ts';
import openAndClose from '../../features/toy-desktop/lessons/open-and-close/activity.ts';
import partsOfAComputer from '../../features/toy-desktop/lessons/parts-of-a-computer/activity.ts';
import personOrComputer from '../../features/toy-desktop/lessons/person-or-computer/activity.ts';
import popUpsAndTricks from '../../features/toy-desktop/lessons/pop-ups-and-tricks/activity.ts';
import switchWindows from '../../features/toy-desktop/lessons/switch-windows/activity.ts';
import { generateLevel as generateMenus } from '../../features/toy-desktop/lessons/menus/level.ts';
import MenusActivity from '../../features/toy-desktop/lessons/menus/MenusActivity.tsx';
import { generateLevel as generateOpenClose } from '../../features/toy-desktop/lessons/open-and-close/level.ts';
import OpenAndCloseActivity from '../../features/toy-desktop/lessons/open-and-close/OpenAndCloseActivity.tsx';
import { generateLevel as generateSwitch } from '../../features/toy-desktop/lessons/switch-windows/level.ts';
import SwitchWindowsActivity from '../../features/toy-desktop/lessons/switch-windows/SwitchWindowsActivity.tsx';
import { installOneButtonScanner } from './scanner.ts';

function isActivityComponent(value: unknown): value is ComponentType<ActivityProps<unknown>> {
  return typeof value === 'function';
}

function assertScannableAfterPress(id: string, stage: Element): void {
  if (stage.querySelector('[data-resting="true"]') !== null) {
    if (document.querySelector('[data-scan-current="true"]') !== null) {
      throw new Error(`${id}: scanner lit a control while resting`);
    }
    return;
  }
  let lit = document.querySelector('[data-scan-current="true"]');
  if (lit === null) {
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    lit = document.querySelector('[data-scan-current="true"]');
  }
  if (lit === null) throw new Error(`${id}: nothing lit within 2 scan steps`);
  advanceTo((el) => el.getAttribute('data-control') === 'exit');
  advanceTo((el) => el.getAttribute('data-control') === 'replay');
}

function isEditable(element: Element | null): boolean {
  return element !== null && element.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

function advanceTo(matcher: (el: Element) => boolean, intervalMs = 1200, maxSteps = 40): Element {
  for (let i = 0; i < maxSteps; i += 1) {
    const lit = document.querySelector('[data-scan-current="true"]');
    if (lit !== null && matcher(lit)) return lit;
    act(() => {
      vi.advanceTimersByTime(intervalMs);
    });
  }
  throw new Error('Scanner never reached matching control');
}

async function pressSpace(): Promise<void> {
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
  await act(async () => {
    vi.advanceTimersByTime(0);
    await Promise.resolve();
  });
}

function ShellWrap({ id, children }: { readonly id: string; readonly children: ReactNode }) {
  return (
    <div className='wk-activity-screen' data-activity={id} data-one-button='true'>
      <button type='button' data-control='exit'>
        Go back
      </button>
      <button type='button' data-control='replay'>
        Hear it again
      </button>
      <button type='button' data-control='mute'>
        Sound off
      </button>
      <div className='wk-activity-stage'>{children}</div>
    </div>
  );
}

describe('One-button scanning on Toy computer lessons', () => {
  beforeEach(() => {
    vi.useFakeTimers();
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
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps focus out of Notepad after opening it in Open and close (ages 3-5, level 1, seed 2)', async () => {
    const level = generateOpenClose(2, 1, 'band-3-5');
    expect(level.app).toBe('notepad');
    const fake = createFakeKit();
    render(
      <ShellWrap id='open-and-close'>
        <OpenAndCloseActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />
      </ShellWrap>,
    );
    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    act(() => {
      vi.runOnlyPendingTimers();
    });

    advanceTo((el) => el.getAttribute('data-desktop-icon') === 'app:notepad');
    await pressSpace();

    expect(isEditable(document.activeElement)).toBe(false);
    // Within two scan steps, something is lit and Exit / Replay are reachable.
    const litAfter = document.querySelector('[data-scan-current="true"]');
    expect(litAfter).not.toBeNull();
    expect(advanceTo((el) => el.getAttribute('data-control') === 'exit')).not.toBeNull();
    expect(advanceTo((el) => el.getAttribute('data-control') === 'replay')).not.toBeNull();
    stop();
  });

  it('keeps focus out of Notepad after Edit > Select all in Menus (ages 9-12, level 6, seed 7)', async () => {
    const level = generateMenus(7, 6, 'band-9-12');
    const fake = createFakeKit();
    render(
      <ShellWrap id='menus'>
        <MenusActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />
      </ShellWrap>,
    );
    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    act(() => {
      vi.runOnlyPendingTimers();
    });

    advanceTo((el) => el.getAttribute('data-menu') === 'edit');
    await pressSpace();

    advanceTo((el) => el.getAttribute('data-command') === 'select-all');
    await pressSpace();

    expect(isEditable(document.activeElement)).toBe(false);
    expect(document.querySelector('[data-scan-current="true"]')).not.toBeNull();
    expect(advanceTo((el) => el.getAttribute('data-control') === 'exit')).not.toBeNull();
    expect(advanceTo((el) => el.getAttribute('data-control') === 'replay')).not.toBeNull();
    stop();
  });

  it('does not activate background Music box while scanning Switch windows (ages 6-8, level 1, seed 1)', () => {
    const level = generateSwitch(1, 1, 'band-6-8');
    const fake = createFakeKit();
    const { container } = render(
      <ShellWrap id='switch-windows'>
        <SwitchWindowsActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />
      </ShellWrap>,
    );
    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    act(() => {
      vi.runOnlyPendingTimers();
    });

    const musicBefore = container.querySelector('[data-app="music-box"]');
    expect(musicBefore?.getAttribute('data-focused')).toBe('false');
    const startStep = container.querySelector('.td-lesson')?.getAttribute('data-lesson-step');

    // Walk through a full scan loop without pressing anything.
    for (let i = 0; i < 12; i += 1) {
      act(() => {
        vi.advanceTimersByTime(1200);
      });
    }

    expect(container.querySelector('[data-app="music-box"]')?.getAttribute('data-focused')).toBe('false');
    expect(container.querySelector('.td-lesson')?.getAttribute('data-lesson-step')).toBe(startStep);
    stop();
  });

  it('keeps free play excluded by inputAccess and keeps every supported Toy computer lesson scannable after a switch press', async () => {
    expect(supportsOneButtonPlay(toyDesktopFreePlay)).toBe(false);

    const lessons: readonly ActivityDefinition[] = [
      isItReal,
      menus,
      messagesAndStrangers,
      mineYoursAskFirst,
      openAndClose,
      partsOfAComputer,
      personOrComputer,
      popUpsAndTricks,
      switchWindows,
    ];

    for (const def of lessons) {
      expect(supportsOneButtonPlay(def), def.id).toBe(true);
      if (def.kind !== 'rounds') throw new Error(`Expected ${def.id} to be rounds`);
      const band = def.bands[0];
      if (band === undefined) throw new Error(`Missing band for ${def.id}`);
      const level = def.generateLevel(2, def.difficulty[band]?.min ?? 1, asContentBand(band), asLookBand(band));
      const loaded = await def.load();
      if (!isActivityComponent(loaded.default)) throw new Error(`Expected component for ${def.id}`);
      const fake = createFakeKit();
      const { container } = render(
        <ShellWrap id={def.id}>
          {createElement(loaded.default, { level, band: asLookBand(band), kit: fake.kit, round: 0 })}
        </ShellWrap>,
      );
      await act(async () => {
        vi.advanceTimersByTime(0);
        await Promise.resolve();
      });

      const stop = installOneButtonScanner(document, { intervalMs: 1200 });
      try {
        act(() => {
          vi.runOnlyPendingTimers();
        });
        const stage = container.querySelector('.wk-activity-stage');
        if (stage === null) throw new Error(`${def.id}: missing stage`);
        advanceTo((el) => stage.contains(el));
        await pressSpace();

        expect(isEditable(document.activeElement), `${def.id}: editable focused after press`).toBe(false);
        assertScannableAfterPress(def.id, stage);
      } finally {
        stop();
        cleanup();
      }
    }
  });
});
