import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { withParen } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { formatDollars } from '../../town/money.ts';
import type { InsuranceLevel } from './level.ts';
import { strings } from './strings.ts';

function questionFor(level: InsuranceLevel): SpokenHandle {
  if (level.mode === 'match-type') return strings[`risk-${level.policyType}`];
  if (level.mode === 'annual-compare') {
    return level.annualCompare?.hasClaim === false ? strings.qAnnualCompareNoClaim : strings.qAnnualCompare;
  }
  return strings.qInsurerPays;
}

function explanationFor(level: InsuranceLevel): SpokenHandle {
  if (level.mode === 'match-type') return strings.explainMatch;
  if (level.mode === 'annual-compare') return strings.explainAnnual;
  if (!level.covered) return strings.explainExcluded;
  if (level.lossCents <= level.deductibleCents) return strings.explainBelowDeductible;
  return strings.explainDeductible;
}

function whyWrongFor(level: InsuranceLevel, pickedKey: string): SpokenHandle {
  if (level.mode === 'match-type') {
    if (pickedKey === 'renters') return strings['why-type-renters'];
    if (pickedKey === 'auto') return strings['why-type-auto'];
    return strings['why-type-health'];
  }
  if (level.mode === 'annual-compare') {
    return pickedKey === 'same' ? strings.whyAnnualNotSame : strings.whyAnnualWrongPlan;
  }
  if (!level.covered) return strings.whyClaimExcluded;
  if (level.lossCents <= level.deductibleCents) return strings.whyClaimBelowDed;
  const picked = Number(pickedKey);
  if (picked === level.lossCents) return strings.whyClaimForgotDed;
  if (picked === level.deductibleCents) return strings.whyClaimPickedDed;
  return strings.whyClaimGeneral;
}

