import type { ReactNode } from 'react';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import type { FindEveryWayController } from './useFindEveryWay.ts';
import { strings } from './strings.ts';
import './deeper.css';

export interface FindEveryWayControlsProps<Id extends string = string> {
  readonly controller: FindEveryWayController<Id>;
  /** Optional renderer for each found way chip. Leave out when found items already show on the board. */
  readonly renderFound?: (id: string) => ReactNode;
  readonly doneLabel?: SpokenHandle;
}

/**
 * Shared footer for "Find every way": shows the child's found ways (when rendered as chips),
 * a gentle hint banner if they checked early (never a count of what is left), and the
 * "I found them all" button so the child decides when they are done.
 */
export function FindEveryWayControls<Id extends string = string>({
  controller,
  renderFound,
  doneLabel,
}: FindEveryWayControlsProps<Id>) {
  const { state, hintLine, pressDone } = controller;
  const label = doneLabel ?? strings.doneButton;

  return (
    <div className='dp-few-bar' data-deeper='find-every-way' data-complete={state.completed}>
      {renderFound !== undefined && state.foundIds.length > 0 && (
        <ul className='dp-few-found' aria-label={t(strings.foundWaysLabel)}>
          {state.foundIds.map((id) => (
            <li key={id} className='dp-few-chip' data-found-way={id}>
              {renderFound(id)}
            </li>
          ))}
        </ul>
      )}
      {hintLine !== null && !state.completed && (
        <output className='dp-few-hint' data-few-hint={state.hintedId ?? ''}>
          {hintLine.map((handle) => t(handle)).join(' ')}
        </output>
      )}
      <button
        type='button'
        className='dp-btn'
        data-few-done='true'
        disabled={state.completed}
        onClick={(event) => pressDone(event.currentTarget)}
      >
        {t(label)}
      </button>
    </div>
  );
}
