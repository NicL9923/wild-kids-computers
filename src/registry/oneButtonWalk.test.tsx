// @vitest-environment jsdom
import { createElement, type ComponentType } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityProps } from '../activityShell/kit.ts';
import { createFakeKit } from '../activityShell/testing/fakeKit.ts';
import { installOneButtonScanner } from '../app/one-button/scanner.ts';
import { supportsOneButtonPlay } from '../core/activityKit/inputAccess.ts';
import { asContentBand, asLookBand } from '../core/bands.ts';
import { allActivityModules } from './activities.ts';

function isActivityComponent(value: unknown): value is ComponentType<ActivityProps<unknown>> {
  return typeof value === 'function';
}

function assertPostPressScanState(id: string, stage: Element): void {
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
  if (lit === null) throw new Error(`${id}: nothing lit after press`);
  advanceUntil((el) => el.getAttribute('data-control') === 'exit');
}

function isEditable(element: Element | null): boolean {
  return element !== null && element.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

function advanceUntil(matcher: (el: Element) => boolean, intervalMs = 1200, maxSteps = 80): Element {
  for (let i = 0; i < maxSteps; i += 1) {
    const lit = document.querySelector('[data-scan-current="true"]');
    if (lit !== null && matcher(lit)) return lit;
    act(() => {
      vi.advanceTimersByTime(intervalMs);
    });
  }
  throw new Error('Scanner never reached matching control');
}

const supported = allActivityModules.filter((module) => supportsOneButtonPlay(module.definition));
const excluded = allActivityModules.filter((module) => !supportsOneButtonPlay(module.definition));

describe('One-button play walk across every activity in the registry', () => {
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

  it('leaves out only activities that one button cannot play', () => {
    // Every excluded activity must fail one of inputAccess.ts's explicit checks.
    for (const module of excluded) {
      const def = module.definition;
      const explicitOff = def.oneButtonPlay === false;
      const isFree = def.kind === 'free';
      const hasUnsupportedInput = def.inputs.some((input) =>
        ['pointer-move', 'drag', 'double-click', 'right-click', 'scroll', 'zoom', 'text-entry'].includes(input),
      );
      const keyboardOnly = def.inputs.every((input) => input === 'keyboard');
      const noClick = !def.inputs.includes('click');
      expect(
        explicitOff || isFree || hasUnsupportedInput || keyboardOnly || noClick,
        `Unexpectedly excluded: ${def.id}`,
      ).toBe(true);
    }
    expect(supported.length).toBeGreaterThan(0);
  });

  it.each(supported.map((module) => [module.definition.id, module] as const))(
    '%s lights a control, answers the first press, never traps focus in text, and keeps Exit reachable',
    async (_id, module) => {
      const def = module.definition;
      if (def.kind !== 'rounds') {
        throw new Error(`Expected supported activity ${def.id} to be rounds or add a sequence runner here`);
      }
      const band = def.bands[0];
      if (band === undefined) throw new Error(`Missing band for ${def.id}`);
      const range = def.difficulty[band];
      const difficulty = range?.min ?? 1;
      const level = def.generateLevel(1, difficulty, asContentBand(band), asLookBand(band));
      const loaded = await def.load();
      if (!isActivityComponent(loaded.default)) throw new Error(`Expected component for ${def.id}`);
      const fake = createFakeKit();

      render(
        <div className='wk-activity-screen' data-activity={def.id} data-one-button='true'>
          <button type='button' data-control='exit'>
            Go back
          </button>
          <button type='button' data-control='replay'>
            Hear it again
          </button>
          <button type='button' data-control='mute'>
            Sound off
          </button>
          <div className='wk-activity-stage'>
            {createElement(loaded.default, { level, band: asLookBand(band), kit: fake.kit, round: 0 })}
          </div>
        </div>,
      );

      // Flush mount effects and initial instruction calls.
      await act(async () => {
        vi.advanceTimersByTime(0);
        await Promise.resolve();
      });

      const stop = installOneButtonScanner(document, { intervalMs: 1200 });
      try {
        act(() => {
          vi.runOnlyPendingTimers();
        });

        const initialLit = document.querySelector('[data-scan-current="true"]');
        expect(initialLit, `${def.id}: nothing lit at start`).not.toBeNull();
        expect(initialLit?.getAttribute('data-control'), `${def.id}: Exit should light first`).toBe('exit');

        // Reach the first control inside the activity stage.
        const stage = document.querySelector('.wk-activity-stage');
        if (stage === null) throw new Error(`${def.id}: missing stage`);
        const firstActivityControl = advanceUntil((el) => stage.contains(el));

        const callsBefore = fake.calls.length;
        const htmlBefore = stage.innerHTML;
        const activeBefore = document.activeElement;

        await act(async () => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
          await Promise.resolve();
        });
        await act(async () => {
          vi.advanceTimersByTime(0);
          await Promise.resolve();
        });

        expect(isEditable(document.activeElement), `${def.id}: text field stole focus`).toBe(false);

        const domChanged = stage.innerHTML !== htmlBefore || document.activeElement !== activeBefore;
        const kitResponded = fake.calls.length > callsBefore;
        expect(
          domChanged || kitResponded,
          `${def.id}: press on ${firstActivityControl.tagName} "${firstActivityControl.textContent?.trim()}" was ignored`,
        ).toBe(true);

        assertPostPressScanState(def.id, stage);
      } finally {
        stop();
        cleanup();
      }
    },
  );
});
