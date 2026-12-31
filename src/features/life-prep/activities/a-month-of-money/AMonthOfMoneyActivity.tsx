import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { pairColon, pairSpace } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { formatDollars } from '../../town/money.ts';
import {
  evaluateBudget,
  type BudgetAllocations,
  type FlexCategoryId,
  type MonthMoneyLevel,
  type SurpriseKind,
} from './level.ts';
import { strings } from './strings.ts';

const MINUS = '−';
const PLUS = '+';

const FLEX_CATEGORIES: readonly { readonly id: FlexCategoryId; readonly label: StringHandle }[] = [
  { id: 'savings', label: strings.catSavings },
  { id: 'dining', label: strings.catDining },
  { id: 'fun', label: strings.catFun },
  { id: 'gear', label: strings.catGear },
];

function surpriseLabel(kind: SurpriseKind): StringHandle {
  switch (kind) {
    case 'tire':
      return strings.surpriseTire;
    case 'clinic':
      return strings.surpriseClinic;
    case 'coat':
      return strings.surpriseCoat;
    case 'phone':
      return strings.surprisePhone;
  }
}

export default function AMonthOfMoneyActivity({ level, kit }: ActivityProps<MonthMoneyLevel>) {
  const [phase, setPhase] = useState<'plan' | 'surprise'>('plan');
  const [alloc, setAlloc] = useState<BudgetAllocations>(() => ({ ...level.starting }));
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState(false);

  const inSurprise = phase === 'surprise' && level.surprise !== null;
  const evaluation = evaluateBudget(level, alloc, inSurprise);
  const hinted = !solved && misses >= 2;

  useEffect(() => {
    kit.setInstruction(inSurprise ? strings.instructionSurprise : strings.instruction);
  }, [kit, inSurprise]);

  function adjust(cat: FlexCategoryId, delta: number): void {
    if (solved) return;
    kit.play('pop');
    setAlloc((prev) => ({
      ...prev,
      [cat]: Math.max(0, Math.min(level.incomeCents, prev[cat] + delta)),
    }));
  }

  function handleCheck(button: HTMLElement): void {
    if (solved) return;
    if (evaluation.ok) {
      setSolved(true);
      kit.feedback.correct({ at: button });
      void kit.speak(inSurprise ? strings.explainSurpriseHandled : strings.explainBalanced);
      return;
    }
    const nextMisses = misses + 1;
    setMisses(nextMisses);
    kit.feedback.wrong({ at: button });
    if (nextMisses >= 2) {
      kit.hint(strings.nudgeHint);
    } else {
      void kit.speak(evaluation.reason === 'over-budget' ? strings.nudgeOverBudget : strings.nudgeLowSavings);
    }
  }

  function handleNext(): void {
    if (!inSurprise && level.surprise !== null) {
      setPhase('surprise');
      setSolved(false);
      setMisses(0);
      return;
    }
    kit.roundComplete();
  }

  const budgetDoc = (
    <div className='lp-doc'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        <p className='lp-doc-sub'>{level.person.name}</p>
      </div>
      <div className='lp-meta-grid'>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.takeHomeLabel)}</span>
          <span className='lp-meta-value' data-metric='income'>
            {formatDollars(level.incomeCents)}
          </span>
        </div>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.allocatedLabel)}</span>
          <span className='lp-meta-value' data-metric='planned'>
            {formatDollars(evaluation.totalPlannedCents)}
          </span>
        </div>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.remainingLabel)}</span>
          <span className='lp-meta-value' data-metric='remaining'>
            {formatDollars(evaluation.remainingCents)}
          </span>
        </div>
      </div>

      <table className='lp-table'>
        <thead>
          <tr>
            <th>{t(strings.needsHeading)}</th>
            <th className='lp-num'>{formatDollars(evaluation.requiredCents)}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t(strings.needRent)}</td>
            <td className='lp-num'>{formatDollars(level.needs.rentCents)}</td>
          </tr>
          <tr>
            <td>{t(strings.needUtilities)}</td>
            <td className='lp-num'>{formatDollars(level.needs.utilitiesCents)}</td>
          </tr>
          <tr>
            <td>{t(strings.needGroceries)}</td>
            <td className='lp-num'>{formatDollars(level.needs.groceriesCents)}</td>
          </tr>
          <tr>
            <td>{t(strings.needTransit)}</td>
            <td className='lp-num'>{formatDollars(level.needs.transitCents)}</td>
          </tr>
          {inSurprise && level.surprise !== null && (
            <tr data-highlight='true' data-surprise-bill={level.surprise.kind}>
              <td>{pairColon(t(strings.surpriseTitle), t(surpriseLabel(level.surprise.kind)))}</td>
              <td className='lp-num'>{formatDollars(level.surprise.amountCents)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <div className='lp-step-bar'>
        <span>{t(strings.flexibleHeading)}</span>
        <span className='lp-pill' data-tone={alloc.savings >= evaluation.minSavingsCents ? 'ok' : 'alert'}>
          {pairSpace(
            t(inSurprise ? strings.surpriseFloorLine : strings.goalLine),
            formatDollars(evaluation.minSavingsCents),
          )}
        </span>
      </div>

      <table className='lp-table'>
        <tbody>
          {FLEX_CATEGORIES.map(({ id, label }) => {
            const val = alloc[id];
            const downAria = `${t(label)}: ${t(strings.decreaseLabel)}`;
            const upAria = `${t(label)}: ${t(strings.increaseLabel)}`;
            const needsHighlight =
              hinted &&
              ((evaluation.reason === 'low-savings' && id === 'savings') ||
                (evaluation.reason === 'over-budget' && id !== 'savings' && val > 0));
            return (
              <tr key={id} data-category={id} data-highlight={needsHighlight}>
                <td>{t(label)}</td>
                <td className='lp-num'>
                  <div className='lp-stepper'>
                    <button
                      type='button'
                      className='lp-step-btn'
                      data-adjust={`${id}-down`}
                      aria-label={downAria}
                      disabled={solved || val < level.stepCents}
                      onClick={() => adjust(id, -level.stepCents)}
                    >
                      {MINUS}
                    </button>
                    <span className='lp-meta-value' data-amount={id}>
                      {formatDollars(val)}
                    </span>
                    <button
                      type='button'
                      className='lp-step-btn'
                      data-adjust={`${id}-up`}
                      aria-label={upAria}
                      disabled={solved}
                      onClick={() => adjust(id, level.stepCents)}
                    >
                      {PLUS}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {!solved && (
        <div className='lp-footer'>
          <div className='lp-callout'>{hinted && <p className='lp-explain'>{t(strings.nudgeHint)}</p>}</div>
          <button
            type='button'
            className='lp-primary-btn'
            data-action='check-plan'
            onClick={(event) => handleCheck(event.currentTarget)}
          >
            {t(shared.check)}
          </button>
        </div>
      )}

      {solved && (
        <LifePrepFooter
          explanation={t(inSurprise ? strings.explainSurpriseHandled : strings.explainBalanced)}
          officialSource={strings.officialSource}
          ready={solved}
          isLastStep={inSurprise || level.surprise === null}
          onNext={handleNext}
        />
      )}
    </div>
  );

  return <LifePrepWorkspace document={budgetDoc} task={taskPane} />;
}
