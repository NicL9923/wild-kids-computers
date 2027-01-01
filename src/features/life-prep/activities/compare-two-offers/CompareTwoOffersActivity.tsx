import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { pairColon, pairSpace, withSuffix } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { formatCents, formatDollars } from '../../town/money.ts';
import type { JobOffer, OfferAsk, OfferDeltaChoice, OffersLevel } from './level.ts';
import { strings } from './strings.ts';

function questionFor(ask: OfferAsk): SpokenHandle {
  switch (ask) {
    case 'net-a':
      return strings.qNetOfferA;
    case 'compare-net':
      return strings.qCompareNet;
    case 'compare-health':
      return strings.qCompareWithHealth;
    case 'effective-rate':
      return strings.qEffectiveRate;
    case 'schedule-fit':
      return strings.qFullTradeoff;
  }
}

function explainFor(ask: OfferAsk): SpokenHandle {
  switch (ask) {
    case 'net-a':
      return strings.explainNetA;
    case 'compare-net':
      return strings.explainCompareNet;
    case 'compare-health':
      return strings.explainHealth;
    case 'effective-rate':
      return strings.explainEffectiveRate;
    case 'schedule-fit':
      return strings.explainSchedule;
  }
}

function whyWrongFor(level: OffersLevel, pickedKey: string): SpokenHandle {
  if (level.ask === 'net-a') {
    const picked = Number(pickedKey);
    if (picked === level.offerA.monthlyGrossCents) return strings.whyNetPickedGross;
    if (picked > level.offerA.monthlyGrossCents) return strings.whyNetAddedCommute;
    return strings.whyNetGeneral;
  }
  if (level.ask === 'compare-net' || level.ask === 'compare-health') {
    const expectedWinner = level.deltaAnswerId?.split('-')[0];
    const pickedWinner = pickedKey.split('-')[0];
    return pickedWinner === expectedWinner ? strings.whyDeltaWrongGap : strings.whyDeltaWrongWinner;
  }
  if (level.ask === 'effective-rate') {
    return pickedKey === 'equal-rate' ? strings.whyRateNotEqual : strings.whyRateWrongOffer;
  }
  if (level.keyAnswer === 'neither-fits') return strings.whyScheduleBothConflict;
  if (pickedKey === 'neither-fits') return strings.whyScheduleOneFits;
  if (level.offerA.schedule === 'fixed' && level.offerB.schedule === 'fixed') {
    return strings.whyScheduleBothFitLowerValue;
  }
  return strings.whyScheduleWrongOffer;
}

function formatDeltaChoice(item: OfferDeltaChoice): string {
  const offer = item.winner === 'A' ? t(strings.offerALabel) : t(strings.offerBLabel);
  return `${offer} ${t(strings.byWord)} ${formatDollars(item.diffCents)}`;
}

function OfferLetterBody({
  offer,
  showHealth,
  showSchedule,
  showBlankNet,
  answered,
}: {
  readonly offer: JobOffer;
  readonly showHealth: boolean;
  readonly showSchedule: boolean;
  readonly showBlankNet: boolean;
  readonly answered: boolean;
}) {
  const title = offer.id === 'A' ? t(strings.offerALabel) : t(strings.offerBLabel);
  const netAfterCommute = offer.monthlyGrossCents - offer.commuteCostCents;
  return (
    <>
      <div className='lp-doc-head'>
        <h3 className='lp-card-title'>{pairColon(title, offer.employer.name)}</h3>
        <span className='lp-doc-sub'>{offer.employer.role}</span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowWage)}</span>
        <span className='lp-kv-val'>{withSuffix(formatCents(offer.hourlyRateCents), strings.perHr)}</span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowHours)}</span>
        <span className='lp-kv-val'>{pairSpace(String(offer.hoursPerWeek), t(strings.hrsUnit))}</span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowGrossMonth)}</span>
        <span className='lp-kv-val'>{formatDollars(offer.monthlyGrossCents)}</span>
      </div>
      {showHealth && (
        <div className='lp-kv'>
          <span className='lp-kv-label'>{t(strings.rowHealth)}</span>
          <span className='lp-kv-val'>{withSuffix(formatDollars(offer.healthBenefitCents), strings.perMo)}</span>
        </div>
      )}
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowCommuteCost)}</span>
        <span className='lp-kv-val'>{withSuffix(formatDollars(offer.commuteCostCents), strings.perMo)}</span>
      </div>
      <div className='lp-kv'>
        <span className='lp-kv-label'>{t(strings.rowCommuteTime)}</span>
        <span className='lp-kv-val'>{pairSpace(String(offer.commuteHoursPerWeek), t(strings.hrsUnit))}</span>
      </div>
      {showSchedule && (
        <div className='lp-kv'>
          <span className='lp-kv-label'>{t(strings.rowSchedule)}</span>
          <span className='lp-kv-val'>
            {t(offer.schedule === 'fixed' ? strings.schedFixed : strings.schedEvenings)}
          </span>
        </div>
      )}
      {showBlankNet && (
        <div className='lp-kv'>
          <span className='lp-kv-label'>{t(strings.rowNetAfterCommute)}</span>
          <span className='lp-kv-val'>
            <span className='lp-blank-box' data-blank='net-a' data-filled={answered}>
              {answered ? formatDollars(netAfterCommute) : t(shared.fillBlank)}
            </span>
          </span>
        </div>
      )}
      <div className='lp-sig-line'>
        <span className='lp-sig-field'>
          <span>{t(strings.sigManager)}</span>
          <span className='lp-sig-rule' />
        </span>
      </div>
    </>
  );
}

