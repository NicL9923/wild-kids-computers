import { useRef, useState } from 'react';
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
  | { readonly kind: 'build'; readonly errorLine: SpokenHandle | null; readonly editingId: string | null }
  | { readonly kind: 'handoff'; readonly entry: SavedPuzzleEntry<T> }
  | { readonly kind: 'play'; readonly entry: SavedPuzzleEntry<T> }
  | { readonly kind: 'solved'; readonly entry: SavedPuzzleEntry<T> };

interface SavedUndoOffer<T> {
  readonly kind: 'remove' | 'clear';
  readonly previous: SavedPuzzleBank<T>;
}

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
  readonly undoOffer: SavedUndoOffer<T> | null;
  readonly confirmingClear: boolean;
  readonly checkAndSave: (candidate: T, at?: FeedbackSpot) => boolean;
  readonly startPlaying: (entry: SavedPuzzleEntry<T>) => void;
  readonly markSolved: (at?: FeedbackSpot) => void;
  readonly editCurrent: () => void;
  readonly backToBuild: () => void;
  readonly removeEntry: (id: string) => void;
  readonly requestClearAll: () => void;
  readonly cancelClearAll: () => void;
  readonly clearAll: () => void;
  readonly bringBack: () => void;
  readonly speakLabel: (handle: SpokenHandle) => void;
}

/**
 * Coordinates the "Make one for someone" lifecycle: build -> check solvability & save on this
 * device -> handoff screen for someone in the room -> play -> calm solved confirmation.
 *
 * Nothing in make mode calls `kit.feedback.wrong`, `kit.hint`, or `kit.roundComplete`, so custom
 * puzzles never change a child's real activity difficulty. Calm points (save and solve) call
 * `kit.checkpoint()` so session limits still apply.
 */
export function useMakeForSomeone<T, Reason extends string>(
  kit: DeeperKit,
  options: UseMakeForSomeoneOptions<T, Reason>,
): MakeForSomeoneController<T> {
  const [phase, setPhase] = useState<MakeModePhase<T>>({ kind: 'build', errorLine: null, editingId: null });
  const [undoOffer, setUndoOffer] = useState<SavedUndoOffer<T> | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const nextSeq = useRef(0);

  function nextPuzzleId(): string {
    const prefix = options.idPrefix ?? 'p';
    const now = kit.clock.now();
    const existing = new Set(options.bank.puzzles.map((entry) => entry.id));
    let candidate = `${prefix}-${String(now)}-${String(nextSeq.current)}`;
    nextSeq.current += 1;
    while (existing.has(candidate)) {
      candidate = `${prefix}-${String(now)}-${String(nextSeq.current)}`;
      nextSeq.current += 1;
    }
    return candidate;
  }

  function checkAndSave(candidate: T, at?: FeedbackSpot): boolean {
    const editingId = phase.kind === 'build' ? phase.editingId : null;
    const activeEditingId =
      editingId !== null && options.bank.puzzles.some((item) => item.id === editingId) ? editingId : null;
    const id = activeEditingId ?? nextPuzzleId();
    const outcome = checkAndSavePuzzle(options.bank, candidate, options.validate, id, kit.clock.now());
    if (!outcome.ok) {
      const msg = outcome.reason === 'shelf-full' ? strings.shelfFull : options.reasonMessage(outcome.reason);
      // The id is kept even while its puzzle is off the shelf, because undo can still bring it back.
      setPhase({ kind: 'build', errorLine: msg, editingId });
      setConfirmingClear(false);
      // Never call kit.feedback.wrong in make mode so custom-puzzle tries cannot lower real levels.
      kit.play('nudge');
      void kit.speak(msg);
      return false;
    }
    options.onSaveBank(outcome.bank);
    setUndoOffer(null);
    setConfirmingClear(false);
    setPhase({ kind: 'handoff', entry: outcome.entry });
    kit.feedback.correct({ at, say: strings.readyToShare });
    kit.recordPractice();
    kit.checkpoint();
    return true;
  }

  function startPlaying(entry: SavedPuzzleEntry<T>): void {
    setConfirmingClear(false);
    setPhase({ kind: 'play', entry });
    kit.play('tap');
  }

  function markSolved(at?: FeedbackSpot): void {
    if (phase.kind !== 'play') return;
    setPhase({ kind: 'solved', entry: phase.entry });
    kit.feedback.correct({ at, say: strings.someoneSolvedIt });
    kit.recordPractice();
    kit.checkpoint();
  }

  function editCurrent(): void {
    const currentId = phase.kind === 'handoff' ? phase.entry.id : null;
    setConfirmingClear(false);
    setPhase({ kind: 'build', errorLine: null, editingId: currentId });
    kit.play('tap');
  }

  function backToBuild(): void {
    setConfirmingClear(false);
    setPhase({ kind: 'build', errorLine: null, editingId: null });
    kit.play('tap');
  }

  function removeEntry(id: string): void {
    const previous = options.bank;
    if (!previous.puzzles.some((entry) => entry.id === id)) return;
    options.onSaveBank(removeSavedPuzzle(previous, id));
    setConfirmingClear(false);
    setUndoOffer({ kind: 'remove', previous });
    if (phase.kind !== 'build' && phase.entry.id === id) {
      setPhase({ kind: 'build', errorLine: null, editingId: null });
    } else if (phase.kind === 'build') {
      setPhase({
        kind: 'build',
        errorLine: phase.errorLine === strings.shelfFull ? null : phase.errorLine,
        // Kept even when this puzzle is the one being changed, so bringing it back resumes the
        // change. Saving without bringing it back makes a new puzzle, since the id is gone.
        editingId: phase.editingId,
      });
    }
    kit.play('tap');
    void kit.speak(strings.puzzleRemoved);
  }

  function requestClearAll(): void {
    if (options.bank.puzzles.length === 0) return;
    setConfirmingClear(true);
    kit.play('tap');
    void kit.speak(strings.clearPrompt);
  }

  function cancelClearAll(): void {
    setConfirmingClear(false);
    kit.play('tap');
  }

  function clearAll(): void {
    const previous = options.bank;
    setConfirmingClear(false);
    if (previous.puzzles.length === 0) return;
    options.onSaveBank(clearSavedPuzzles());
    setUndoOffer({ kind: 'clear', previous });
    setPhase({ kind: 'build', errorLine: null, editingId: phase.kind === 'build' ? phase.editingId : null });
    kit.play('tap');
    void kit.speak(strings.puzzlesCleared);
  }

  function bringBack(): void {
    if (undoOffer === null) return;
    const { kind, previous } = undoOffer;
    options.onSaveBank(previous);
    setUndoOffer(null);
    setConfirmingClear(false);
    kit.play('tap');
    void kit.speak(kind === 'clear' ? strings.bringAllBack : strings.bringBack);
  }

  function speakLabel(handle: SpokenHandle): void {
    void kit.speakLabel(handle);
  }

  return {
    phase,
    bank: options.bank,
    undoOffer,
    confirmingClear,
    checkAndSave,
    startPlaying,
    markSolved,
    editCurrent,
    backToBuild,
    removeEntry,
    requestClearAll,
    cancelClearAll,
    clearAll,
    bringBack,
    speakLabel,
  };
}