export default function WhatInsuranceDoesActivity({ level, kit }: ActivityProps<InsuranceLevel>) {
  const question = questionFor(level);
  const explanation = explanationFor(level);

  const answerKey =
    level.mode === 'match-type'
      ? level.policyType
      : level.mode === 'annual-compare'
        ? (level.annualAnswer ?? 'plan-a')
        : String(level.amountAnswerCents ?? 0);

  const choiceCount =
    level.mode === 'match-type'
      ? level.typeChoices.length
      : level.mode === 'annual-compare'
        ? level.annualChoices.length
        : level.amountChoices.length;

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

  const shieldEmblem = (
    <svg className='lp-doc-emblem' viewBox='0 0 24 24' aria-hidden='true'>
      <path
        d='M12 3 20 6v6c0 5-3.4 8-8 9.5C7.4 20 4 17 4 12V6l8-3z'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinejoin='round'
      />
      <path d='M9 12l2 2 4-4' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
    </svg>
  );

  const docPane =
    level.mode === 'annual-compare' && level.annualCompare !== null ? (
      <div className='lp-doc' data-paper='policy'>
        <div className='lp-doc-head'>
          <div className='lp-doc-title-row'>
            {shieldEmblem}
            <h2 className='lp-doc-title'>{t(strings[`type-${level.policyType}`])}</h2>
          </div>
          <p className='lp-doc-sub'>
            {level.annualCompare.hasClaim && level.scenarioId !== null
              ? withParen(t(strings[level.scenarioId]), formatDollars(level.annualCompare.claimLossCents))
              : t(strings.annualNoClaim)}
          </p>
        </div>
        <div className='lp-compare-grid'>
          <button
            type='button'
            className='lp-card-btn lp-card-accent-a'
            data-choice='plan-a'
            {...choice.buttonProps('plan-a')}
          >
            <h3 className='lp-card-title'>{t(strings.planALabel)}</h3>
            <div className='lp-kv'>
              <span className='lp-kv-label'>{t(strings.rowPremium)}</span>
              <span className='lp-kv-val'>{formatDollars(level.annualCompare.planAPremiumCents)}</span>
            </div>
            <div className='lp-kv'>
              <span className='lp-kv-label'>{t(strings.rowDeductible)}</span>
              <span className='lp-kv-val'>{formatDollars(level.annualCompare.planADeductibleCents)}</span>
            </div>
          </button>
          <button
            type='button'
            className='lp-card-btn lp-card-accent-b'
            data-choice='plan-b'
            {...choice.buttonProps('plan-b')}
          >
            <h3 className='lp-card-title'>{t(strings.planBLabel)}</h3>
            <div className='lp-kv'>
              <span className='lp-kv-label'>{t(strings.rowPremium)}</span>
              <span className='lp-kv-val'>{formatDollars(level.annualCompare.planBPremiumCents)}</span>
            </div>
            <div className='lp-kv'>
              <span className='lp-kv-label'>{t(strings.rowDeductible)}</span>
              <span className='lp-kv-val'>{formatDollars(level.annualCompare.planBDeductibleCents)}</span>
            </div>
          </button>
        </div>
      </div>
    ) : level.mode === 'match-type' ? (
      <div className='lp-doc' data-paper='policy'>
        <div className='lp-doc-head'>
          <div className='lp-doc-title-row'>
            {shieldEmblem}
            <h2 className='lp-doc-title'>{t(strings.policyGuideTitle)}</h2>
          </div>
          <span className='lp-form-code'>{t(strings.policyCode)}</span>
        </div>
        <fieldset className='lp-clause-list' aria-label={t(strings.policyGuideTitle)}>
          {level.typeChoices.map((typeId) => (
            <button
              key={typeId}
              type='button'
              className='lp-card-btn lp-card-accent-a'
              data-choice={typeId}
              {...choice.buttonProps(typeId)}
            >
              <h3 className='lp-card-title'>{t(strings[`type-${typeId}`])}</h3>
              <p className='lp-note'>{t(strings[`covered-${typeId}`])}</p>
            </button>
          ))}
        </fieldset>
      </div>
    ) : (
      <div className='lp-doc' data-paper='policy'>
        <div className='lp-doc-head'>
          <div className='lp-doc-title-row'>
            {shieldEmblem}
            <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
          </div>
          <p className='lp-doc-sub'>{t(strings[`type-${level.policyType}`])}</p>
        </div>
        <table className='lp-table'>
          <tbody>
            <tr>
              <td>{t(strings.rowPremium)}</td>
              <td className='lp-num'>{formatDollars(level.monthlyPremiumCents)}</td>
            </tr>
            <tr data-highlight={(choice.answered || choice.hinted) && level.covered}>
              <td>{t(strings.rowDeductible)}</td>
              <td className='lp-num'>{formatDollars(level.deductibleCents)}</td>
            </tr>
            <tr>
              <td>{t(strings.rowLimit)}</td>
              <td className='lp-num'>{formatDollars(level.limitCents)}</td>
            </tr>
            <tr>
              <td>{t(strings.rowCovered)}</td>
              <td>{t(strings[`covered-${level.policyType}`])}</td>
            </tr>
          </tbody>
        </table>
        <div className='lp-exclusions-box' data-highlight={(choice.answered || choice.hinted) && !level.covered}>
          <span className='lp-meta-label'>{t(strings.rowExcluded)}</span>
          <p className='lp-note'>{t(strings[`excluded-${level.policyType}`])}</p>
        </div>
        {level.scenarioId !== null && (
          <div className='lp-card lp-card-accent-warn'>
            <div className='lp-kv'>
              <span className='lp-card-title'>{t(strings.eventHeading)}</span>
              <span className='lp-meta-value'>{formatDollars(level.lossCents)}</span>
            </div>
            <p className='lp-note'>{t(strings[level.scenarioId])}</p>
            <div className='lp-kv'>
              <span className='lp-meta-label'>{t(strings.rowInsurerPays)}</span>
              <span className='lp-blank-box' data-blank='claim-payout' data-filled={choice.answered}>
                {choice.answered && level.amountAnswerCents !== null
                  ? formatDollars(level.amountAnswerCents)
                  : t(shared.fillBlank)}
              </span>
            </div>
          </div>
        )}
      </div>
    );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      {level.mode === 'match-type' && !choice.answered && choice.lastWhy === null && (
        <p className='lp-note'>{t(strings.tapPolicyHint)}</p>
      )}
      {level.mode === 'annual-compare' && (
        <div className='lp-pill-row'>
          <span className='lp-note'>{t(strings.tapPlanHint)}</span>
          <button type='button' className='lp-secondary-btn' data-choice='same' {...choice.buttonProps('same')}>
            {t(strings.choiceSameYear)}
          </button>
        </div>
      )}
      {level.mode === 'claim-payout' && (
        <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
          {level.amountChoices.map((cents) => {
            const key = String(cents);
            return (
              <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
                <span>{formatDollars(cents)}</span>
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

  return (
    <LifePrepWorkspace
      document={docPane}
      task={taskPane}
      layout={level.mode === 'annual-compare' ? 'stacked' : 'split'}
    />
  );
}
