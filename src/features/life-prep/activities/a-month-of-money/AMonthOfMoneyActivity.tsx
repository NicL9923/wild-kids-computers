import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { pairSpace } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { formatDollars } from '../../town/money.ts';
import {
  evaluateBudget,
  type BudgetAllocations,
  type FlexCategoryId,
  type MonthMoneyLevel,
  type SurpriseKind,
  type WeekNumber,
} from './level.ts';
import { strings } from './strings.ts';

const MINUS = '−';
const PLUS = '+';

const FLEX_CATEGORIES: readonly { readonly id: FlexCategoryId; readonly label: StringHandle }[] = [
  { id: 'savings', label: strings.catSavings },
  { id: 'dining', label: strings.catDining },
  { id: 'gear', label: strings.catGear },
  { id: 'fun', label: strings.catFun },
];

const WEEK_TITLES: Readonly<Record<WeekNumber, StringHandle>> = {
  1: strings.week1Title,
  2: strings.week2Title,
  3: strings.week3Title,
  4: strings.week4Title,
};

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

function whyForReason(reason: 'over-budget' | 'timing-short' | 'low-savings'): SpokenHandle {
  switch (reason) {
    case 'over-budget':
      return strings.nudgeOverBudget;
    case 'timing-short':
      return strings.nudgeTimingShort;
    case 'low-savings':
      return strings.nudgeLowSavings;
  }
}

