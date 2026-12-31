import type { ReactNode } from 'react';
import { t, type StringHandle } from '../../../core/strings/defineStrings.ts';
import { strings as shared } from './strings.ts';
import './lifePrep.css';

interface LifePrepWorkspaceProps {
  /** The pretend document (pay stub, lease, tax form, offer sheet, policy, etc.). */
  readonly document: ReactNode;
  /** The interactive question, choices, or builder beside the document. */
  readonly task: ReactNode;
  /** Optional single-column stacked mode for wide comparison tables. */
  readonly layout?: 'split' | 'stacked';
  /** Optional custom accessible label for the document panel. */
  readonly documentLabel?: StringHandle;
  /** Optional custom accessible label for the task panel. */
  readonly taskLabel?: StringHandle;
}

/**
 * Shared teen-oriented desk layout for Life prep activities.
 * Shows the pretend-town reminder cleanly across the top, then pairs the realistic document with
 * the interactive task panel so everything fits comfortably on desktop and fitted phone screens.
 */
export function LifePrepWorkspace({
  document: doc,
  task,
  layout = 'split',
  documentLabel = shared.documentRegion,
  taskLabel = shared.taskRegion,
}: LifePrepWorkspaceProps) {
  return (
    <div className='lp-stage' data-layout={layout}>
      <div className='lp-banner'>
        <span className='lp-stamp'>{t(shared.pretendStamp)}</span>
        <span className='lp-banner-text'>{t(shared.townBanner)}</span>
      </div>
      <div className='lp-workspace'>
        <section className='lp-doc-pane' aria-label={t(documentLabel)}>
          {doc}
        </section>
        <section className='lp-task-pane' aria-label={t(taskLabel)}>
          {task}
        </section>
      </div>
    </div>
  );
}

interface LifePrepFooterProps {
  /** Plain explanation shown once the step is answered or hinted. */
  readonly explanation: ReactNode;
  /** Official source to check for real figures (shown once answered). */
  readonly officialSource?: StringHandle | undefined;
  /** Whether the step is answered and ready to move on. */
  readonly ready: boolean;
  /** Whether this is the final step in the round. */
  readonly isLastStep?: boolean;
  readonly onNext: () => void;
}

/** Calm feedback + official source reminder + Next button at the bottom of the task pane. */
export function LifePrepFooter({ explanation, officialSource, ready, isLastStep = true, onNext }: LifePrepFooterProps) {
  return (
    <div className='lp-footer' data-ready={ready}>
      <div className='lp-callout'>
        <p className='lp-explain'>{explanation}</p>
        {ready && officialSource !== undefined && (
          <p className='lp-source' data-official-source='true'>
            <strong>{t(shared.officialSourceLabel)}</strong> {t(officialSource)}
          </p>
        )}
      </div>
      {ready && (
        <button type='button' className='lp-primary-btn' data-action='next' onClick={onNext}>
          {t(isLastStep ? shared.done : shared.next)}
        </button>
      )}
    </div>
  );
}
