import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { pairColon, pairSpace, withSuffix } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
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

function keyChoiceLabel(key: string): SpokenHandle {
  switch (key) {
    case 'offer-a-rate':
      return strings.choiceOfferAHigher;
    case 'offer-b-rate':
      return strings.choiceOfferBHigher;
    case 'equal-rate':
      return strings.choiceEqualRate;
    case 'offer-a-fixed':
      return strings.choiceOfferAFixed;
    case 'offer-b-fixed':
      return strings.choiceOfferBFixed;
    default:
      return strings.choiceNeitherFits;
  }
}

function formatDeltaChoice(item: OfferDeltaChoice): string {
  const offer = item.winner === 'A' ? t(strings.offerALabel) : t(strings.offerBLabel);
  return `${offer} ${t(strings.byWord)} ${formatDollars(item.diffCents)}`;
}

function OfferCard({
  offer,
  showHealth,
  showSchedule,
}: {
  offer: JobOffer;
  showHealth: boolean;
  showSchedule: boolean;
}) {
  const title = offer.id === 'A' ? t(strings.offerALabel) : t(strings.offerBLabel);
  return (
    <div className='lp-card' data-offer={offer.id}>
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
    </div>
  );
}

export default function CompareTwoOffersActivity({ level, kit }: ActivityProps<OffersLevel>) {
  const question = questionFor(level.ask);
  const explanation = explainFor(level.ask);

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
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  const showHealth = level.difficulty === 3 || level.difficulty === 5;
  const showSchedule = level.difficulty === 5;

  const docPane = (
    <div className='lp-doc'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
      </div>
      <div className='lp-compare-grid'>
        <OfferCard offer={level.offerA} showHealth={showHealth} showSchedule={showSchedule} />
        <OfferCard offer={level.offerB} showHealth={showHealth} showSchedule={showSchedule} />
      </div>
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      <fieldset
        className='lp-choices'
        data-cols={choiceCount === 4 ? '2' : undefined}
        aria-label={t(shared.answersLabel)}
      >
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
        {(level.ask === 'effective-rate' || level.ask === 'schedule-fit') &&
          level.keyChoices.map((key) => (
            <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
              <span>{t(keyChoiceLabel(key))}</span>
            </button>
          ))}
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
