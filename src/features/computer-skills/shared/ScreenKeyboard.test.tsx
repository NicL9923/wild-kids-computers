// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../activityShell/testing/fakeKit.ts';
import { resetInputKind } from './inputKind.ts';
import { ScreenKeyboard, type ScreenKeySet } from './ScreenKeyboard.tsx';
import type { Stroke } from './stroke.ts';

afterEach(() => {
  cleanup();
  resetInputKind();
});

function show(keys: ScreenKeySet, mac = false) {
  const fake = createFakeKit();
  const strokes: Stroke[] = [];
  const view = render(
    <ScreenKeyboard
      keys={keys}
      mac={mac}
      label='keyboard'
      kit={fake.kit}
      onStroke={(stroke) => strokes.push(stroke)}
    />,
  );
  const key = (code: string): HTMLButtonElement => {
    const found = view.container.querySelector<HTMLButtonElement>(`button[data-key="${code}"]`);
    if (found === null) throw new Error(`No key ${code}`);
    return found;
  };
  const down = (code: string, pointerId = 1) => fireEvent.pointerDown(key(code), { pointerId, pointerType: 'touch' });
  const up = (code: string, pointerId = 1) => fireEvent.pointerUp(key(code), { pointerId, pointerType: 'touch' });
  const tap = (code: string) => {
    down(code);
    up(code);
  };
  const typed = () => strokes.map((stroke) => stroke.char);
  return { view, key, down, up, tap, strokes, typed };
}

describe('the on-screen keyboard', () => {
  it('types a small letter once for one finger tap, as the finger lands', () => {
    const board = show('letters');
    board.down('KeyA');
    expect(board.typed()).toEqual(['a']);
    board.up('KeyA');
    fireEvent.click(board.key('KeyA'), { detail: 1 });
    expect(board.typed()).toEqual(['a']);
  });

  it('types once for a press with no pointer, such as a screen reader activating the key', () => {
    const board = show('letters');
    fireEvent.click(board.key('KeyB'), { detail: 0 });
    expect(board.typed()).toEqual(['b']);
  });

  it('keeps focus where it was, so a text box keeps its caret', () => {
    const board = show('edit');
    expect(fireEvent.pointerDown(board.key('KeyA'), { pointerId: 1, pointerType: 'touch' })).toBe(false);
    expect(board.key('KeyA').tabIndex).toBe(-1);
  });

  it('takes two fingers at once, each key once', () => {
    const board = show('letters');
    board.down('KeyA', 1);
    board.down('KeyS', 2);
    board.up('KeyA', 1);
    board.up('KeyS', 2);
    expect(board.typed()).toEqual(['a', 's']);
  });

  it('holds a tapped Shift for one key only', () => {
    const board = show('typing');
    board.tap('ShiftLeft');
    expect(board.key('ShiftLeft').getAttribute('aria-pressed')).toBe('true');
    board.tap('KeyA');
    board.tap('KeyB');
    expect(board.typed().filter(Boolean)).toEqual(['A', 'b']);
    expect(board.key('ShiftLeft').getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps Shift on while a finger holds it, and lets it go with the finger', () => {
    const board = show('typing');
    board.down('ShiftRight', 1);
    board.down('KeyA', 2);
    board.up('KeyA', 2);
    board.down('KeyB', 2);
    board.up('KeyB', 2);
    board.up('ShiftRight', 1);
    board.tap('KeyC');
    expect(board.typed().filter(Boolean)).toEqual(['A', 'B', 'c']);
  });

  it('turns a tapped Shift off with a second tap', () => {
    const board = show('typing');
    board.tap('ShiftLeft');
    board.tap('ShiftLeft');
    board.tap('KeyA');
    expect(board.typed().filter(Boolean)).toEqual(['a']);
  });

  it('lets go of a held Shift even when the finger is lifted away from the key', () => {
    const board = show('typing');
    board.down('ShiftLeft', 1);
    board.tap('KeyA');
    act(() => {
      window.dispatchEvent(Object.assign(new Event('pointercancel'), { pointerId: 1 }));
    });
    board.tap('KeyB');
    expect(board.typed().filter(Boolean)).toEqual(['A', 'b']);
  });

  it('makes the signs of a US keyboard with Shift', () => {
    const board = show('full');
    board.tap('ShiftLeft');
    board.tap('Digit2');
    board.tap('ShiftLeft');
    board.tap('Slash');
    board.tap('Slash');
    expect(board.typed().filter(Boolean)).toEqual(['@', '?', '/']);
  });

  it('keeps Shift on across arrows, so a child can select several letters', () => {
    const board = show('edit');
    board.tap('ShiftLeft');
    board.tap('ArrowRight');
    board.tap('ArrowRight');
    const arrows = board.strokes.filter((stroke) => stroke.key === 'ArrowRight');
    expect(arrows.map((stroke) => stroke.shiftKey)).toEqual([true, true]);
  });

  it('ends that Shift with the next other key, which it does not shift', () => {
    const board = show('edit');
    board.tap('ShiftLeft');
    board.tap('ArrowRight');
    board.tap('KeyA');
    expect(board.typed().filter(Boolean)).toEqual(['a']);
    board.tap('ShiftLeft');
    board.tap('ArrowRight');
    board.tap('ControlLeft');
    board.tap('KeyC');
    expect(board.strokes.at(-1)).toMatchObject({ key: 'c', ctrlKey: true, shiftKey: false });
    expect(board.key('ShiftLeft').getAttribute('aria-pressed')).toBe('false');
  });

  it('turns that Shift off with a tap, without turning it on again', () => {
    const board = show('edit');
    board.tap('ShiftLeft');
    board.tap('ArrowRight');
    board.tap('ShiftLeft');
    expect(board.key('ShiftLeft').getAttribute('aria-pressed')).toBe('false');
    board.tap('KeyA');
    expect(board.typed().filter(Boolean)).toEqual(['a']);
  });

  it.each([
    [false, 'ControlLeft', { ctrlKey: true, metaKey: false }],
    [true, 'MetaLeft', { ctrlKey: false, metaKey: true }],
  ] as const)('sends a shortcut with the modifier of this device (mac: %s)', (mac, code, modifiers) => {
    const board = show('edit', mac);
    board.tap(code);
    board.tap('KeyA');
    const last = board.strokes.at(-1);
    expect(last).toMatchObject({ key: 'a', char: null, ...modifiers });
  });

  it.each([
    ['jump', ['Space', 'Enter'], [' ', 'Enter']],
    [
      'arrows',
      ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
      ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
    ],
    ['edit', ['Backspace', 'Delete', 'Space'], ['Backspace', 'Delete', ' ']],
  ] as const)('sends the keys of the %s set', (set, codes, keys) => {
    const board = show(set);
    for (const code of codes) board.tap(code);
    expect(board.strokes.map((stroke) => stroke.key)).toEqual(keys);
    expect(board.strokes.every((stroke) => stroke.fromScreen)).toBe(true);
  });

  it('gives every key a name a screen reader can say', () => {
    for (const set of ['letters', 'typing', 'full', 'arrows', 'jump', 'edit'] as const) {
      const board = show(set);
      for (const button of board.view.container.querySelectorAll('button')) {
        expect(button.getAttribute('aria-label') ?? button.textContent, `${set} ${button.dataset.key ?? ''}`).not.toBe(
          '',
        );
      }
      cleanup();
    }
  });
});
