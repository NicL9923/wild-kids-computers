// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findScanRoot, installOneButtonScanner, scannableButtons } from './scanner.ts';

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`Missing element #${id}`);
  return element;
}

const litText = () => document.querySelector('[data-scan-current="true"]')?.textContent;

function pointer(
  type: 'pointerdown' | 'pointerup' | 'pointercancel',
  target: Element,
  pointerId = 1,
  isPrimary = true,
): boolean {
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

  it('does not interfere with typing inside an input element, and exits typing on Escape or blur', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <button id="exit">Back</button>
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

    // Escape leaves the typing field and resumes scanning.
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    vi.runOnlyPendingTimers();
    expect(document.activeElement).not.toBe(input);
    expect(litText()).toBe('Back');

    // Focusing again and blurring to empty space (focusout with no focusin) also resumes scanning.
    input.focus();
    vi.runOnlyPendingTimers();
    expect(document.querySelector('[data-scan-current="true"]')).toBeNull();
    input.blur();
    vi.runOnlyPendingTimers();
    expect(litText()).toBe('Back');
    stop();
  });

  it('prevents a switch-activated non-editable button from leaving focus inside a text field', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <button id="open">Open note</button>
        <button id="close">Close</button>
        <textarea id="editor"></textarea>
      </div>
    `;
    mustGet('open').addEventListener('click', () => {
      mustGet('editor').focus();
    });
    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    vi.runOnlyPendingTimers();
    expect(litText()).toBe('Open note');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(0);
    expect(document.activeElement).not.toBe(mustGet('editor'));
    expect(document.querySelector('[data-scan-current="true"]')).not.toBeNull();
    stop();
  });

  it('does not call focus when lighting a button, and skips background toy windows when a task strip exists', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <button id="exit">Exit</button>
        <section class="td-window" data-window="w1" data-focused="false">
          <button id="bg-title">Music box</button>
        </section>
        <section class="td-window" data-window="w2" data-focused="true">
          <button id="fg-close">Close</button>
        </section>
        <div class="td-task-strip" data-task-strip>
          <button id="task-w1">Task Music box</button>
        </div>
      </div>
    `;
    const focusCalls: string[] = [];
    for (const id of ['exit', 'bg-title', 'fg-close', 'task-w1']) {
      mustGet(id).addEventListener('focus', () => focusCalls.push(id));
    }
    const root = findScanRoot(document);
    if (root === null) throw new Error('Expected scan root');
    expect(scannableButtons(root).map((el) => el.id)).toEqual(['exit', 'fg-close', 'task-w1']);

    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    vi.runOnlyPendingTimers();
    vi.advanceTimersByTime(1200);
    vi.advanceTimersByTime(1200);
    expect(focusCalls).toEqual([]);
    stop();
  });

  it('scrolls the target fully into view in its scroll container before lighting it', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <div id="scroller" style="overflow: auto">
          <button id="top">Top</button>
          <button id="bottom">Not sure yet</button>
        </div>
      </div>
    `;
    const scroller = mustGet('scroller');
    const top = mustGet('top');
    const bottom = mustGet('bottom');
    let scrollTop = 0;
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 400 });
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 800 });
    Object.defineProperty(scroller, 'clientTop', { configurable: true, value: 0 });
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
    });
    vi.spyOn(scroller, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 100, 320, 400));
    vi.spyOn(top, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 120 - scrollTop, 100, 48));
    vi.spyOn(bottom, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 661 - scrollTop, 140, 48));

    let scrollTopWhenLit: number | null = null;
    const origSetAttribute = bottom.setAttribute.bind(bottom);
    vi.spyOn(bottom, 'setAttribute').mockImplementation((name: string, value: string) => {
      if (name === 'data-scan-current' && value === 'true') {
        scrollTopWhenLit = scrollTop;
      }
      origSetAttribute(name, value);
    });

    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    try {
      vi.runOnlyPendingTimers();
      vi.advanceTimersByTime(1200);
      expect(litText()).toBe('Not sure yet');
      expect(scrollTop).toBeGreaterThan(200);
      const rect = bottom.getBoundingClientRect();
      expect(rect.top).toBeGreaterThanOrEqual(100);
      expect(rect.bottom).toBeLessThanOrEqual(500);
      expect(scrollTopWhenLit).toBe(scrollTop);
    } finally {
      stop();
    }
  });

  it('captures the lit control on pointerdown, pauses while held, activates only it on release, and resumes on cancel', () => {
    document.body.innerHTML = `
      <div class="wk-activity-screen" data-one-button="true">
        <button id="exit">Exit</button>
        <button id="replay">Replay</button>
      </div>
    `;
    const hits: string[] = [];
    mustGet('exit').addEventListener('click', () => hits.push('Exit'));
    mustGet('replay').addEventListener('click', () => hits.push('Replay'));

    const stop = installOneButtonScanner(document, { intervalMs: 1200 });
    try {
      vi.runOnlyPendingTimers();
      expect(litText()).toBe('Exit');

      // Press near the end of Exit's turn and hold past the tick boundary.
      vi.advanceTimersByTime(1100);
      expect(pointer('pointerdown', document.body)).toBe(false);
      vi.advanceTimersByTime(150);
      expect(litText()).toBe('Exit');
      expect(pointer('pointerup', document.body)).toBe(false);
      expect(hits).toEqual(['Exit']);

      // Hold again and cancel: nothing fires and scanning resumes.
      vi.advanceTimersByTime(0);
      expect(litText()).toBe('Exit');
      expect(pointer('pointerdown', document.body)).toBe(false);
      vi.advanceTimersByTime(1500);
      expect(litText()).toBe('Exit');
      pointer('pointercancel', document.body);
      expect(hits).toEqual(['Exit']);
      vi.advanceTimersByTime(1200);
      expect(litText()).toBe('Replay');

      // Hold Replay, disable it before release: nothing fires and scanning resumes on Exit.
      expect(pointer('pointerdown', document.body)).toBe(false);
      mustGet('replay').setAttribute('disabled', '');
      pointer('pointerup', document.body);
      expect(hits).toEqual(['Exit']);
      vi.advanceTimersByTime(0);
      expect(litText()).toBe('Exit');
    } finally {
      stop();
    }
  });
});
