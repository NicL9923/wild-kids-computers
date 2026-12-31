// @vitest-environment jsdom
/**
 * Every step of every lesson can point at something the child can use. A curious child plays each
 * lesson at random, and at each desktop reached the current step's hint is drawn on the real
 * screen. A hint that lights nothing, or lights a control that cannot act, fails.
 */
import { asLookBand } from '../../../../core/bands.ts';
import { cleanup, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createToyClipboard } from '../../../../app/inputGuards.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { withDefaults, type DesktopParts, type HighlightTarget } from '../../desktop/parts.ts';
import { ToyDesktop } from '../../desktop/ToyDesktop.tsx';
import { desktopEnv, useDesktop } from '../../desktop/useDesktop.ts';
import { hasDialog, reduce } from '../../model/desktop.ts';
import type { DesktopState } from '../../model/state.ts';
import { childActions, type Screen } from './childActions.ts';
import { fakeLessonKit } from './fakeLessonKit.ts';
import { LESSONS, rounds } from './lessonCases.ts';
import { putsBack, startSteps, stepAfter } from './stepWalk.ts';

const SEEDS = [1, 2];
const WALK = 28;

/**
 * The screen as the lesson draws it for a desktop reached mid-round, with the hint lit. It
 * starts on the round's first desktop, so windows the child opened since have their close button.
 */
function HintScreen({
  start,
  state,
  parts,
  highlight,
}: {
  readonly start: DesktopState;
  readonly state: DesktopState;
  readonly parts: DesktopParts | undefined;
  readonly highlight: HighlightTarget;
}) {
  const desktop = useDesktop(() => start, asLookBand('band-6-8'));
  const { replace } = desktop;
  useLayoutEffect(() => replace(state), [replace, state]);
  return (
    <ToyDesktop
      desktop={desktop}
      kit={fakeLessonKit().kit}
      band={asLookBand('band-6-8')}
      parts={parts}
      highlight={highlight}
    />
  );
}

/** Why the lit hint cannot be used on this desktop, or null when it can. */
function problemWith(state: DesktopState, container: HTMLElement, highlight: HighlightTarget): string | null {
  const lit = [...container.querySelectorAll<HTMLElement>('[data-highlight="true"]')];
  if (lit.length === 0) return 'lights nothing';
  if (lit.every((element) => element.closest(':disabled, [inert]') !== null)) return 'lights a dead control';
  const front = state.windows.find((window) => window.id === state.focusedWindowId);
  if ((highlight.kind === 'menu' || highlight.kind === 'command') && front !== undefined && hasDialog(front.app)) {
    return 'points past an open dialog';
  }
  // A window that fills the screen hides the desktop icons and every window behind it.
  const full = state.windows.findLast((window) => window.maximized && !window.minimized);
  if (full === undefined) return null;
  if (highlight.kind === 'icon') return 'points at an icon under a full screen window';
  if (!('windowId' in highlight) || highlight.kind === 'task') return null;
  const order = state.windows.map((window) => window.id);
  return order.indexOf(highlight.windowId) < order.indexOf(full.id)
    ? 'points at a window under a full screen window'
    : null;
}

describe('toy desktop lesson hints', () => {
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

  it.each(LESSONS.map((each) => [each.definition.id, each] as const))(
    '%s always has a control to point at',
    (_id, lessonCase) => {
      const failures = new Map<string, string>();
      for (const { band, difficulty, seed } of rounds(lessonCase.definition, SEEDS)) {
        const { level, steps, told } = lessonCase.round(seed, difficulty, band);
        const screen: Screen = {
          parts: withDefaults(level.parts),
          firstOpened: level.desktop.nextWindowId,
          told,
          marks: [],
          named: new Set(Object.keys(level.desktop.fs.nodes)),
          startParents: Object.fromEntries(
            Object.values(level.desktop.fs.nodes).map((node) => [node.id, node.parentId]),
          ),
          mode: 'play',
        };
        const random = createRandom(seed * 104_729 + difficulty);
        const pick = (low: number, high: number) => random.int(low, high);
        let state = level.desktop;
        let progress = startSteps(state);
        const clipboard = createToyClipboard();
        const drawn = new Set<string>();
        for (let count = 0; count <= WALK; count += 1) {
          const step = steps[progress.step];
          if (step === undefined) break;
          const hint = step.hint?.(state) ?? null;
          const where = `step ${String(progress.step)}`;
          const signature = JSON.stringify([
            progress.step,
            hint,
            state.windows.map((window) => [
              window.id,
              window.minimized,
              window.maximized,
              window.app.kind,
              'folderId' in window.app ? window.app.folderId : null,
              'dialog' in window.app && window.app.dialog !== null,
              'rename' in window.app && window.app.rename !== null,
              'search' in window.app ? window.app.search.text : null,
            ]),
          ]);
          if (hint === null) {
            failures.set(`${where}: no hint`, `${band} difficulty ${String(difficulty)} seed ${String(seed)}`);
          } else if (!drawn.has(signature)) {
            drawn.add(signature);
            const view = render(
              <HintScreen start={level.desktop} state={state} parts={level.parts} highlight={hint} />,
            );
            const problem = problemWith(state, view.container, hint);
            if (problem !== null) {
              failures.set(
                `${where}: ${problem} (${JSON.stringify(hint)})`,
                `${band} difficulty ${String(difficulty)} seed ${String(seed)}`,
              );
            }
            view.unmount();
          }
          const actions = childActions(state, screen, clipboard, pick);
          const action = random.pick(actions);
          const transition = reduce(state, action, {
            clipboard,
            unsavedNotes: desktopEnv(asLookBand(band)).unsavedNotes,
          });
          const result = stepAfter(steps, progress, transition, action, clipboard);
          progress = result.progress;
          state = putsBack(result) ? result.progress.start : transition.state;
        }
      }
      expect(Object.fromEntries(failures)).toEqual({});
    },
    120_000,
  );
});
