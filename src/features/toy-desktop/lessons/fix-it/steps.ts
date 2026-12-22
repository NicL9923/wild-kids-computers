import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import type { DesktopAction, Transition } from '../../model/desktop.ts';
import { isFaultFixed, type Fault } from '../../model/faults.ts';
import { hasEvent } from '../../model/goals.ts';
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
    default:
      return fault satisfies never;
  }
}

function hintFor(fault: Fault): HighlightTarget {
  switch (fault.kind) {
    case 'sound-muted':
      return { kind: 'key', key: 'system-sound' };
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
      // Putting a window away does not bring the sound back.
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

/** One step per problem, each with its own instruction, done when the problem is fixed any way. */
export function fixSteps({ faults }: FixItLevel): LessonStep[] {
  return faults.map((fault) => ({
    instruction: faultInstruction(fault),
    done: (state) => isFaultFixed(state, fault),
    wrong: (transition, action) => !isFaultFixed(transition.state, fault) && isWrongTry(fault, transition, action),
    nudge: feedback.lookAgain,
    hint: () => hintFor(fault),
  }));
}
