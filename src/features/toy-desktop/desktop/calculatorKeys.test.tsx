// @vitest-environment jsdom
import { asLookBand } from '../../../core/bands.ts';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDesktop } from '../model/build.ts';
import { fakeLessonKit } from '../lessons/harness/fakeLessonKit.ts';
import { LessonDesktop } from '../lessons/harness/LessonDesktop.tsx';

const desktop = buildDesktop({ windows: [{ app: 'calculator' }] });

function show() {
  const view = render(
    <LessonDesktop
      level={{ desktop }}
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
  return { get, display: () => get('[data-calculator-display]').textContent };
}

/** A click on a key, as a mouse or finger makes it: the button takes the keyboard first. */
function tap(button: HTMLElement): void {
  button.focus();
  fireEvent.click(button, { detail: 1 });
}

/** A key press where the keyboard is, as the browser sends it. */
function press(key: string): void {
  fireEvent.keyDown(document.activeElement ?? document.body, { key });
}

describe('the calculator and the keyboard', () => {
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

  it('takes Enter as equals after the keys were clicked', () => {
    const { get, display } = show();
    for (const face of ['5', '+', '3']) tap(get(`[data-calculator-key="${face}"]`));
    press('Enter');
    expect(display()).toBe('8');
  });

  it('leaves Enter to the key a child moved to with the keyboard', () => {
    const { get, display } = show();
    const seven = get('[data-calculator-key="7"]');
    seven.focus();
    // A click made by the keyboard has no press count.
    fireEvent.click(seven, { detail: 0 });
    expect(document.activeElement).toBe(seven);
    expect(display()).toBe('7');
  });
});
