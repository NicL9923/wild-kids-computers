/**
 * How a lesson's steps move on after each action. `LessonDesktop` and `playSteps` both use it, so
 * a test that plays steps without React walks them exactly as the screen does.
 */
import type { DesktopAction, Transition } from '../../model/desktop.ts';
import type { DesktopState } from '../../model/state.ts';
import type { TextClipboard } from '../../model/textEditor.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import type { LessonStep } from './lesson.ts';

/** Wrong tries in one step before the harness points at the answer. */
export const HINT_AFTER_TRIES = 2;

export interface StepProgress {
  /** The index of the step the child is on. Equal to the step count once the round is done. */
  readonly step: number;
  /** Wrong tries in this step. */
  readonly tries: number;
  /** True once this step has pointed at the answer. It points once. */
  readonly hinted: boolean;
  /** The desktop as this step began, put back when the step stops being possible. */
  readonly start: DesktopState;
  /** The desktop the round began with. */
  readonly round: DesktopState;
  /** Immutable cross-step values captured by `LessonStep.remember` (such as downloaded node IDs). */
  readonly memory?: Readonly<Record<string, string>>;
}

export type StepResult =
  /**
   * The step is done, and any later step that already holds. The round is over when `step` is the
   * step count. `putBack` is true when the next step could not be done on this desktop, such as
   * after the child undid what it undoes: the desktop goes to `progress.start` instead.
   */
  | { readonly kind: 'done'; readonly progress: StepProgress; readonly putBack: boolean }
  /** A wrong try. `hint` is the control to point at when this try is the one that earns a hint. */
  | {
      readonly kind: 'wrong';
      readonly progress: StepProgress;
      readonly hint: HighlightTarget | null;
      /** True on the try that first triggers the step's hint (a ring or hint wording). */
      readonly earnedHint: boolean;
    }
  /** The child took away what the step needs. The desktop goes back to `progress.start`. */
  | { readonly kind: 'restore'; readonly progress: StepProgress }
  /** Nothing that counts. */
  | { readonly kind: 'none'; readonly progress: StepProgress };

/** The first step from `from` on that is not done already, or the step count when all are. */
function firstOpenStep(
  steps: readonly LessonStep[],
  from: number,
  state: DesktopState,
  memory?: Readonly<Record<string, string>>,
): number {
  let index = from;
  while (index < steps.length && steps[index]?.done(state, [], memory) === true) index += 1;
  return index;
}

/** Where a round starts: the first step, on the starting desktop. */
export function startSteps(desktop: DesktopState): StepProgress {
  return { step: 0, tries: 0, hinted: false, start: desktop, round: desktop };
}

/** True when the desktop on screen goes back to `progress.start` instead of the action's own. */
export function putsBack(result: StepResult): boolean {
  return result.kind === 'restore' || (result.kind === 'done' && result.putBack);
}

/** What one action means for the round. */
export function stepAfter(
  steps: readonly LessonStep[],
  progress: StepProgress,
  transition: Transition,
  action: DesktopAction,
  clipboard: TextClipboard,
): StepResult {
  const current = steps[progress.step];
  // After the last step there is no current step, so nothing the child does counts.
  if (current === undefined) return { kind: 'none', progress };
  const { state } = transition;
  const captured = current.remember?.(transition.events, state, progress.memory) ?? null;
  const memory = captured === null ? progress.memory : { ...progress.memory, ...captured };
  const withMemory = (next: StepProgress): StepProgress => (memory === undefined ? next : { ...next, memory });
  if (current.done(state, transition.events, memory)) {
    const step = firstOpenStep(steps, progress.step + 1, state, memory);
    const putBack = steps[step]?.possible?.(state, clipboard, memory) === false;
    const start = putBack ? progress.round : state;
    return {
      kind: 'done',
      putBack,
      progress: withMemory({ step, tries: 0, hinted: false, start, round: progress.round }),
    };
  }
  if (current.possible?.(state, clipboard, memory) === false) {
    const back = current.backToStep?.(state, memory) ?? null;
    if (back !== null) {
      return {
        kind: 'restore',
        progress: withMemory({ step: back, tries: 0, hinted: false, start: state, round: progress.round }),
      };
    }
    // The desktop goes back to where this step began, so what it has captured since is gone too.
    return { kind: 'restore', progress };
  }
  if (current.wrong?.(transition, action) !== true) return { kind: 'none', progress: withMemory(progress) };
  const tries = progress.tries + 1;
  const earns = tries >= HINT_AFTER_TRIES && !progress.hinted;
  const target = earns ? (current.hint?.(state, memory) ?? null) : null;
  const earnedHint = earns && (target !== null || current.hintInstruction !== undefined);
  return {
    kind: 'wrong',
    progress: withMemory({ ...progress, tries, hinted: progress.hinted || earnedHint }),
    hint: target,
    earnedHint,
  };
}
