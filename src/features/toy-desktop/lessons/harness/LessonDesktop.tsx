import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ActivityKit } from '../../../../activityShell/kit.ts';
import { toyClipboard } from '../../../../app/inputGuards.ts';
import type { LookBand } from '../../../../core/bands.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import { ToyDesktop } from '../../desktop/ToyDesktop.tsx';
import { useDesktop } from '../../desktop/useDesktop.ts';
import type { DesktopAction, Transition } from '../../model/desktop.ts';
import { hasEvent } from '../../model/goals.ts';
import type { DesktopState } from '../../model/state.ts';
import type { LessonLevel, LessonStep } from './lesson.ts';
import { startSteps, stepAfter } from './stepWalk.ts';
import { useStallHint } from './useStallHint.ts';

/** The pause after the last step, so the child sees the window close before the round ends. */
export const LESSON_DONE_PAUSE_MS = 1200;

/** The parts of the kit a lesson uses. Any lesson's kit fits. */
export type LessonKit = Pick<
  ActivityKit<unknown>,
  'scope' | 'play' | 'speak' | 'speakLabel' | 'pictures' | 'setInstruction' | 'feedback' | 'hint' | 'roundComplete'
>;

export interface LessonDesktopProps {
  readonly level: LessonLevel;
  readonly band: LookBand;
  readonly kit: LessonKit;
  /** The steps of one round, in order. The round completes when the last one is done. */
  readonly steps: readonly LessonStep[];
  /** Lesson marks on the desktop under the windows, such as a place to move a window to. */
  readonly backdrop?: (view: LessonView) => ReactNode;
  /** Called after the real viewport resizes the desktop, before checking step completion. */
  readonly onDesktopResize?: (
    prev: DesktopState,
    next: DesktopState,
    movedWindowIds: ReadonlySet<string>,
  ) => DesktopState;
  /** Called on every desktop transition before checking steps, so lessons can track cross-step state. */
  readonly onDesktopEvent?: (transition: Transition, action: DesktopAction, restored: boolean) => void;
  /** Changing this value re-runs `onDesktopResize` on the current state (e.g., OS or text-size change). */
  readonly layoutKey?: number;
}

/** What a lesson's backdrop draws from. */
export interface LessonView {
  /** CSS pixels per desktop unit. */
  readonly scale: number;
  readonly state: DesktopState;
  /** The index of the step the child is on. Equal to the step count once the round is done. */
  readonly step: number;
}

/**
 * Runs a toy desktop lesson: builds the desktop from the level, shows only the parts the level
 * asks for, checks each step after every action, says the next step's instruction, nudges a
 * wrong try, points at the answer after a couple of tries, and ends the round when the last step
 * is done.
 */
