import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import type { DesktopParts, HighlightTarget } from '../../desktop/parts.ts';
import type { DesktopAction, Transition } from '../../model/desktop.ts';
import { isFaultFixed, type Fault } from '../../model/faults.ts';
import { hasEvent } from '../../model/goals.ts';
import { findWindow, type DesktopState } from '../../model/state.ts';
import { appIconHint } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { FixItLevel } from './level.ts';
import { strings } from './strings.ts';

export function faultInstruction(fault: Fault): SpokenHandle {
  switch (fault.kind) {
    case 'sound-muted':
      return strings.soundOff;
    case 'window-minimized':
      return strings.minimized;
    case 'window-behind':
      return strings.behind;
    case 'window-off-side':
    case 'wrong-app-in-front':
      return strings.offSide;
    case 'app-frozen':
      return strings.frozen;
    case 'battery-low':
      return strings.battery;
    default:
      return fault satisfies never;
  }
}

export function faultProblem(fault: Fault, state: DesktopState): SpokenHandle {
  switch (fault.kind) {
    case 'sound-muted':
      return strings.soundProblem;
    case 'window-minimized':
      return findWindow(state, fault.windowId)?.app.kind === 'notepad'
        ? strings.minimizedNoteProblem
        : strings.minimizedProblem;
    case 'window-behind':
      return strings.behindProblem;
    case 'window-off-side':
    case 'wrong-app-in-front':
      return strings.offSideProblem;
    case 'app-frozen':
      return strings.frozenProblem;
    case 'battery-low':
      return strings.batteryProblem;
    default:
      return fault satisfies never;
  }
}

function hintFor(fault: Fault, state: DesktopState, parts?: DesktopParts): HighlightTarget | null {
  switch (fault.kind) {
    case 'sound-muted':
      return { kind: 'key', key: 'system-sound' };
    case 'battery-low':
      return { kind: 'key', key: 'plug-charger' };
    case 'app-frozen':
      return findWindow(state, fault.windowId) !== undefined
        ? { kind: 'window-control', windowId: fault.windowId, control: 'close' }
        : appIconHint(state, parts, fault.app);
    case 'window-off-side':
      return { kind: 'title-bar', windowId: fault.windowId };
    case 'window-minimized':
    case 'window-behind':
    case 'wrong-app-in-front':
      return { kind: 'task', windowId: fault.windowId };
    default:
      return fault satisfies never;
  }
}

/** A try that does not fix the problem, for the step's fault. */
function isWrongTry(fault: Fault, { events }: Transition, action: DesktopAction): boolean {
  switch (fault.kind) {
    case 'sound-muted':
    case 'battery-low':
      // Putting a window away does not fix sound or power.
      return hasEvent(events, 'window-minimized');
    case 'app-frozen':
      return hasEvent(events, 'window-minimized');
    case 'window-off-side':
      // A carry keeps the whole window inside the desktop, so any move of it is the fix.
      return false;
    case 'window-minimized':
    case 'window-behind':
    case 'wrong-app-in-front':
      // Choosing another window in the task strip, or putting the front window away. Choosing the
      // hidden window itself fixes it, and a fix is never a try. The hidden window is never in
      // front, so it is never the one put away.
      return action.type === 'activate-window' || hasEvent(events, 'window-minimized');
    default:
      return fault satisfies never;
  }
}

/** A fault can be fixed if its target window still exists (unless closing it is the fix). */
function stillPossible(fault: Fault, state: DesktopState): boolean {
  if (fault.kind === 'sound-muted' || fault.kind === 'battery-low' || fault.kind === 'app-frozen') return true;
  return findWindow(state, fault.windowId) !== undefined;
}

/** One step per problem, each with its own instruction, done when the problem is fixed any way. */
export function fixSteps(
  { faults, problemOnly, parts, desktop }: FixItLevel,
  solvedOffSide?: ReadonlySet<string>,
): LessonStep[] {
  return faults.map((fault) => {
    const direct = faultInstruction(fault);
    return {
      instruction: problemOnly ? faultProblem(fault, desktop) : direct,
      ...(problemOnly ? { hintInstruction: direct } : {}),
      done: (state, events) => {
        if (fault.kind === 'window-off-side') {
          if (solvedOffSide?.has(fault.windowId) === true) return true;
          return (
            isFaultFixed(state, fault) &&
            (hasEvent(events, 'window-moved', (event) => event.windowId === fault.windowId) ||
              hasEvent(events, 'window-maximized', (event) => event.windowId === fault.windowId))
          );
        }
        return isFaultFixed(state, fault);
      },
      possible: (state) => stillPossible(fault, state),
      wrong: (transition, action) => !isFaultFixed(transition.state, fault) && isWrongTry(fault, transition, action),
      nudge: feedback.lookAgain,
      hint: (state) => hintFor(fault, state, parts),
    };
  });
}
