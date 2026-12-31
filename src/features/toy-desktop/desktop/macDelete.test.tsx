// @vitest-environment jsdom
/** A Mac puts a file in the Trash with Command and Delete, the key that sends Backspace. */
import { asLookBand } from '../../../core/bands.ts';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDesktop, picture } from '../model/build.ts';
import { fakeLessonKit } from '../lessons/harness/fakeLessonKit.ts';
import { LessonDesktop } from '../lessons/harness/LessonDesktop.tsx';

vi.mock('./usePlatformOs.ts', () => ({ usePlatformOs: () => 'mac' }));

const desktop = buildDesktop({
  files: { Fox: picture('fox') },
  windows: [{ app: 'file-explorer', folder: '' }],
});

function show() {
  const view = render(
    <LessonDesktop
      level={{ desktop, parts: {} }}
      band={asLookBand('band-9-12')}
      kit={fakeLessonKit().kit}
      steps={[{ done: () => false }]}
    />,
  );
  const get = (selector: string) => {
    const found = view.container.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  const items = () => view.container.querySelectorAll('[data-item="Fox"]');
  return { get, items };
}

const press = (target: HTMLElement, key: string, modifiers: { metaKey?: boolean }) =>
  fireEvent.keyDown(target, { key, ...modifiers });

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

describe('deleting on a Mac', () => {
  it.each([
    ['Command and Delete', 'Backspace', { metaKey: true }],
    ['Command and forward delete', 'Delete', { metaKey: true }],
    ['forward delete alone', 'Delete', {}],
  ])('moves the picked file to the trash with %s', (_label, key, modifiers) => {
    const { get, items } = show();
    act(() => get('[data-item="Fox"] .td-item-open').parentElement?.querySelector('button')?.click());
    press(get('[data-item="Fox"] .td-item-open'), key, modifiers);
    expect(items()).toHaveLength(0);
  });

  it('leaves the file alone when Command and Delete clears text in the search box', () => {
    const { get, items } = show();
    act(() => get('[data-item-select]').click());
    press(get('.td-search input'), 'Backspace', { metaKey: true });
    expect(items()).toHaveLength(1);
  });

  it('shows Command and Delete in the menu', () => {
    const { get } = show();
    act(() => get('[data-item-select]').click());
    act(() => get('[data-menu="file"]').click());
    const keys = [...get('[data-command="delete"] [data-shortcut]').querySelectorAll('kbd')];
    expect(keys.map((key) => key.textContent)).toEqual(['Command', 'Delete']);
  });
});
