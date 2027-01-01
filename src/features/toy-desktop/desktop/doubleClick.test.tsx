// @vitest-environment jsdom
/** A child who double-clicks, the habit real computers teach, gets one thing once. */
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asLookBand, type Band } from '../../../core/bands.ts';
import { buildDesktop, note } from '../model/build.ts';
import { fakeLessonKit } from '../lessons/harness/fakeLessonKit.ts';
import { LessonDesktop } from '../lessons/harness/LessonDesktop.tsx';
import type { DesktopState } from '../model/state.ts';
import type { DesktopParts } from './parts.ts';

const empty = buildDesktop({ files: { Notes: { Frogs: note('ribbit') } } });
const parts: DesktopParts = { icons: [{ app: 'calculator' }, { app: 'file-explorer' }, { trash: true }] };

function show(band: Band, desktop: DesktopState = empty) {
  const view = render(
    <LessonDesktop
      level={{ desktop, parts }}
      band={asLookBand(band)}
      kit={fakeLessonKit().kit}
      steps={[{ done: () => false }]}
    />,
  );
  const all = (selector: string) => [...view.container.querySelectorAll<HTMLElement>(selector)];
  const get = (selector: string) => {
    const [found] = all(selector);
    if (found === undefined) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  /** The two clicks of a double-click, the second on whatever is under the pointer by then. */
  const doubleClick = (first: string, second = first) => {
    fireEvent.click(get(first), { detail: 1 });
    fireEvent.click(get(second), { detail: 2 });
  };
  return { all, get, doubleClick };
}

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
  vi.restoreAllMocks();
});

describe('a double-click', () => {
  it.each<Band>(['band-3-5', 'band-6-8', 'band-9-12'])('opens one copy of an app for %s', (band) => {
    const { all, doubleClick } = show(band);
    doubleClick('[data-desktop-icon="app:calculator"]');
    expect(all('[data-app="calculator"]')).toHaveLength(1);
  });

  it('on a folder opens the folder, not what lands under the pointer', () => {
    const { all, doubleClick } = show(
      'band-9-12',
      buildDesktop({
        files: { Notes: { Frogs: note('ribbit') } },
        windows: [{ app: 'file-explorer', folder: '' }],
      }),
    );
    doubleClick('[data-item="Notes"] .td-item-open', '[data-item="Frogs"] .td-item-open');
    expect(all('[data-item="Frogs"]')).toHaveLength(1);
    expect(all('[data-app="notepad"]')).toHaveLength(0);
  });

  it('on a close button closes one window', () => {
    const { all, doubleClick } = show(
      'band-9-12',
      buildDesktop({ windows: [{ app: 'calculator' }, { app: 'calculator' }] }),
    );
    doubleClick('[data-window="w2"] [data-window-control="close"]', '[data-window="w1"] [data-window-control="close"]');
    expect(all('[data-app="calculator"]')).toHaveLength(1);
  });

  it('still counts every press of a calculator key', () => {
    const { get, doubleClick } = show('band-9-12', buildDesktop({ windows: [{ app: 'calculator' }] }));
    doubleClick('[data-calculator-key="5"]');
    expect(get('[data-calculator-display]').textContent).toBe('55');
  });
});

describe('a desktop icon clicked again', () => {
  it.each([
    ['an app', '[data-desktop-icon="app:calculator"]', '[data-app="calculator"]'],
    ['the trash', '[data-desktop-icon="trash"]', '[data-app="file-explorer"]'],
  ])('brings %s forward instead of opening a second one', (_label, icon, window) => {
    const { all, get } = show('band-6-8');
    fireEvent.click(get(icon), { detail: 1 });
    fireEvent.click(get(icon), { detail: 1 });
    expect(all(window)).toHaveLength(1);
  });

  it('opens the trash beside an explorer showing something else', () => {
    const { all, get } = show('band-6-8');
    fireEvent.click(get('[data-desktop-icon="app:file-explorer"]'));
    fireEvent.click(get('[data-desktop-icon="trash"]'));
    expect(all('[data-app="file-explorer"]')).toHaveLength(2);
  });
});

const tap = (element: HTMLElement) => {
  fireEvent.pointerDown(element, { pointerType: 'touch' });
  fireEvent.click(element, { detail: 1, clientX: 40, clientY: 40 });
};
const nested = () =>
  buildDesktop({
    files: { Notes: { Frogs: note('ribbit') } },
    windows: [{ app: 'file-explorer', folder: '' }],
  });

describe('a double-tap on a screen that counts every tap as one', () => {
  it('opens the folder, not what lands under the finger', () => {
    const { all, get } = show('band-9-12', nested());
    tap(get('[data-item="Notes"] .td-item-open'));
    tap(get('[data-item="Frogs"] .td-item-open'));
    expect(all('[data-app="notepad"]')).toHaveLength(0);
  });

  it('leaves a later tap alone', () => {
    let now = 1000;
    vi.spyOn(Event.prototype, 'timeStamp', 'get').mockImplementation(() => now);
    const { all, get } = show('band-9-12', nested());
    tap(get('[data-item="Notes"] .td-item-open'));
    now += 1000;
    tap(get('[data-item="Frogs"] .td-item-open'));
    expect(all('[data-app="notepad"]')).toHaveLength(1);
  });
});

describe('one tap on a label', () => {
  // A browser passes a label's click on to its control: a second click, in the same spot.
  it('still ticks the control it names', () => {
    const { get } = show('band-9-12', buildDesktop({ windows: [{ app: 'settings' }] }));
    const label = get('[data-wallpaper-choice="night-sky"]');
    fireEvent.pointerDown(label, { pointerType: 'touch' });
    // jsdom puts the click it passes on at 0,0, so the finger taps there too.
    fireEvent.click(label, { detail: 1, clientX: 0, clientY: 0 });
    expect(get('[data-wallpaper-choice="night-sky"] input')).toHaveProperty('checked', true);
  });
});
