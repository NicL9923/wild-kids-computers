import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { clauseIndex, numberedLine, pairColon, stepText } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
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

function CostStep({
  level,
  kit,
  hasSecondStep,
  onDone,
}: {
  level: RentLevel;
  kit: ActivityProps<RentLevel>['kit'];
  hasSecondStep: boolean;
  onDone: () => void;
}) {
  const isMonthly = level.mode === 'monthly-and-clause';
  const question = isMonthly ? strings.qMonthlyWithUtilities : strings.qMoveInCost;
  const explanation = isMonthly ? strings.explainMonthly : strings.explainMoveIn;
  const choice = useStepChoice<number>(kit, {
    answer: level.costAnswerCents ?? 0,
    choiceCount: level.costChoices.length,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  return (
    <div className='lp-task-card'>
      {hasSecondStep && (
        <div className='lp-step-bar'>
          <span>{stepText(1, 2)}</span>
        </div>
      )}
      <p className='lp-question'>{t(question)}</p>
      <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
        {level.costChoices.map((cents) => (
          <button
            key={cents}
            type='button'
            className='lp-choice'
            data-choice={String(cents)}
            {...choice.buttonProps(cents)}
          >
            <span>{formatDollars(cents)}</span>
          </button>
        ))}
      </fieldset>
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter
          explanation={t(explanation)}
          officialSource={hasSecondStep ? undefined : strings.officialSource}
          ready={choice.answered}
          isLastStep={!hasSecondStep}
          onNext={onDone}
        />
      )}
    </div>
  );
}

function ClauseStep({
  level,
  kit,
  hasFirstStep,
  onDone,
}: {
  level: RentLevel;
  kit: ActivityProps<RentLevel>['kit'];
  hasFirstStep: boolean;
  onDone: () => void;
}) {
  const explanation = strings[`explain-${level.riskyClause}`];
  const choice = useStepChoice<LeaseClauseId>(kit, {
    answer: level.riskyClause,
    choiceCount: level.clauses.length,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
  });

  useEffect(() => {
    kit.setInstruction([strings.qSpotRiskyLine], { shown: [strings.instruction] });
  }, [kit]);

  return (
    <div className='lp-task-card'>
      {hasFirstStep && (
        <div className='lp-step-bar'>
          <span>{stepText(2, 2)}</span>
        </div>
      )}
      <p className='lp-question'>{t(strings.qSpotRiskyLine)}</p>
      <fieldset className='lp-clause-list' aria-label={t(strings.leaseHeading)}>
        {level.clauses.map((clauseId, index) => (
          <button
            key={clauseId}
            type='button'
            className='lp-clause'
            data-choice={clauseId}
            {...choice.buttonProps(clauseId)}
          >
            <span className='lp-clause-num'>{clauseIndex(index)}</span>
            <span>{t(strings[clauseId])}</span>
          </button>
        ))}
      </fieldset>
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter
          explanation={t(explanation)}
          officialSource={strings.officialSource}
          ready={choice.answered}
          isLastStep
          onNext={onDone}
        />
      )}
    </div>
  );
}

export default function RentAPlaceActivity({ level, kit }: ActivityProps<RentLevel>) {
  const startsWithCost = level.mode !== 'clause-only';
  const hasBothSteps = level.mode === 'move-in-and-clause' || level.mode === 'monthly-and-clause';
  const [phase, setPhase] = useState<'cost' | 'clause'>(startsWithCost ? 'cost' : 'clause');

  const docPane = (
    <div className='lp-doc'>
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
          <tr data-highlight={phase === 'cost' && level.mode !== 'monthly-and-clause'}>
            <td>{t(strings.rowDeposit)}</td>
            <td className='lp-num'>{formatDollars(level.securityDepositCents)}</td>
          </tr>
          {level.keyFeeCents > 0 && (
            <tr data-highlight={phase === 'cost' && level.mode !== 'monthly-and-clause'}>
              <td>{t(strings.rowKeyFee)}</td>
              <td className='lp-num'>{formatDollars(level.keyFeeCents)}</td>
            </tr>
          )}
          <tr data-highlight={phase === 'cost' && level.mode === 'monthly-and-clause'}>
            <td>{t(strings.rowUtilities)}</td>
            <td className='lp-num'>{formatDollars(level.utilitiesCents)}</td>
          </tr>
        </tbody>
      </table>
      {phase === 'cost' && (
        <div className='lp-card'>
          <h3 className='lp-card-title'>{t(strings.leaseHeading)}</h3>
          {level.clauses.map((clauseId, index) => (
            <p key={clauseId} className='lp-note'>
              {numberedLine(index, t(strings[clauseId]))}
            </p>
          ))}
        </div>
      )}
    </div>
  );

  const taskPane =
    phase === 'cost' ? (
      <CostStep
        level={level}
        kit={kit}
        hasSecondStep={hasBothSteps}
        onDone={() => {
          if (hasBothSteps) setPhase('clause');
          else kit.roundComplete({ choices: level.costChoices.length });
        }}
      />
    ) : (
      <ClauseStep
        level={level}
        kit={kit}
        hasFirstStep={hasBothSteps}
        onDone={() => kit.roundComplete({ choices: level.clauses.length })}
      />
    );

  return <LifePrepWorkspace document={docPane} task={taskPane} />;
}
