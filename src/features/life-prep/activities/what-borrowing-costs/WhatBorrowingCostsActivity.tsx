import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { maxCapLabel, pairColon, pairSpace } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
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

function whyWrongFor(level: BorrowingLevel, pickedKey: string): SpokenHandle {
  if (level.ask === 'best-plan') {
    return pickedKey === 'full' ? strings.whyBestPickedFull : strings.whyBestPickedMin;
  }
  const picked = Number(pickedKey);
  if (level.ask === 'interest-added') {
    return picked === level.minPlan.totalPaidCents ? strings.whyInterestPickedTotal : strings.whyInterestGeneral;
  }
  if (level.ask === 'total-min') {
    if (picked === level.principalCents) return strings.whyTotalPickedPrincipal;
    if (picked === level.minPlan.totalInterestCents) return strings.whyTotalPickedInterest;
    return strings.whyTotalGeneral;
  }
  return strings.whySavingsGeneral;
}

function CostBar({ plan, maxTotal }: { readonly plan: BorrowingSummary; readonly maxTotal: number }) {
  const principalPct = Math.round((plan.principalCents / maxTotal) * 100);
  const interestPct = Math.max(0, Math.round((plan.totalInterestCents / maxTotal) * 100));
  return (
    <div className='lp-cost-bar' aria-hidden='true'>
      <div className='lp-cost-bar-principal' style={{ width: `${String(principalPct)}%` }} />
      <div className='lp-cost-bar-interest' style={{ width: `${String(interestPct)}%` }} />
    </div>
  );
}

function PlanCardContent({
  title,
  plan,
  maxTotal,
  blankInterest,
  blankTotal,
  answered,
}: {
  readonly title: StringHandle;
  readonly plan: BorrowingSummary;
  readonly maxTotal: number;
  readonly blankInterest: boolean;
  readonly blankTotal: boolean;
  readonly answered: boolean;
}) {
  return (
    <>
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
        <span className='lp-kv-val'>
          {blankInterest ? (
            <span className='lp-blank-box' data-blank='interest' data-filled={answered}>
              {answered ? formatCents(plan.totalInterestCents) : t(shared.fillBlank)}
            </span>
          ) : (
            formatCents(plan.totalInterestCents)
          )}
        </span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowTotal)}</span>
        <span className='lp-kv-val'>
          {blankTotal ? (
            <span className='lp-blank-box' data-blank='total' data-filled={answered}>
              {answered ? formatCents(plan.totalPaidCents) : t(shared.fillBlank)}
            </span>
          ) : (
            formatCents(plan.totalPaidCents)
          )}
        </span>
      </div>
      {(!blankInterest && !blankTotal) || answered ? <CostBar plan={plan} maxTotal={maxTotal} /> : null}
    </>
  );
}

export default function WhatBorrowingCostsActivity({ level, kit }: ActivityProps<BorrowingLevel>) {
  const question = questionFor(level.ask);
  const explanation = explainFor(level.ask);
  const isCardPick = level.ask === 'best-plan';
  const answerKey = isCardPick ? (level.planAnswer ?? 'loan') : String(level.amountAnswer ?? 0);
  const choiceCount = isCardPick ? level.planChoices.length : level.amountChoices.length;

  const choice = useStepChoice<string>(kit, {
    answer: answerKey,
    choiceCount,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
    whyWrong: (picked) => whyWrongFor(level, picked),
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  const maxTotal = Math.max(
    level.fullPlan.totalPaidCents,
    level.minPlan.totalPaidCents,
    level.loanPlan.totalPaidCents,
    level.fixedCardPlan?.totalPaidCents ?? 0,
  );

  const cards: readonly {
    readonly id: PlanChoiceId;
    readonly title: StringHandle;
    readonly plan: BorrowingSummary;
    readonly accent: string;
    readonly blankInterest?: boolean;
    readonly blankTotal?: boolean;
  }[] = [
    { id: 'full', title: strings.planFull, plan: level.fullPlan, accent: 'lp-card-accent-b' },
    {
      id: 'minimum',
      title: strings.planMinimum,
      plan: level.minPlan,
      accent: 'lp-card-accent-warn',
      blankInterest: level.ask === 'interest-added',
      blankTotal: level.ask === 'total-min',
    },
    level.fixedCardPlan !== null && level.ask === 'fixed-savings'
      ? { id: 'fixed-card', title: strings.planFixedCard, plan: level.fixedCardPlan, accent: 'lp-card-accent-a' }
      : { id: 'loan', title: strings.planLoan, plan: level.loanPlan, accent: 'lp-card-accent-a' },
  ];

  const docPane = (
    <div className='lp-doc' data-paper='statement'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        <p className='lp-doc-sub'>{pairColon(t(itemLabel(level.item)), formatDollars(level.principalCents))}</p>
      </div>
      <div className='lp-compare-grid'>
        {cards.map((card) =>
          isCardPick ? (
            <button
              key={card.id}
              type='button'
              className={`lp-card-btn ${card.accent}`}
              data-choice={card.id}
              {...choice.buttonProps(card.id)}
            >
              <PlanCardContent
                title={card.title}
                plan={card.plan}
                maxTotal={maxTotal}
                blankInterest={false}
                blankTotal={false}
                answered={choice.answered}
              />
            </button>
          ) : (
            <div
              key={card.id}
              className={`lp-card ${card.accent}`}
              data-selected={(choice.answered || choice.hinted) && card.id === 'fixed-card'}
            >
              <PlanCardContent
                title={card.title}
                plan={card.plan}
                maxTotal={maxTotal}
                blankInterest={card.blankInterest ?? false}
                blankTotal={card.blankTotal ?? false}
                answered={choice.answered}
              />
            </div>
          ),
        )}
      </div>
      <p className='lp-note'>{t(strings.assumptionsNote)}</p>
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <div className='lp-step-bar'>
        <p className='lp-question'>{t(question)}</p>
        {level.monthlyCapCents !== null && (
          <span className='lp-pill'>{maxCapLabel(t(strings.rowMonthly), formatCents(level.monthlyCapCents))}</span>
        )}
      </div>
      {isCardPick ? (
        !choice.answered && choice.lastWhy === null && <p className='lp-note'>{t(strings.tapCardHint)}</p>
      ) : (
        <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
          {level.amountChoices.map((cents) => {
            const key = String(cents);
            return (
              <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
                <span>{formatCents(cents)}</span>
              </button>
            );
          })}
        </fieldset>
      )}
      {!choice.answered && <LifePrepWhy handle={choice.lastWhy} />}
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
