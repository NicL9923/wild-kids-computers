import type { ReactNode } from 'react';
import type { SavedPuzzleEntry } from '../../core/activityKit/deeper/makeForSomeone.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { numberHandle } from '../../core/strings/shared/index.ts';
import type { MakeForSomeoneController } from './useMakeForSomeone.ts';
import { strings } from './strings.ts';
import './deeper.css';

export interface ModeSwitchBarProps {
  readonly mode: 'play' | 'make';
  readonly onChange: (mode: 'play' | 'make') => void;
  readonly playLabel?: typeof strings.modePlay;
  readonly makeLabel?: typeof strings.modeMake;
}

function savedButtonLabel(index: number): string {
  return `${t(strings.playSaved)} ${t(numberHandle(index + 1))}`;
}

function removeSavedAriaLabel(index: number): string {
  return `${t(strings.removeSaved)} ${t(strings.puzzleSlot)} ${t(numberHandle(index + 1))}`;
}

/** Compact two-button toggle between playing puzzles and making one for someone. */
export function ModeSwitchBar({ mode, onChange, playLabel, makeLabel }: ModeSwitchBarProps) {
  return (
    <section className='dp-mode-bar' aria-label={t(strings.modeSwitchLabel)}>
      <button
        type='button'
        className='dp-mode-tab'
        data-deeper-mode='play'
        aria-pressed={mode === 'play'}
        onClick={() => onChange('play')}
      >
        {t(playLabel ?? strings.modePlay)}
      </button>
      <button
        type='button'
        className='dp-mode-tab'
        data-deeper-mode='make'
        aria-pressed={mode === 'make'}
        onClick={() => onChange('make')}
      >
        {t(makeLabel ?? strings.modeMake)}
      </button>
    </section>
  );
}

export interface MakeForSomeoneFrameProps<T> {
  readonly controller: MakeForSomeoneController<T>;
  /** Renders the child's builder UI. Pass `onCheck` to trigger solvability check and device save. */
  readonly renderBuilder: (errorLine: ReactNode) => ReactNode;
  /** Renders the playable puzzle for someone in the same room. */
  readonly renderPlayer: (entry: SavedPuzzleEntry<T>, onSolved: () => void) => ReactNode;
  /** Optional button bar or back-to-play switch shown at the top. */
  readonly header?: ReactNode;
}

/**
 * Shared accessible frame for "Make one for someone":
 * - build: shows the child's builder, any solvability guidance, and saved-on-this-device shelf
 * - handoff: calm curtain so the child can hand the computer to someone else
 * - play: runs the saved puzzle for the other person
 * - solved: calm confirmation with options to play again or make another
 */
export function MakeForSomeoneFrame<T>({
  controller,
  renderBuilder,
  renderPlayer,
  header,
}: MakeForSomeoneFrameProps<T>) {
  const { phase, bank, startPlaying, markSolved, backToBuild, removeEntry, clearAll } = controller;

  if (phase.kind === 'handoff') {
    return (
      <div className='dp-make-shell' data-deeper='make-for-someone' data-make-phase='handoff'>
        {header}
        <div className='dp-make-card'>
          <output className='dp-make-message'>{t(strings.readyToShare)}</output>
          <p className='dp-make-note'>{t(strings.savedOnDevice)}</p>
          <div className='dp-make-actions'>
            <button type='button' className='dp-btn' data-make-play='true' onClick={() => startPlaying(phase.entry)}>
              {t(strings.playPuzzle)}
            </button>
            <button type='button' className='dp-btn dp-btn-secondary' data-make-edit='true' onClick={backToBuild}>
              {t(strings.editPuzzle)}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase.kind === 'play') {
    return (
      <div className='dp-make-shell' data-deeper='make-for-someone' data-make-phase='play'>
        {header}
        {renderPlayer(phase.entry, () => markSolved())}
      </div>
    );
  }

  if (phase.kind === 'solved') {
    return (
      <div className='dp-make-shell' data-deeper='make-for-someone' data-make-phase='solved'>
        {header}
        <div className='dp-make-card'>
          <output className='dp-make-message' data-make-solved='true'>
            {t(strings.someoneSolvedIt)}
          </output>
          <div className='dp-make-actions'>
            <button type='button' className='dp-btn' data-make-replay='true' onClick={() => startPlaying(phase.entry)}>
              {t(strings.playPuzzle)}
            </button>
            <button type='button' className='dp-btn dp-btn-secondary' data-make-another='true' onClick={backToBuild}>
              {t(strings.makeAnother)}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const errorNode =
    phase.errorLine === null ? null : (
      <output className='dp-few-hint' data-make-error='true'>
        {t(phase.errorLine)}
      </output>
    );

  return (
    <div className='dp-make-shell' data-deeper='make-for-someone' data-make-phase='build'>
      {header}
      {renderBuilder(errorNode)}
      {bank.puzzles.length > 0 && (
        <>
          <ul className='dp-saved-shelf' aria-label={t(strings.savedListLabel)}>
            {bank.puzzles.map((entry, index) => (
              <li key={entry.id} className='dp-saved-item' data-saved-puzzle={entry.id}>
                <button
                  type='button'
                  className='dp-btn dp-btn-secondary dp-btn-compact'
                  data-play-saved={entry.id}
                  onClick={() => startPlaying(entry)}
                >
                  {savedButtonLabel(index)}
                </button>
                <button
                  type='button'
                  className='dp-btn dp-btn-secondary dp-btn-compact'
                  data-remove-saved={entry.id}
                  aria-label={removeSavedAriaLabel(index)}
                  onClick={() => removeEntry(entry.id)}
                >
                  {t(strings.removeSaved)}
                </button>
              </li>
            ))}
          </ul>
          <div className='dp-make-actions'>
            <p className='dp-make-note'>{t(strings.savedOnDevice)}</p>
            <button
              type='button'
              className='dp-btn dp-btn-secondary dp-btn-compact'
              data-clear-saved='true'
              onClick={clearAll}
            >
              {t(strings.clearSaved)}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