export function LessonDesktop({
  level,
  band,
  kit,
  steps,
  backdrop,
  onDesktopResize,
  onDesktopEvent,
  layoutKey,
}: LessonDesktopProps) {
  const desktop = useDesktop(() => level.desktop, band);
  const [step, setStep] = useState(0);
  const [highlight, setHighlight] = useState<HighlightTarget | null>(null);
  const progress = useRef(startSteps(level.desktop));
  const lastState = useRef(level.desktop);
  const movedWindowIds = useRef(new Set<string>());
  const live = useRef({ kit, steps, onDesktopResize, onDesktopEvent });
  useEffect(() => {
    live.current = { kit, steps, onDesktopResize, onDesktopEvent };
  });

  // The first step's own instruction replaces the definition's main one. Changing only device
  // wording (e.g. click to tap) updates replay without interrupting the voice.
  const currentStep = steps[step];
  const currentInstruction = currentStep?.instruction;
  const currentHintInstruction = currentStep?.hintInstruction;
  const firstInstruction = steps[0]?.instruction;
  const spokeFirst = useRef(false);
  const lastStep = useRef(0);
  const lastInstruction = useRef<SpokenHandle | readonly SpokenHandle[] | undefined>(undefined);
  const baseInstruction = useRef<SpokenHandle | readonly SpokenHandle[] | undefined>(firstInstruction);
  useEffect(() => {
    if (firstInstruction !== undefined && (step === 0 || baseInstruction.current === undefined)) {
      baseInstruction.current = firstInstruction;
    }
    if (!spokeFirst.current) {
      if (currentInstruction === undefined) return;
      spokeFirst.current = true;
      lastStep.current = step;
      lastInstruction.current = currentInstruction;
      baseInstruction.current = currentInstruction;
      kit.setInstruction(currentInstruction);
      return;
    }
    if (lastStep.current !== step) return;
    const next =
      progress.current.hinted && currentHintInstruction !== undefined ? currentHintInstruction : currentInstruction;
    if (next === undefined || lastInstruction.current === next) return;
    lastInstruction.current = next;
    if (!progress.current.hinted) baseInstruction.current = next;
    kit.setInstruction(next, { speak: false });
  }, [step, currentInstruction, currentHintInstruction, firstInstruction, kit]);

  const { listen, replace, current } = desktop;

  // A step the child has not finished in a while gets its hint, whatever they tried or did not.
  useStallHint(kit, step < steps.length ? step : null, () => {
    if (progress.current.hinted) return;
    const stepNow = steps[step];
    const target = stepNow?.hint?.(current(), progress.current.memory) ?? null;
    const hintLine = stepNow?.hintInstruction;
    if (target === null && hintLine === undefined) return;
    progress.current = { ...progress.current, hinted: true };
    if (target !== null) setHighlight(target);
    if (hintLine !== undefined) {
      kit.hint();
      lastInstruction.current = hintLine;
      kit.setInstruction(hintLine);
    } else {
      kit.hint(feedback.hereItIs);
    }
  });

  useEffect(
    () =>
      listen((transition, action) => {
        const { kit: kitNow, steps: stepsNow, onDesktopResize: onResize, onDesktopEvent: onEvent } = live.current;
        const prevState = lastState.current;
        let currentTransition = transition;
        if (
          onResize !== undefined &&
          (action.type === 'set-desktop-size' || hasEvent(transition.events, 'window-restored'))
        ) {
          const base = action.type === 'set-desktop-size' ? prevState : transition.state;
          const adjusted = onResize(base, transition.state, movedWindowIds.current);
          if (adjusted !== transition.state) {
            replace(adjusted);
            currentTransition = { ...transition, state: adjusted };
          }
        }
        for (const event of currentTransition.events) {
          if (event.type === 'window-moved' || event.type === 'window-maximized') {
            movedWindowIds.current.add(event.windowId);
          }
        }
        onEvent?.(currentTransition, action, false);
        const wasHinted = progress.current.hinted;
        const result = stepAfter(stepsNow, progress.current, currentTransition, action, toyClipboard);
        const before = stepsNow[progress.current.step];
        progress.current = result.progress;
        const restored = result.kind === 'restore' || (result.kind === 'done' && result.putBack);
        let restoredState = result.progress.start;
        if (restored) {
          movedWindowIds.current.clear();
          if (onResize !== undefined) {
            restoredState = onResize(restoredState, restoredState, movedWindowIds.current);
          }
          progress.current = { ...result.progress, start: restoredState };
          onEvent?.({ ...currentTransition, state: restoredState, events: [] }, action, true);
          lastState.current = restoredState;
        } else {
          lastState.current = currentTransition.state;
        }
        switch (result.kind) {
          case 'done': {
            lastStep.current = result.progress.step;
            setStep(result.progress.step);
            setHighlight(null);
            const following = stepsNow[result.progress.step];
            if (result.putBack) replace(restoredState);
            if (following === undefined) {
              kitNow.feedback.correct({ say: feedback.youDidIt });
              kitNow.scope.setTimeout(() => kitNow.roundComplete(), LESSON_DONE_PAUSE_MS);
            } else {
              kitNow.feedback.correct();
              if (following.instruction !== undefined) {
                spokeFirst.current = true;
                baseInstruction.current = following.instruction;
                lastInstruction.current = following.instruction;
                kitNow.setInstruction(following.instruction);
              } else if (wasHinted && before?.hintInstruction !== undefined && baseInstruction.current !== undefined) {
                spokeFirst.current = true;
                lastInstruction.current = baseInstruction.current;
                kitNow.setInstruction(baseInstruction.current, { speak: false });
              }
            }
            return;
          }
          case 'restore': {
            // What the step needs is back (or we stepped back to an earlier step), and the child hears it again. Nothing counts.
            const targetStep = stepsNow[result.progress.step];
            lastStep.current = result.progress.step;
            setStep(result.progress.step);
            replace(restoredState);
            if (result.progress.hinted) {
              setHighlight(targetStep?.hint?.(restoredState, result.progress.memory) ?? null);
            } else {
              setHighlight(null);
            }
            if (targetStep?.hintInstruction !== undefined && result.progress.hinted) {
              lastInstruction.current = targetStep.hintInstruction;
              kitNow.setInstruction(targetStep.hintInstruction);
            } else if (targetStep?.instruction !== undefined) {
              lastInstruction.current = targetStep.instruction;
              kitNow.setInstruction(targetStep.instruction);
            }
            return;
          }
          case 'wrong': {
            const nudge = typeof before?.nudge === 'function' ? before.nudge(action) : before?.nudge;
            kitNow.feedback.wrong({ say: nudge ?? feedback.tryAnother });
            if (result.earnedHint) {
              if (result.hint !== null) setHighlight(result.hint);
              if (before?.hintInstruction !== undefined) {
                kitNow.hint();
                lastInstruction.current = before.hintInstruction;
                kitNow.setInstruction(before.hintInstruction);
              } else {
                kitNow.hint(feedback.hereItIs);
              }
            } else if (result.progress.hinted) {
              setHighlight(
                stepsNow[result.progress.step]?.hint?.(currentTransition.state, result.progress.memory) ?? null,
              );
            }
            return;
          }
          case 'none':
            if (result.progress.hinted) {
              setHighlight(
                stepsNow[result.progress.step]?.hint?.(currentTransition.state, result.progress.memory) ?? null,
              );
            }
            return;
          default:
            result satisfies never;
        }
      }),
    [listen, replace],
  );

  useEffect(() => {
    if (layoutKey === undefined || layoutKey === 0) return;
    const onResize = live.current.onDesktopResize;
    if (onResize === undefined) return;
    const snapshot = lastState.current;
    const adjusted = onResize(snapshot, snapshot, movedWindowIds.current);
    if (adjusted !== snapshot) {
      lastState.current = adjusted;
      replace(adjusted);
    }
  }, [layoutKey, replace]);

  return (
    <div className='td-lesson' data-lesson-step={step} data-resting={step >= steps.length}>
      <ToyDesktop
        desktop={desktop}
        kit={kit}
        band={band}
        parts={level.parts}
        highlight={highlight}
        backdrop={backdrop === undefined ? undefined : (scale) => backdrop({ scale, state: desktop.state, step })}
      />
    </div>
  );
}
