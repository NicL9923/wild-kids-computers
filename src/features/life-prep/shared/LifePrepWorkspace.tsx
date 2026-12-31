import type { ReactNode } from 'react';
import { t, type StringHandle } from '../../../core/strings/defineStrings.ts';
import { strings as shared } from './strings.ts';
import './lifePrep.css';

interface LifePrepWorkspaceProps {
  /** The document (pay stub, lease, tax form, offer letters, policy card, résumé, etc.). */
  readonly document: ReactNode;
  /** The interactive question, choices, or builder beside the document. */
  readonly task: ReactNode;
  /** Optional single-column stacked mode for wide comparison sheets. */
  readonly layout?: 'split' | 'stacked';
  /** Optional custom accessible label for the document panel. */
  readonly documentLabel?: StringHandle;
  /** Optional custom accessible label for the task panel. */
  readonly taskLabel?: StringHandle;
}

/**
 * Shared warm desk workspace for Life prep activities.
 * Shows the single Cedar Creek pretend-numbers banner once at the top, then centers the
 * content-hugging document and task pair over a quiet study desk backdrop.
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
      <div className='lp-desk-scene' aria-hidden='true'>
        <div className='lp-desk-rail' />
        <div className='lp-desk-surface' />
      </div>
      <div className='lp-banner'>
        <span className='lp-stamp'>{t(shared.pretendStamp)}</span>
        <span className='lp-banner-text'>{t(shared.townBanner)}</span>
      </div>
      <div className='lp-workspace-center'>
        <div className='lp-workspace'>
          <section className='lp-doc-pane' aria-label={t(documentLabel)}>
            {doc}
          </section>
          <section className='lp-task-pane' aria-label={t(taskLabel)}>
            {task}
          </section>
        </div>
      </div>
    </div>
  );
}

interface LifePrepFooterProps {
  /** Plain takeaway explanation shown once the step is answered or hinted. */
  readonly explanation: ReactNode;
  /** Official source to check for real figures (shown once answered). */
  readonly officialSource?: StringHandle | undefined;
  /** Whether the step is answered and ready to move on. */
  readonly ready: boolean;
  /** Whether this is the final step in the round. */
  readonly isLastStep?: boolean;
  readonly onNext: () => void;
}

/** Calm takeaway + official source reminder + Next/Continue button at the bottom of the task pane. */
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

/** Gentle teaching note shown immediately when a wrong pick is tried. */
export function LifePrepWhy({ handle }: { readonly handle: StringHandle | null }) {
  if (handle === null) return null;
  return (
    <p className='lp-why-note' data-why-note='true'>
      {t(handle)}
    </p>
  );
}

/** Decorative SVG perforated edge strip for pay stubs and wage slips. */
export function PerforatedEdge({ position }: { readonly position: 'top' | 'bottom' }) {
  return (
    <div className='lp-perf-edge' data-position={position} aria-hidden='true'>
      <svg viewBox='0 0 600 12' preserveAspectRatio='none'>
        <line x1='0' y1='6' x2='600' y2='6' stroke='currentColor' strokeWidth='2' strokeDasharray='6 8' />
      </svg>
    </div>
  );
}