export default function CompareTwoOffersActivity({ level, kit }: ActivityProps<OffersLevel>) {
  const question = questionFor(level.ask);
  const explanation = explainFor(level.ask);
  const isLetterPick = level.ask === 'effective-rate' || level.ask === 'schedule-fit';

  const answerKey =
    level.ask === 'net-a'
      ? String(level.amountAnswer ?? 0)
      : level.ask === 'compare-net' || level.ask === 'compare-health'
        ? (level.deltaAnswerId ?? '')
        : (level.keyAnswer ?? '');

  const choiceCount =
    level.ask === 'net-a'
      ? level.amountChoices.length
      : level.ask === 'compare-net' || level.ask === 'compare-health'
        ? level.deltaChoices.length
        : level.keyChoices.length;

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

  const showHealth = level.difficulty === 3 || level.difficulty === 5;
  const showSchedule = level.difficulty === 5;
  const keyA = level.ask === 'effective-rate' ? 'offer-a-rate' : 'offer-a-fixed';
  const keyB = level.ask === 'effective-rate' ? 'offer-b-rate' : 'offer-b-fixed';
  const thirdKey = level.ask === 'effective-rate' ? 'equal-rate' : 'neither-fits';
  const thirdLabel = level.ask === 'effective-rate' ? strings.choiceEqualRate : strings.choiceNeitherFits;

  const docPane = (
    <div className='lp-doc' data-paper='letter'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
      </div>
      <div className='lp-compare-grid'>
        {isLetterPick ? (
          <>
            <button
              type='button'
              className='lp-card-btn lp-card-accent-a'
              data-offer='A'
              data-choice={keyA}
              {...choice.buttonProps(keyA)}
            >
              <OfferLetterBody
                offer={level.offerA}
                showHealth={showHealth}
                showSchedule={showSchedule}
                showBlankNet={false}
                answered={choice.answered}
              />
            </button>
            <button
              type='button'
              className='lp-card-btn lp-card-accent-b'
              data-offer='B'
              data-choice={keyB}
              {...choice.buttonProps(keyB)}
            >
              <OfferLetterBody
                offer={level.offerB}
                showHealth={showHealth}
                showSchedule={showSchedule}
                showBlankNet={false}
                answered={choice.answered}
              />
            </button>
          </>
        ) : (
          <>
            <div className='lp-card lp-card-accent-a' data-offer='A'>
              <OfferLetterBody
                offer={level.offerA}
                showHealth={showHealth}
                showSchedule={showSchedule}
                showBlankNet={level.ask === 'net-a'}
                answered={choice.answered}
              />
            </div>
            <div className='lp-card lp-card-accent-b' data-offer='B'>
              <OfferLetterBody
                offer={level.offerB}
                showHealth={showHealth}
                showSchedule={showSchedule}
                showBlankNet={false}
                answered={choice.answered}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      {isLetterPick ? (
        <div className='lp-pill-row'>
          <span className='lp-note'>{t(strings.tapLetterHint)}</span>
          <button type='button' className='lp-secondary-btn' data-choice={thirdKey} {...choice.buttonProps(thirdKey)}>
            {t(thirdLabel)}
          </button>
        </div>
      ) : (
        <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
          {level.ask === 'net-a' &&
            level.amountChoices.map((cents) => {
              const key = String(cents);
              return (
                <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
                  <span>{formatDollars(cents)}</span>
                </button>
              );
            })}
          {(level.ask === 'compare-net' || level.ask === 'compare-health') &&
            level.deltaChoices.map((item) => (
              <button
                key={item.id}
                type='button'
                className='lp-choice'
                data-choice={item.id}
                {...choice.buttonProps(item.id)}
              >
                <span>{formatDeltaChoice(item)}</span>
              </button>
            ))}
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
