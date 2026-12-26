// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { EXTRA_CLICK_WINDOW_MS, installExtraClickGuard } from './extraClicks.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

function click(target: Element, detail = 1): boolean {
  return target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
}

function dblClick(target: Element): boolean {
  return target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
}

function pointerDown(target: Element, pointerId = 1, isPrimary = true): boolean {
  const event = new Event('pointerdown', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  Object.defineProperty(event, 'isPrimary', { value: isPrimary });
  return target.dispatchEvent(event);
}

describe('installExtraClickGuard', () => {
  it('drops a second click within 500 ms and allows the next one after 500 ms', () => {
    let time = 1000;
    const stop = installExtraClickGuard(document, () => time);
    const button = document.createElement('button');
    document.body.append(button);
    let clicks = 0;
    button.addEventListener('click', () => {
      clicks += 1;
    });

    expect(click(button)).toBe(true);
    time = 1200;
    expect(click(button)).toBe(false);
    // A blocked press does not extend the window forever.
    time = 1400;
    expect(click(button)).toBe(false);
    time = 1000 + EXTRA_CLICK_WINDOW_MS;
    expect(click(button)).toBe(true);
    expect(clicks).toBe(2);
    stop();
  });

  it('drops a second primary pointerdown within 500 ms and suppresses dblclick', () => {
    let time = 500;
    const stop = installExtraClickGuard(document, () => time);
    const button = document.createElement('button');
    document.body.append(button);
    let downs = 0;
    button.addEventListener('pointerdown', () => {
      downs += 1;
    });

    expect(pointerDown(button, 1)).toBe(true);
    time = 700;
    expect(pointerDown(button, 2)).toBe(false);
    expect(dblClick(button)).toBe(false);
    time = 1000;
    expect(pointerDown(button, 3)).toBe(true);
    expect(downs).toBe(2);
    stop();
  });

  it('lets keyboard-synthesized clicks (detail 0) through', () => {
    const time = 100;
    const stop = installExtraClickGuard(document, () => time);
    const button = document.createElement('button');
    document.body.append(button);
    expect(click(button, 0)).toBe(true);
    expect(click(button, 0)).toBe(true);
    stop();
  });

  it('exempts any activity frame marked data-extra-clicks-exempt="true"', () => {
    const time = 100;
    const stop = installExtraClickGuard(document, () => time);
    const screen = document.createElement('div');
    screen.dataset.activity = 'any-typing-or-double-click-game';
    screen.dataset.extraClicksExempt = 'true';
    const button = document.createElement('button');
    screen.append(button);
    document.body.append(screen);

    expect(click(button)).toBe(true);
    expect(click(button)).toBe(true);
    expect(dblClick(button)).toBe(true);
    expect(pointerDown(button)).toBe(true);
    expect(pointerDown(button)).toBe(true);
    stop();
  });

  it('exempts calculator keys and the open parent corner (including portaled dialogs)', () => {
    const time = 100;
    const stop = installExtraClickGuard(document, () => time);
    const calcKey = document.createElement('button');
    calcKey.dataset.calculatorKey = '1';
    document.body.append(calcKey);
    expect(click(calcKey)).toBe(true);
    expect(click(calcKey)).toBe(true);

    const parent = document.createElement('main');
    parent.className = 'wk-parent';
    const dialogButton = document.createElement('button');
    document.body.append(parent, dialogButton);
    expect(click(dialogButton)).toBe(true);
    expect(click(dialogButton)).toBe(true);
    stop();
  });
});