export default function AMonthOfMoneyActivity({ level, kit }: ActivityProps<MonthMoneyLevel>) {
  const [phase, setPhase] = useState<'plan' | 'surprise'>('plan');
  const [alloc, setAlloc] = useState<BudgetAllocations>(() => ({ ...level.starting }));
  const [savingsWeek, setSavingsWeek] = useState<WeekNumber>(level.startingSavingsWeek);
  const [misses, setMisses] = useState(0);
  const [lastWhy, setLastWhy] = useState<SpokenHandle | null>(null);
  const [solved, setSolved] = useState(false);

  const inSurprise = phase === 'surprise' && level.surprise !== null;
  const evaluation = evaluateBudget(level, alloc, inSurprise, savingsWeek);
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

  function pickSavingsWeek(week: WeekNumber): void {
    if (solved) return;
    kit.play('pop');
    setSavingsWeek(week);
  }

  function handleCheck(button: HTMLElement): void {
    if (solved) return;
    if (evaluation.ok) {
      setSolved(true);
      setLastWhy(null);
      kit.feedback.correct({ at: button });
      void kit.speak(inSurprise ? strings.explainSurpriseHandled : strings.explainBalanced);
      return;
    }
    const nextMisses = misses + 1;
    setMisses(nextMisses);
    const why = whyForReason(evaluation.reason === 'ok' ? 'over-budget' : evaluation.reason);
    setLastWhy(why);
    kit.feedback.wrong({ at: button });
    if (nextMisses >= 2) {
      kit.hint();
      void kit.speakSequence([why, strings.nudgeHint]);
    } else {
      void kit.speak(why);
    }
  }

  function handleNext(): void {
    if (!inSurprise && level.surprise !== null) {
      setPhase('surprise');
      setSolved(false);
      setMisses(0);
      setLastWhy(null);
      return;
    }
    kit.roundComplete();
  }

  function weekEvents(
    week: WeekNumber,
  ): readonly { label: string; amount: string; kind: 'pay' | 'bill' | 'flex' | 'surprise' }[] {
    const list: { label: string; amount: string; kind: 'pay' | 'bill' | 'flex' | 'surprise' }[] = [];
    if (week === 1) {
      list.push({ label: t(strings.payday1), amount: `+${formatDollars(level.paycheck1Cents)}`, kind: 'pay' });
      list.push({ label: t(strings.needRent), amount: formatDollars(-level.needs.rentCents), kind: 'bill' });
      list.push({ label: t(strings.needTransit), amount: formatDollars(-level.needs.transitCents), kind: 'bill' });
    } else if (week === 2) {
      list.push({ label: t(strings.needUtilities), amount: formatDollars(-level.needs.utilitiesCents), kind: 'bill' });
      list.push({
        label: t(strings.needGroceries1),
        amount: formatDollars(-level.needs.groceriesW2Cents),
        kind: 'bill',
      });
      if (alloc.dining > 0) {
        list.push({ label: t(strings.weekDining), amount: formatDollars(-alloc.dining), kind: 'flex' });
      }
    } else if (week === 3) {
      list.push({ label: t(strings.payday2), amount: `+${formatDollars(level.paycheck2Cents)}`, kind: 'pay' });
      list.push({
        label: t(strings.needGroceries2),
        amount: formatDollars(-level.needs.groceriesW3Cents),
        kind: 'bill',
      });
      if (alloc.gear > 0) {
        list.push({ label: t(strings.weekGear), amount: formatDollars(-alloc.gear), kind: 'flex' });
      }
    } else {
      list.push({ label: t(strings.needPhone), amount: formatDollars(-level.needs.phoneW4Cents), kind: 'bill' });
      if (alloc.fun > 0) {
        list.push({ label: t(strings.weekFun), amount: formatDollars(-alloc.fun), kind: 'flex' });
      }
    }
    if (inSurprise && level.surprise !== null && level.surprise.week === week) {
      list.push({
        label: `${t(strings.surprisePrefix)} ${String(level.surprise.day)} ${t(surpriseLabel(level.surprise.kind))}`,
        amount: formatDollars(-level.surprise.amountCents),
        kind: 'surprise',
      });
    }
    return list;
  }

  const budgetDoc = (
    <div className='lp-doc' data-paper='calendar'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        <div className='lp-pill-row'>
          <span className='lp-pill' data-metric='income'>
            {pairSpace(t(strings.takeHomeLabel), formatDollars(level.incomeCents))}
          </span>
          <span className='lp-pill' data-metric='planned'>
            {pairSpace(t(strings.allocatedLabel), formatDollars(evaluation.totalPlannedCents))}
          </span>
          <span className='lp-pill' data-metric='remaining' data-tone={evaluation.remainingCents < 0 ? 'alert' : 'ok'}>
            {pairSpace(t(strings.remainingLabel), formatDollars(evaluation.remainingCents))}
          </span>
        </div>
      </div>

      <div className='lp-week-grid'>
        {([1, 2, 3, 4] as const).map((week) => {
          const bal = evaluation.weekBalances[week - 1] ?? 0;
          const isShort = bal < 0;
          const isSavingsHere = savingsWeek === week;
          const events = weekEvents(week);
          const hasSurpriseHere = inSurprise && level.surprise !== null && level.surprise.week === week;
          return (
            <div
              key={week}
              className='lp-week-card'
              data-week={String(week)}
              data-short={isShort}
              data-selected={isSavingsHere}
              data-surprise-bill={hasSurpriseHere && level.surprise !== null ? level.surprise.kind : undefined}
            >
              <div className='lp-week-head'>
                <span>{t(WEEK_TITLES[week])}</span>
                <span className='lp-pill' data-tone={isShort ? 'alert' : 'ok'} data-week-balance={String(week)}>
                  {pairSpace(t(isShort ? strings.balanceShortLabel : strings.balanceEndLabel), formatDollars(bal))}
                </span>
              </div>
              <div className='lp-week-events'>
                {events.map((ev) => (
                  <div key={`${week}-${ev.label}`} className='lp-week-event' data-kind={ev.kind}>
                    <span>{ev.label}</span>
                    <span>{ev.amount}</span>
                  </div>
                ))}
              </div>
              <button
                type='button'
                className='lp-week-slot-btn'
                data-savings-week={String(week)}
                data-hint={hinted && evaluation.reason === 'timing-short' && week === 3}
                aria-pressed={isSavingsHere}
                disabled={solved}
                onClick={() => pickSavingsWeek(week)}
              >
                {isSavingsHere
                  ? pairSpace(t(strings.savingsScheduled), formatDollars(alloc.savings))
                  : t(strings.placeSavingsHere)}
              </button>
            </div>
          );
        })}
      </div>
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
                (evaluation.reason === 'over-budget' && id !== 'savings' && val > 0) ||
                (evaluation.reason === 'timing-short' && id === 'dining' && val > 0));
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

      {!solved && <LifePrepWhy handle={lastWhy} />}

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
