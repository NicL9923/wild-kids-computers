import { useState } from 'react';
import {
  checkAndSavePuzzle,
  clearSavedPuzzles,
  removeSavedPuzzle,
  type SavedPuzzleBank,
  type SavedPuzzleEntry,
  type SolvabilityResult,
} from '../../core/activityKit/deeper/makeForSomeone.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import type { FeedbackSpot } from '../kit.ts';
import type { DeeperKit } from './deeperKit.ts';
import { strings } from './strings.ts';

type MakeModePhase<T> =
  | { readonly kind: 'build'; readonly errorLine: SpokenHandle | null }
  | { readonly kind: 'handoff'; readonly entry: SavedPuzzleEntry<T> }
  | { readonly kind: 'play'; readonly entry: SavedPuzzleEntry<T> }
  | { readonly kind: 'solved'; readonly entry: SavedPuzzleEntry<T> };

export interface UseMakeForSomeoneOptions<T, Reason extends string> {
  readonly bank: SavedPuzzleBank<T>;
  readonly onSaveBank: (next: SavedPuzzleBank<T>) => void;
  readonly validate: (candidate: T) => SolvabilityResult<Reason>;
  readonly reasonMessage: (reason: Reason) => SpokenHandle;
  /** Optional prefix for generated puzzle ids. */
  readonly idPrefix?: string;
}

export interface MakeForSomeoneController<T> {
  readonly phase: MakeModePhase<T>;
  readonly bank: SavedPuzzleBank<T>;
  readonly checkAndSave: (candidate: T, at?: FeedbackSpot) => boolean;
  readonly startPlaying: (entry: SavedPuzzleEntry<T>) => void;
  readonly markSolved: (at?: FeedbackSpot) => void;
  readonly backToBuild: () => void;
  readonly removeEntry: (id: string) => void;
  readonly clearAll: () => void;
}

/**
 * Coordinates the "Make one for someone" lifecycle: build -> check solvability & save on this
 * device -> handoff screen for someone in the room -> play -> calm solved confirmation.
 */
export function useMakeForSomeone<T, Reason extends string>(
  kit: DeeperKit,
  options: UseMakeForSomeoneOptions<T, Reason>,
): MakeForSomeoneController<T> {
  const [phase, setPhase] = useState<MakeModePhase<T>>({ kind: 'build', errorLine: null });

  function checkAndSave(candidate: T, at?: FeedbackSpot): boolean {
    const id = `${options.idPrefix ?? 'p'}-${String(kit.clock.now())}-${String(options.bank.puzzles.length)}`;
    const outcome = checkAndSavePuzzle(options.bank, candidate, options.validate, id, kit.clock.now());
    if (!outcome.ok) {
      const msg = options.reasonMessage(outcome.reason);
      setPhase({ kind: 'build', errorLine: msg });
      kit.feedback.wrong({ at, say: msg });
      return false;
    }
    options.onSaveBank(outcome.bank);
    setPhase({ kind: 'handoff', entry: outcome.entry });
    kit.feedback.correct({ at, say: strings.readyToShare });
    kit.recordPractice();
    return true;
  }

  function startPlaying(entry: SavedPuzzleEntry<T>): void {
    setPhase({ kind: 'play', entry });
    kit.play('tap');
  }

  function markSolved(at?: FeedbackSpot): void {
    if (phase.kind !== 'play') return;
    setPhase({ kind: 'solved', entry: phase.entry });
    kit.feedback.correct({ at, say: strings.someoneSolvedIt });
    kit.recordPractice();
  }

  function backToBuild(): void {
    setPhase({ kind: 'build', errorLine: null });
    kit.play('tap');
  }

  function removeEntry(id: string): void {
    options.onSaveBank(removeSavedPuzzle(options.bank, id));
    if (phase.kind !== 'build' && phase.entry.id === id) {
      setPhase({ kind: 'build', errorLine: null });
    }
  }

  function clearAll(): void {
    options.onSaveBank(clearSavedPuzzles());
    setPhase({ kind: 'build', errorLine: null });
  }

  return {
    phase,
    bank: options.bank,
    checkAndSave,
    startPlaying,
    markSolved,
    backToBuild,
    removeEntry,
    clearAll,
  };
}
