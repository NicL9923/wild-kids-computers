// @vitest-environment jsdom
/** A child drags a file by its picture, to another window or to the trash on the desktop. */
import { asLookBand } from '../../../core/bands.ts';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDesktop, picture } from '../model/build.ts';
import { fakeLessonKit } from '../lessons/harness/fakeLessonKit.ts';
import { LessonDesktop } from '../lessons/harness/LessonDesktop.tsx';

/** Two explorers: home, with a picture and a folder, and the folder. */
const desktop = buildDesktop({
  files: { Fox: picture('fox'), Owl: picture('owl'), Trips: {} },
  windows: [
    { app: 'file-explorer', folder: '' },
    { app: 'file-explorer', folder: 'Trips' },
  ],
});

const ITEM = '[data-window="w1"] [data-item="Fox"] .td-item-open';
const GRIP = '[data-window="w1"] [data-item="Fox"] .td-item-grip';
const OTHER_FILE = '[data-window="w1"] [data-item="Owl"] .td-item-open';
const TRASH_ICON = '[data-desktop-icon="trash"]';
const OTHER_LIST = '[data-window="w2"] .td-items';

/** Layout is the I/O edge here: jsdom lays nothing out, so each element gets a fixed box. */
const PLACES: ReadonlyArray<readonly [string, number]> = [
  [ITEM, 0],
  [GRIP, 0],
  [TRASH_ICON, 200],
  [OTHER_LIST, 400],
  [OTHER_FILE, 600],
];

const at = (selector: string) => ({
  clientX: (PLACES.find(([name]) => name === selector)?.[1] ?? 0) + 50,
  clientY: 50,
});

function show() {
  const fake = fakeLessonKit();
  const play = vi.spyOn(fake.kit, 'play');
  const view = render(
    <LessonDesktop
      level={{ desktop, parts: { icons: [{ trash: true }] } }}
      band={asLookBand('band-9-12')}
      kit={fake.kit}
      steps={[{ done: () => false }]}
    />,
  );
  const all = (selector: string) => [...view.container.querySelectorAll<HTMLElement>(selector)];
  const get = (selector: string) => {
    const [found] = all(selector);
    if (found === undefined) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  for (const [selector, left] of PLACES) {
    Object.defineProperty(get(selector), 'getBoundingClientRect', {
      configurable: true,
      value: () => new DOMRect(left, 0, 100, 100),
    });
  }
  const drag = (from: string, to: string) => {
    fireEvent.pointerDown(get(from), { ...at(from), button: 0, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(window, { ...at(to), buttons: 1, pointerId: 1 });
    fireEvent.pointerUp(get(to), { ...at(to), button: 0, buttons: 0, pointerId: 1 });
  };
  const click = (selector: string) => {
    const target = get(selector);
    fireEvent.pointerDown(target, { ...at(selector), button: 0, buttons: 1, pointerId: 1 });
    fireEvent.pointerUp(target, { ...at(selector), button: 0, buttons: 0, pointerId: 1 });
    fireEvent.click(target, { detail: 1, ...at(selector) });
  };
  const foxIn = (windowId: string) => all(`[data-window="${windowId}"] [data-item="Fox"]`).length;
  const sounds = () => play.mock.calls.map(([name]) => name);
  return { all, get, drag, click, foxIn, sounds };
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
  Reflect.deleteProperty(document, 'elementFromPoint');
});

describe('carrying a file', () => {
  it('drags the whole item to another window', () => {
    const { drag, foxIn } = show();
    drag(ITEM, OTHER_LIST);
    expect([foxIn('w1'), foxIn('w2')]).toEqual([0, 1]);
  });

  it('drags the whole item onto the trash on the desktop', () => {
    const { all, drag } = show();
    drag(ITEM, TRASH_ICON);
    expect(all('[data-item="Fox"]')).toHaveLength(0);
    expect(all('[data-window]')).toHaveLength(2);
  });

  it('picks up with a click on the dots and places on the trash without opening it', () => {
    const { all, click } = show();
    click(GRIP);
    click(TRASH_ICON);
    expect(all('[data-item="Fox"]')).toHaveLength(0);
    expect(all('[data-window]')).toHaveLength(2);
  });

  it('puts a file back when it is placed on another file, and opens neither', () => {
    const { all, click } = show();
    click(GRIP);
    click(OTHER_FILE);
    expect(all('[data-app="picture-viewer"]')).toHaveLength(0);
    expect(all('[data-carried="true"]')).toHaveLength(0);
    // The next click opens as always.
    click(OTHER_FILE);
    expect(all('[data-app="picture-viewer"]')).toHaveLength(1);
  });

  it('still opens a file with one click on it, picking nothing up', () => {
    const { all, click } = show();
    click(ITEM);
    expect(all('[data-app="picture-viewer"]')).toHaveLength(1);
    expect(all('[data-carried="true"]')).toHaveLength(0);
  });

  it('sounds picked up when a drag starts, and not for a click that opens', () => {
    const opened = show();
    opened.click(ITEM);
    expect(opened.sounds()).not.toContain('pick-up');
    cleanup();
    const dragged = show();
    dragged.drag(ITEM, OTHER_LIST);
    expect(dragged.sounds()).toContain('pick-up');
  });

  it('shows the carried file over every window', () => {
    const { all, get } = show();
    fireEvent.pointerDown(get(ITEM), { clientX: 50, clientY: 50, button: 0, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 90, clientY: 80, buttons: 1, pointerId: 1 });
    expect(all('.td-carried-file')).toHaveLength(1);
    expect(get('.td-carried-file').textContent).toContain('Fox');
    expect(get('.td-carried-file').style.translate).toBe('40px 30px');
  });

  it('never drops onto something covered by a window', () => {
    const { get, drag, foxIn } = show();
    // A window lies over the trash icon where the file is let go.
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => get('[data-window="w2"] .td-toolbar'),
    });
    drag(ITEM, TRASH_ICON);
    expect(foxIn('w1')).toBe(1);
  });
});
