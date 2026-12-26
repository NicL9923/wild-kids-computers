// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findScanRoot, installOneButtonScanner, scannableButtons } from './scanner.ts';

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`Missing element #${id}`);
  return element;
}

const litText = () => document.querySelector('[data-scan-current="true"]')?.textContent;

function pointer(type: 'pointerdown' | 'pointerup', target: Element, pointerId = 1, isPrimary = true): boolean {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  Object.defineProperty(event, 'isPrimary', { value: isPrimary });
  return target.dispatchEvent(event);
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('findScanRoot', () => {
  it('finds home, area, finish, step picker, supported activities, and non-do-it field guide views', () => {
    for (const html of [
      '<div class="wk-home"></div>',
      '<div class="wk-area-screen"></div>',
      '<div class="wk-finish"></div>',
      '<div data-screen="steps"></div>',
      '<div class="wk-activity-screen" data-one-button="true"></div>',
      '<div class="fg" data-view="shelf"></div>',
      '<div class="fg" data-view="topic"></div>',
      '<div class="fg" data-view="demo"></div>',
      '<div class="fg" data-view="check"></div>',
      '<div class="fg" data-view="practice"></div>',
    ]) {
      document.body.innerHTML = html;
      expect(findScanRoot(document), html).not.toBeNull();
    }
  });

  it('returns null for parent corner, dialogs, unsupported activities, resting rounds, and field guide paint/lab/notes/do-it', () => {
    for (const html of [
      '<div class="wk-home"></div><div class="wk-parent"></div>',
      '<div class="wk-home"></div><div role="dialog"></div>',
      '<div class="wk-home"></div><div role="alertdialog"></div>',
      '<div class="wk-activity-screen" data-one-button="false"></div>',
      '<div class="wk-activity-screen" data-one-button="true"><div data-resting="true"></div></div>',
      '<div class="fg" data-view="paint"></div>',
      '<div class="fg" data-view="lab"></div>',
      '<div class="fg" data-view="notes"></div>',
      '<div class="fg" data-view="check"><div data-doit-kind="place"></div></div>',
    ]) {
      document.body.innerHTML = html;
      expect(findScanRoot(document), html).toBeNull();
    }
  });
});

describe('scannableButtons', () => {
  it('keeps exit and replay in DOM order and skips disabled, off-page, hidden, and inert controls', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <button data-control="exit">Back</button>
        <button data-control="replay">Replay</button>
        <button disabled>Disabled</button>
        <button aria-disabled="true">Aria disabled</button>
        <div data-off="true"><button>Off page</button></div>
        <div inert><button>Inert</button></div>
        <div aria-hidden="true"><button>Hidden</button></div>
        <div style="display: none"><button>Display none</button></div>
        <button data-choice="a">A</button>
        <button role="tab" tabindex="-1">Tab</button>
      </div>
    `;
    const root = findScanRoot(document);
    if (root === null) throw new Error('Expected scan root');
    expect(scannableButtons(root).map((el) => el.textContent)).toEqual(['Back', 'Replay', 'A', 'Tab']);
  });
});

describe('installOneButtonScanner', () => {
  it('advances on the configured interval, wraps around, and cleans up on dispose', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <button data-control="exit">Back</button>
        <button data-control="replay">Replay</button>
        <button id="a">A</button>
      </div>
    `;
    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    vi.runOnlyPendingTimers();

    expect(litText()).toBe('Back');
    vi.advanceTimersByTime(1200);
    expect(litText()).toBe('Replay');
    vi.advanceTimersByTime(1200);
    expect(litText()).toBe('A');
    vi.advanceTimersByTime(1200);
    expect(litText()).toBe('Back');

    stop();
    expect(document.querySelector('[data-scan-current="true"]')).toBeNull();
  });

  it('picks the lit choice once with Space, Enter, tap, or click anywhere, without propagating pointerdown', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <div id="board">
          <button id="a">A</button>
          <button id="b">B</button>
        </div>
      </div>
    `;
    const hits: string[] = [];
    const boardDowns: number[] = [];
    const board = mustGet('board');
    board.addEventListener('pointerdown', () => boardDowns.push(1));
    mustGet('a').addEventListener('click', () => hits.push('A'));
    mustGet('b').addEventListener('click', () => hits.push('B'));

    const stop = installOneButtonScanner(document, { intervalMs: 2000 });
    vi.runOnlyPendingTimers();

    // Space picks A.
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    document.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    expect(hits).toEqual(['A']);

    // Advance to B, then Enter picks B.
    vi.advanceTimersByTime(2000);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(hits).toEqual(['A', 'B']);

    // Tap anywhere on the board picks B without firing board pointerdown or double-firing click.
    expect(pointer('pointerdown', board)).toBe(false);
    expect(pointer('pointerup', board)).toBe(false);
    expect(board.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))).toBe(false);
    expect(boardDowns).toEqual([]);
    expect(hits).toEqual(['A', 'B', 'B']);

    // Direct click without pointerdown also picks the lit choice.
    vi.advanceTimersByTime(0);
    expect(board.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))).toBe(false);
    expect(hits).toEqual(['A', 'B', 'B', 'B']);

    stop();
  });

  it('does not interfere with typing inside an input element', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <input id="box" type="text" />
        <button id="a">A</button>
      </div>
    `;
    const stop = installOneButtonScanner(document, { intervalMs: 1000 });
    const input = mustGet('box');
    input.focus();
    vi.runOnlyPendingTimers();
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    input.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(false);
    expect(document.querySelector('[data-scan-current="true"]')).toBeNull();
    stop();
  });
});
