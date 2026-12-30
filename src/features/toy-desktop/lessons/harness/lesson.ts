/**
 * The pure half of the lesson harness: what a lesson level holds and what a step is. Level files
 * import from here; it has no React, so Playwright can load a lesson's level.ts.
 */
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { DesktopAction, Transition } from '../../model/desktop.ts';
import type { DesktopEvent } from '../../model/events.ts';
import { MIN_DESKTOP_SIZE, type Size } from '../../model/geometry.ts';
import type { DesktopState } from '../../model/state.ts';
import type { TextClipboard } from '../../model/textEditor.ts';
import type { DesktopParts, HighlightTarget } from '../../desktop/parts.ts';

/**
 * The desktop size every lesson builds with. Every screen shows at least this much of the
 * desktop, so a window placed inside it is always fully in view.
 */
export const LESSON_DESKTOP_SIZE: Size = MIN_DESKTOP_SIZE;

/** What every lesson level holds. A lesson adds its own fields, such as the app to open. */
export interface LessonLevel {
  /** The starting desktop, from `buildDesktop({ size: LESSON_DESKTOP_SIZE, ... })`. */
  readonly desktop: DesktopState;
  /** The parts of the desktop on screen. Show only what the goal needs. */
  readonly parts?: DesktopParts;
}

/** One small task inside a round. Most lessons have one or two. */
export interface LessonStep {
  /**
   * What the child hears for this step. The replay control says it again. Leave it out on the
   * first step to keep the definition's main instruction.
   */
  readonly instruction?: SpokenHandle | readonly SpokenHandle[] | undefined;
  /**
   * True when the step is done. Called after every action with the new state and its events, and
   * with no events when the step starts, so a step the child already did on the way is not asked
   * for again. A check that needs an event is never done at the start.
   */
  readonly done: (
    state: DesktopState,
    events: readonly DesktopEvent[],
    memory?: Readonly<Record<string, string>>,
  ) => boolean;
  /**
   * Optional values captured from transitions while on this step, stored immutably on
   * `StepProgress.memory` so later steps (and BFS dead-end searches) keep exact node IDs without
   * mutating closures.
   */
  readonly remember?: (
    events: readonly DesktopEvent[],
    state: DesktopState,
    memory?: Readonly<Record<string, string>>,
  ) => Readonly<Record<string, string>> | null;
  /**
   * When `possible` returns false, optionally jump back to an earlier step index while keeping the
   * child's current desktop state instead of rewinding the desktop to `progress.start`.
   */
  readonly backToStep?: (state: DesktopState, memory?: Readonly<Record<string, string>>) => number | null;
  /**
   * True when an action is a wrong try for this step, such as opening another app. A wrong try
   * gets the kit's neutral nudge and counts toward a hint. Leave it out when nothing is wrong.
   */
  readonly wrong?: ((transition: Transition, action: DesktopAction) => boolean) | undefined;
  /**
   * False when the child took away something the step needs and nothing on screen brings it
   * back, such as the number to copy. The harness then puts the desktop back as it was when the
   * step began and says the step again. No try is counted. Leave it out when any desktop the
   * child can reach still lets them finish the step.
   */
  readonly possible?: (
    state: DesktopState,
    clipboard: TextClipboard,
    memory?: Readonly<Record<string, string>>,
  ) => boolean;
  /** The control to point at after a couple of wrong tries. Counted as a hint. */
  readonly hint?: (state: DesktopState, memory?: Readonly<Record<string, string>>) => HighlightTarget | null;
  /**
   * Spoken and shown when a hint fires, after two wrong tries or 20 still seconds. Lets top levels
   * give only the goal at first and bring the step line back as the hint.
   */
  readonly hintInstruction?: SpokenHandle | readonly SpokenHandle[] | undefined;
  /** What a wrong try says. Defaults to "Try another one.", which suits a choice among things. */
  readonly nudge?: SpokenHandle | ((action: DesktopAction) => SpokenHandle);
}
