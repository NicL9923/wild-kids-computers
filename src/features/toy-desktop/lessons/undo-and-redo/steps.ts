import type { OsFamily } from '../../../../core/platform/bridge.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import { hasDialog } from '../../model/desktop.ts';
import { hasEvent } from '../../model/goals.ts';
import { findWindow, type DesktopState } from '../../model/state.ts';
import { bringForward } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { Route, UndoRedoLevel } from './level.ts';
import { strings } from './strings.ts';

type Say = 'undoWord' | 'undoDot' | 'undoDotNext' | 'redo';

const SAY: Readonly<Record<Say, Readonly<Record<'menu' | OsFamily, SpokenHandle>>>> = {
  undoWord: {
    menu: strings.undoWord,
    windows: strings.undoWordCtrl,
    linux: strings.undoWordCtrl,
    mac: strings.undoWordCmd,
  },
  undoDot: { menu: strings.undoDot, windows: strings.undoDotCtrl, linux: strings.undoDotCtrl, mac: strings.undoDotCmd },
  undoDotNext: {
    menu: strings.undoDotNext,
    windows: strings.undoDotNextCtrl,
    linux: strings.undoDotNextCtrl,
    mac: strings.undoDotNextCmd,
  },
  redo: { menu: strings.redo, windows: strings.redoWin, linux: strings.redoCtrl, mac: strings.redoCmd },
};

const SAY_TOUCH: Readonly<Record<Say, Readonly<Record<'menu' | OsFamily, SpokenHandle>>>> = {
  undoWord: {
    menu: strings.undoWordTouch,
    windows: strings.undoWordCtrlTouch,
    linux: strings.undoWordCtrlTouch,
    mac: strings.undoWordCmdTouch,
  },
  undoDot: {
    menu: strings.undoDotTouch,
    windows: strings.undoDotCtrlTouch,
    linux: strings.undoDotCtrlTouch,
    mac: strings.undoDotCmdTouch,
  },
  undoDotNext: {
    menu: strings.undoDotNextTouch,
    windows: strings.undoDotNextCtrlTouch,
    linux: strings.undoDotNextCtrlTouch,
    mac: strings.undoDotNextCmdTouch,
  },
  redo: {
    menu: strings.redoTouch,
    windows: strings.redoWinTouch,
    linux: strings.redoCtrlTouch,
    mac: strings.redoCmdTouch,
  },
};

/** What the child hears for a step: the menu route, or the shortcut with this computer's modifier. */
export function undoRedoSay(say: Say, route: Route, os: OsFamily, touch = false): SpokenHandle {
  return (touch ? SAY_TOUCH : SAY)[say][route === 'menu' ? 'menu' : os];
}

/** Undo or redo in the other window is another try. */
const elsewhere =
  (windowId: string): LessonStep['wrong'] =>
  ({ events }) =>
    hasEvent(events, 'undone', (event) => event.windowId !== windowId) ||
    hasEvent(events, 'redone', (event) => event.windowId !== windowId);

// A new change empties Redo, and New empties Undo. With nothing to take back or bring back,
// the step starts over with its change there again.
const canStill = (state: DesktopState, windowId: string, history: 'undo' | 'redo'): boolean => {
  const app = findWindow(state, windowId)?.app;
  if (app?.kind === 'notepad') return app.editor[history].length > 0;
  return app?.kind === 'music-box' && app[history].length > 0;
};

/** True when this window took the change back or brought it back, not a name box in its dialog. */
const tookEffect = (
  state: DesktopState,
  events: Parameters<LessonStep['done']>[1],
  type: 'undone' | 'redone',
  windowId: string,
) => {
  const app = findWindow(state, windowId)?.app;
  return app !== undefined && !hasDialog(app) && hasEvent(events, type, (event) => event.windowId === windowId);
};

/**
 * Undo then redo in each app of the round, in order. Each step is done by the event from the
 * right window, whether the child used the menu or the keys.
 */
export function undoRedoSteps(
  { apps, route, windows, goalOnly, parts }: UndoRedoLevel,
  os: OsFamily,
  touch = false,
): LessonStep[] {
  const say = (which: Say) => undoRedoSay(which, route, os, touch);
  const pointIn =
    (windowId: string, command: 'undo' | 'redo') =>
    (state: DesktopState): HighlightTarget =>
      bringForward(state, parts, windowId) ??
      (route === 'menu' ? { kind: 'menu', menu: 'edit' } : { kind: 'shortcut', command });
  const ordered = apps.flatMap((app, index): LessonStep[] => {
    const windowId = windows[app];
    if (windowId === undefined) throw new Error(`undo-and-redo: no window for ${app}`);
    const undo: Say = app === 'notepad' ? 'undoWord' : index === 0 ? 'undoDot' : 'undoDotNext';
    return [
      {
        instruction: say(undo),
        done: (state, events) => tookEffect(state, events, 'undone', windowId),
        wrong: elsewhere(windowId),
        possible: (state) => canStill(state, windowId, 'undo'),
        hint: pointIn(windowId, 'undo'),
      },
      {
        instruction: say('redo'),
        done: (state, events) => tookEffect(state, events, 'redone', windowId),
        wrong: elsewhere(windowId),
        possible: (state) => canStill(state, windowId, 'redo'),
        hint: pointIn(windowId, 'redo'),
      },
    ];
  });
  if (!goalOnly) return ordered;
  const goal = apps.length > 1 ? strings.goalBoth : strings.goalDot;
  return ordered.map((step, index) => ({
    ...step,
    instruction: index === 0 ? goal : undefined,
    hintInstruction: step.instruction,
  }));
}
