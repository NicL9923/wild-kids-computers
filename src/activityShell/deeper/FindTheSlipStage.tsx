import type { ReactNode } from 'react';
import { Emoji } from '../../components/ui/Emoji.tsx';
import type { FindTheSlipPuzzle } from '../../core/activityKit/deeper/findTheSlip.ts';
import { t, type SpokenHandle, type StringHandle } from '../../core/strings/defineStrings.ts';
import type { DeeperKit } from './deeperKit.ts';
import { strings } from './strings.ts';
import { CHARACTER_THANKS, type FindTheSlipController } from './useFindTheSlip.ts';
import './deeper.css';

export interface FindTheSlipStageProps<SM, FM> {
  readonly puzzle: FindTheSlipPuzzle<SM, FM>;
  readonly controller: FindTheSlipController;
  readonly kit: DeeperKit;
  /** Short visible prompt shown beside the friendly character. */
  readonly prompt: StringHandle;
  /** How to arrange steps: `'row'` for inline tokens/chains, `'column'` for worked math/code lines. */
  readonly layout?: 'row' | 'column';
  /** Renders the visible label of a step (receives whether it has already been fixed). */
  readonly renderStep: (step: FindTheSlipPuzzle<SM, FM>['steps'][number], fixed: boolean) => ReactNode;
  /** Spoken label when hovering or focusing a step. */
  readonly stepSpokenLabel?: (
    step: FindTheSlipPuzzle<SM, FM>['steps'][number],
  ) => SpokenHandle | readonly SpokenHandle[];
  /** Renders the visible label of a fix choice. */
  readonly renderFix: (fix: FindTheSlipPuzzle<SM, FM>['fixes'][number]) => ReactNode;
  /** Spoken label when hovering or focusing a fix choice. */
  readonly fixSpokenLabel?: (fix: FindTheSlipPuzzle<SM, FM>['fixes'][number]) => SpokenHandle | readonly SpokenHandle[];
  /** Optional extra visual (diagram, illustration) above the worked steps. */
  readonly visual?: ReactNode;
}

/**
 * Shared accessible stage for "Find the slip": friendly character card, clickable/keyboard worked
 * steps, fix choices once the slip is spotted, and warm character thanks once fixed.
 */
export function FindTheSlipStage<SM, FM>({
  puzzle,
  controller,
  kit,
  prompt,
  layout = 'column',
  renderStep,
  stepSpokenLabel,
  renderFix,
  fixSpokenLabel,
  visual,
}: FindTheSlipStageProps<SM, FM>) {
  const { state, chooseStep, chooseFix } = controller;
  const thanks = CHARACTER_THANKS[puzzle.character];

  return (
    <div className='dp-slip-stage' data-deeper='find-the-slip' data-slip-phase={state.phase}>
      <div className='dp-slip-header'>
        <Emoji id={puzzle.character} className='dp-slip-avatar' decorative />
        <p className='dp-slip-prompt'>{t(prompt)}</p>
      </div>

      {visual}

      <ul className='dp-slip-steps' data-layout={layout} aria-label={t(strings.workedStepsLabel)}>
        {puzzle.steps.map((step) => {
          const isSlip = step.id === puzzle.slipStepId;
          const ruledOut = state.ruledOutStepIds.includes(step.id);
          const lit = state.litStepId === step.id;
          const slipFound = state.phase === 'fix' && isSlip;
          const fixed = state.phase === 'fixed' && isSlip;
          const spoken = stepSpokenLabel?.(step);
          return (
            <li key={step.id}>
              <button
                type='button'
                className='dp-slip-step'
                data-slip-step={step.id}
                data-ruled-out={ruledOut}
                data-lit={lit}
                data-slip-found={slipFound}
                data-fixed={fixed}
                disabled={state.phase !== 'find' || ruledOut}
                onPointerEnter={spoken === undefined ? undefined : () => void kit.speakLabel(spoken)}
                onFocus={spoken === undefined ? undefined : () => void kit.speakLabel(spoken)}
                onClick={(event) => chooseStep(step.id, event.currentTarget)}
              >
                <span>{renderStep(step, fixed)}</span>
                {slipFound && <span className='dp-slip-badge'>{t(strings.slipFoundTag)}</span>}
                {fixed && <span className='dp-slip-badge'>{t(strings.fixedTag)}</span>}
              </button>
            </li>
          );
        })}
      </ul>

      {state.phase === 'fix' && (
        <section className='dp-slip-fixes' aria-label={t(strings.fixChoicesLabel)}>
          {puzzle.fixes.map((fix) => {
            const ruledOut = state.ruledOutFixIds.includes(fix.id);
            const lit = state.litFixId === fix.id;
            const spoken = fixSpokenLabel?.(fix);
            return (
              <button
                key={fix.id}
                type='button'
                className='dp-slip-fix'
                data-slip-fix={fix.id}
                data-ruled-out={ruledOut}
                data-lit={lit}
                disabled={ruledOut}
                onPointerEnter={spoken === undefined ? undefined : () => void kit.speakLabel(spoken)}
                onFocus={spoken === undefined ? undefined : () => void kit.speakLabel(spoken)}
                onClick={(event) => chooseFix(fix.id, event.currentTarget)}
              >
                {renderFix(fix)}
              </button>
            );
          })}
        </section>
      )}

      {state.phase === 'fixed' && (
        <output className='dp-slip-thanks' data-slip-fixed='true'>
          {t(thanks)}
        </output>
      )}
    </div>
  );
}
