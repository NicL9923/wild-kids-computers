import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { clauseIndex, numberedLine, pairColon, stepText } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { formatDollars } from '../../town/money.ts';
import type { LeaseClauseId, RentLevel, UnitId } from './level.ts';
import { strings } from './strings.ts';

function unitName(unit: UnitId): StringHandle {
  switch (unit) {
    case 'elm':
      return strings.unitElm;
    case 'oak':
      return strings.unitOak;
    case 'pine':
      return strings.unitPine;
  }
}

function whySafeClause(clauseId: LeaseClauseId): SpokenHandle {
  switch (clauseId) {
    case 'safe-notice':
      return strings['why-safe-notice'];
    case 'safe-deposit':
      return strings['why-safe-deposit'];
    case 'safe-repairs':
      return strings['why-safe-repairs'];
    case 'safe-rent-date':
      return strings['why-safe-rent-date'];
    case 'safe-walkthrough':
      return strings['why-safe-walkthrough'];
    case 'risky-no-deposit':
    case 'risky-enter-anytime':
    case 'risky-all-repairs':
    case 'risky-auto-renew':
    case 'risky-wire-sight-unseen':
      return shared.tryAnother;
  }
}

export default function RentAPlaceActivity({ level, kit }: ActivityProps<RentLevel>) {
  const startsWithCost = level.mode !== 'clause-only';
  const hasBothSteps = level.mode === 'move-in-and-clause' || level.mode === 'monthly-and-clause';
  const [phase, setPhase] = useState<'cost' | 'clause'>(startsWithCost ? 'cost' : 'clause');

  const isMonthly = level.mode === 'monthly-and-clause';
  const costQuestion = isMonthly ? strings.qMonthlyWithUtilities : strings.qMoveInCost;
  const costExplain = isMonthly ? strings.explainMonthly : strings.explainMoveIn;
  const clauseExplain = strings[`explain-${level.riskyClause}`];

  const costChoice = useStepChoice<number>(kit, {
    answer: level.costAnswerCents ?? 0,
    choiceCount: Math.max(1, level.costChoices.length),
    onRight: [costExplain],
    onHint: [shared.hereItIs, costExplain],
    whyWrong: () => (isMonthly ? strings.whyCostMonthly : strings.whyCostMoveIn),
  });

  const clauseChoice = useStepChoice<LeaseClauseId>(kit, {
    answer: level.riskyClause,
    choiceCount: level.clauses.length,
    onRight: [clauseExplain],
    onHint: [shared.hereItIs, clauseExplain],
    whyWrong: (picked) => whySafeClause(picked),
  });

  useEffect(() => {
    const activeQuestion = phase === 'cost' ? costQuestion : strings.qSpotRiskyLine;
    kit.setInstruction([strings.instruction, activeQuestion], { shown: [strings.instruction] });
  }, [kit, phase, costQuestion]);

  const showTotalRow = level.mode !== 'clause-only';
  const totalFilled = costChoice.answered || phase === 'clause';

  const docPane = (
    <div className='lp-doc' data-paper='lease'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        <p className='lp-doc-sub'>{pairColon(t(strings.unitLabel), t(unitName(level.unit)))}</p>
      </div>
      <table className='lp-table'>
        <tbody>
          <tr data-highlight={phase === 'cost'}>
            <td>{t(strings.rowRent)}</td>
            <td className='lp-num'>{formatDollars(level.monthlyRentCents)}</td>
          </tr>
          <tr data-highlight={phase === 'cost' && !isMonthly}>
            <td>{t(strings.rowDeposit)}</td>
            <td className='lp-num'>{formatDollars(level.securityDepositCents)}</td>
          </tr>
          {level.keyFeeCents > 0 && (
            <tr data-highlight={phase === 'cost' && !isMonthly}>
              <td>{t(strings.rowKeyFee)}</td>
              <td className='lp-num'>{formatDollars(level.keyFeeCents)}</td>
            </tr>
          )}
          <tr data-highlight={phase === 'cost' && isMonthly}>
            <td>{t(strings.rowUtilities)}</td>
            <td className='lp-num'>{formatDollars(level.utilitiesCents)}</td>
          </tr>
          {showTotalRow && (
            <tr data-emphasis='total' data-highlight={phase === 'cost'}>
              <td>{t(isMonthly ? strings.rowMonthlyTotal : strings.rowMoveInTotal)}</td>
              <td className='lp-num'>
                <span className='lp-blank-box' data-blank='lease-cost' data-filled={totalFilled}>
                  {totalFilled && level.costAnswerCents !== null
                    ? formatDollars(level.costAnswerCents)
                    : t(shared.fillBlank)}
                </span>
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <div className='lp-clause-list'>
        <span className='lp-meta-label'>{t(strings.leaseHeading)}</span>
        {phase === 'clause' ? (
          <fieldset className='lp-clause-list' aria-label={t(strings.leaseHeading)}>
            {level.clauses.map((clauseId, index) => (
              <button
                key={clauseId}
                type='button'
                className='lp-clause'
                data-choice={clauseId}
                {...clauseChoice.buttonProps(clauseId)}
              >
                <span className='lp-clause-num'>{clauseIndex(index)}</span>
                <span>{t(strings[clauseId])}</span>
              </button>
            ))}
          </fieldset>
        ) : (
          <div className='lp-card'>
            {level.clauses.map((clauseId, index) => (
              <p key={clauseId} className='lp-note'>
                {numberedLine(index, t(strings[clauseId]))}
              </p>
            ))}
          </div>
        )}
      </div>

      <div className='lp-sig-line'>
        <span className='lp-sig-field'>
          <span>{t(strings.sigTenant)}</span>
          <span className='lp-sig-rule' />
        </span>
        <span className='lp-sig-field'>
          <span>{t(strings.sigDate)}</span>
          <span className='lp-sig-rule' />
        </span>
      </div>
    </div>
  );

  const taskPane =
    phase === 'cost' ? (
      <div className='lp-task-card'>
        {hasBothSteps && (
          <div className='lp-step-bar'>
            <span>{stepText(1, 2)}</span>
          </div>
        )}
        <p className='lp-question'>{t(costQuestion)}</p>
        <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
          {level.costChoices.map((cents) => (
            <button
              key={cents}
              type='button'
              className='lp-choice'
              data-choice={String(cents)}
              {...costChoice.buttonProps(cents)}
            >
              <span>{formatDollars(cents)}</span>
            </button>
          ))}
        </fieldset>
        {!costChoice.answered && <LifePrepWhy handle={costChoice.lastWhy} />}
        {(costChoice.answered || costChoice.hinted) && (
          <LifePrepFooter
            explanation={t(costExplain)}
            officialSource={hasBothSteps ? undefined : strings.officialSource}
            ready={costChoice.answered}
            isLastStep={!hasBothSteps}
            onNext={() => {
              if (hasBothSteps) setPhase('clause');
              else kit.roundComplete({ choices: level.costChoices.length });
            }}
          />
        )}
      </div>
    ) : (
      <div className='lp-task-card'>
        {hasBothSteps && (
          <div className='lp-step-bar'>
            <span>{stepText(2, 2)}</span>
          </div>
        )}
        <p className='lp-question'>{t(strings.qSpotRiskyLine)}</p>
        <div className='lp-card'>
          <h3 className='lp-card-title'>{t(strings.clauseChecklistTitle)}</h3>
          <p className='lp-note'>{t(strings.clauseCheck1)}</p>
          <p className='lp-note'>{t(strings.clauseCheck2)}</p>
          <p className='lp-note'>{t(strings.clauseCheck3)}</p>
        </div>
        {!clauseChoice.answered && <LifePrepWhy handle={clauseChoice.lastWhy} />}
        {(clauseChoice.answered || clauseChoice.hinted) && (
          <LifePrepFooter
            explanation={t(clauseExplain)}
            officialSource={strings.officialSource}
            ready={clauseChoice.answered}
            isLastStep
            onNext={() => kit.roundComplete({ choices: level.clauses.length })}
          />
        )}
      </div>
    );

  return <LifePrepWorkspace document={docPane} task={taskPane} />;
}
