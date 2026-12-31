import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { maxCapLabel, pairColon, pairSpace } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import type { BorrowingSummary } from '../../town/cedarCreek.ts';
import { formatBps, formatCents, formatDollars } from '../../town/money.ts';
import type { BorrowingAsk, BorrowingLevel, PlanChoiceId, PurchaseItemId } from './level.ts';
import { strings } from './strings.ts';

function itemLabel(item: PurchaseItemId): StringHandle {
  switch (item) {
    case 'laptop':
      return strings.itemLaptop;
    case 'bike':
      return strings.itemBike;
    case 'repair':
      return strings.itemRepair;
    case 'tools':
      return strings.itemTools;
  }
}

function questionFor(ask: BorrowingAsk): SpokenHandle {
  switch (ask) {
    case 'interest-added':
      return strings.qInterestAdded;
    case 'total-min':
      return strings.qTotalPaidMin;
    case 'loan-savings':
      return strings.qLoanSavings;
    case 'fixed-savings':
      return strings.qFasterCardSavings;
    case 'best-plan':
      return strings.qBestUnderCap;
  }
}

function explainFor(ask: BorrowingAsk): SpokenHandle {
  switch (ask) {
    case 'interest-added':
      return strings.explainFullVsMin;
    case 'total-min':
      return strings.explainTotalMin;
    case 'loan-savings':
      return strings.explainLoanVsMin;
    case 'fixed-savings':
      return strings.explainFixedVsMin;
    case 'best-plan':
      return strings.explainBestPlan;
  }
}

function planLabel(id: PlanChoiceId): SpokenHandle {
  switch (id) {
    case 'full':
      return strings.choiceFull;
    case 'minimum':
      return strings.choiceMinimum;
    case 'loan':
      return strings.choiceLoan;
    case 'fixed-card':
      return strings.choiceFixedCard;
  }
}

function PlanCard({ title, plan, highlight }: { title: StringHandle; plan: BorrowingSummary; highlight: boolean }) {
  return (
    <div className='lp-card' data-selected={highlight}>
      <h3 className='lp-card-title'>{t(title)}</h3>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowApr)}</span>
        <span className='lp-kv-val'>{formatBps(plan.annualRateBps)}</span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowMonthly)}</span>
        <span className='lp-kv-val'>{formatCents(plan.firstMonthlyPaymentCents)}</span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowTime)}</span>
        <span className='lp-kv-val'>
          {plan.months === 1 ? t(strings.oneMonth) : pairSpace(String(plan.months), t(strings.monthsUnit))}
        </span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowInterest)}</span>
        <span className='lp-kv-val'>{formatCents(plan.totalInterestCents)}</span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowTotal)}</span>
        <span className='lp-kv-val'>{formatCents(plan.totalPaidCents)}</span>
      </div>
    </div>
  );
}

export default function WhatBorrowingCostsActivity({ level, kit }: ActivityProps<BorrowingLevel>) {
  const question = questionFor(level.ask);
  const explanation = explainFor(level.ask);
  const answerKey = level.ask === 'best-plan' ? (level.planAnswer ?? 'loan') : String(level.amountAnswer ?? 0);
  const choiceCount = level.ask === 'best-plan' ? level.planChoices.length : level.amountChoices.length;

  const choice = useStepChoice<string>(kit, {
    answer: answerKey,
    choiceCount,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  const docPane = (
    <div className='lp-doc'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        <p className='lp-doc-sub'>{pairColon(t(itemLabel(level.item)), formatDollars(level.principalCents))}</p>
      </div>
      <div className='lp-compare-grid'>
        <PlanCard title={strings.planFull} plan={level.fullPlan} highlight={false} />
        <PlanCard title={strings.planMinimum} plan={level.minPlan} highlight={false} />
        {level.fixedCardPlan !== null && level.ask === 'fixed-savings' ? (
          <PlanCard
            title={strings.planFixedCard}
            plan={level.fixedCardPlan}
            highlight={choice.answered || choice.hinted}
          />
        ) : (
          <PlanCard
            title={strings.planLoan}
            plan={level.loanPlan}
            highlight={(choice.answered || choice.hinted) && level.ask === 'best-plan'}
          />
        )}
      </div>
      <p className='lp-note'>{t(strings.assumptionsNote)}</p>
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      {level.monthlyCapCents !== null && (
        <div className='lp-pill-row'>
          <span className='lp-pill'>{maxCapLabel(t(strings.rowMonthly), formatCents(level.monthlyCapCents))}</span>
        </div>
      )}
      <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
        {level.ask === 'best-plan'
          ? level.planChoices.map((id) => (
              <button key={id} type='button' className='lp-choice' data-choice={id} {...choice.buttonProps(id)}>
                <span>{t(planLabel(id))}</span>
              </button>
            ))
          : level.amountChoices.map((cents) => {
              const key = String(cents);
              return (
                <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
                  <span>{formatCents(cents)}</span>
                </button>
              );
            })}
      </fieldset>
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter
          explanation={t(explanation)}
          officialSource={strings.officialSource}
          ready={choice.answered}
          onNext={() => kit.roundComplete({ choices: choiceCount })}
        />
      )}
    </div>
  );

  return <LifePrepWorkspace document={docPane} task={taskPane} layout='stacked' />;
}
