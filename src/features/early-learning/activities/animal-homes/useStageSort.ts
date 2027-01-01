import { useCallback, useEffect, useRef, useState } from 'react';
import { useCarry, type Carry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityKit } from '../../../../activityShell/kit.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { strings as feedback } from '../../../../core/strings/shared/feedback.ts';
import { afterSpeech } from '../../../toy-desktop/lessons/harness/afterSpeech.ts';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';

export interface StageSortOptions<I extends string, T extends string> {
  readonly required: readonly I[];
  readonly targets: readonly T[];
  readonly fits: (item: I, target: T) => boolean;
  readonly onPlaced: (item: I, target: T) => readonly SpokenHandle[];
  readonly onDone: (item: I, target: T) => readonly SpokenHandle[];
  readonly onMiss: (item: I) => readonly SpokenHandle[];
  readonly targetName?: (target: T) => SpokenHandle;
  /** Called instead of `kit.roundComplete()` when the activity has a follow-up step after sorting. */
  readonly onFinished?: (() => void) | null;
}

interface Hint<I extends string, T extends string> {
  readonly item: I;
  readonly target: T;
}

export interface StageSort<I extends string, T extends string> {
  readonly carry: Carry<I, T>;
  readonly placed: ReadonlyMap<I, T>;
  readonly done: boolean;
  readonly hint: Hint<I, T> | null;
  readonly attachTray: (element: HTMLElement | null) => void;
}

/**
 * Like `useSortRound`, but keeps the real `kit` reference intact for `useCarry` while allowing a
 * two-step activity to advance to its follow-up step instead of finishing the round immediately.
 */
export function useStageSort<I extends string, T extends string>(
  kit: ActivityKit,
  options: StageSortOptions<I, T>,
): StageSort<I, T> {
  const [placed, setPlaced] = useState<ReadonlyMap<I, T>>(() => new Map());
  const [misses, setMisses] = useState<{ count: number; hint: Hint<I, T> | null }>({ count: 0, hint: null });
  const live = useRef({ placed, misses });
  const done = options.required.every((item) => placed.has(item));
  const tray = useRef<HTMLElement | null>(null);
  const attachTray = useCallback((element: HTMLElement | null) => {
    tray.current = element;
  }, []);

  const isTaken = (nowPlaced: ReadonlyMap<I, T>, target: T) => {
    for (const used of nowPlaced.values()) {
      if (used === target) return true;
    }
    return false;
  };

  useEffect(() => {
    if (placed.size === 0 || done) return;
    if (document.activeElement === null || document.activeElement === document.body) {
      tray.current?.querySelector<HTMLElement>('[data-carry-item]')?.focus();
    }
  }, [placed, done]);

  const freeTargetFor = (item: I, nowPlaced: ReadonlyMap<I, T>) =>
    options.targets.find((target) => options.fits(item, target) && !isTaken(nowPlaced, target));

  const hintFor = (missed: I, nowPlaced: ReadonlyMap<I, T>): Hint<I, T> | null => {
    for (const item of [missed, ...options.required.filter((each) => each !== missed && !nowPlaced.has(each))]) {
      const target = freeTargetFor(item, nowPlaced);
      if (target !== undefined) return { item, target };
    }
    return null;
  };

  const carry = useCarry<I, T>(kit, {
    kind: 'targets',
    accepts: (item, target) => !live.current.placed.has(item) && !isTaken(live.current.placed, target),
    onOverChange(target, how) {
      if (how === 'keyboard' && target !== null && options.targetName !== undefined) {
        void kit.speakLabel(options.targetName(target));
      }
    },
    onDrop(item, target) {
      const { placed: nowPlaced, misses: nowMisses } = live.current;
      const nowDone = options.required.every((each) => nowPlaced.has(each));
      if (nowPlaced.has(item) || nowDone) return;
      const at = document.querySelector(`[data-carry-target="${target}"]`) ?? undefined;
      if (!options.fits(item, target)) {
        const count = nowMisses.count + 1;
        const hint = count >= TRIES_BEFORE_HINT ? hintFor(item, nowPlaced) : null;
        const nextMisses = { count, hint };
        live.current = { ...live.current, misses: nextMisses };
        setMisses(nextMisses);
        kit.feedback.wrong({ at });
        if (count === TRIES_BEFORE_HINT && hint !== null) kit.hint(feedback.hereItIs);
        else void kit.speakSequence([...options.onMiss(item), feedback.tryAnother]);
        return;
      }
      const next = new Map(nowPlaced).set(item, target);
      const nextMisses = { count: 0, hint: null };
      live.current = { placed: next, misses: nextMisses };
      setPlaced(next);
      setMisses(nextMisses);
      if (options.required.every((each) => next.has(each))) {
        kit.feedback.correct({ at });
        const finish = options.onFinished ?? (() => kit.roundComplete());
        afterSpeech(kit, options.onDone(item, target), ANSWER_PAUSE_MS * 2, finish);
      } else {
        void kit.speakSequence(options.onPlaced(item, target));
      }
    },
  });

  return { carry, placed, done, hint: done ? null : misses.hint, attachTray };
}
