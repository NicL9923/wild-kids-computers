import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { withParen } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { formatDollars } from '../../town/money.ts';
import type { InsuranceLevel } from './level.ts';
import { strings } from './strings.ts';

function questionFor(level: InsuranceLevel): SpokenHandle {
  if (level.mode === 'match-type') return strings[`risk-${level.policyType}`];
  if (level.mode === 'annual-compare') return strings.qAnnualCompare;
  return strings.qInsurerPays;
}

function explanationFor(level: InsuranceLevel): SpokenHandle {
  if (level.mode === 'match-type') return strings.explainMatch;
  if (level.mode === 'annual-compare') return strings.explainAnnual;
  if (!level.covered) return strings.explainExcluded;
  if (level.lossCents <= level.deductibleCents) return strings.explainBelowDeductible;
  return strings.explainDeductible;
}

function annualChoiceLabel(key: 'plan-a' | 'plan-b' | 'same'): SpokenHandle {
  switch (key) {
    case 'plan-a':
      return strings.choicePlanA;
    case 'plan-b':
      return strings.choicePlanB;
    case 'same':
      return strings.choiceSameYear;
  }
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
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  const docPane =
    level.mode === 'annual-compare' && level.annualCompare !== null ? (
      <div className='lp-doc'>
        <div className='lp-doc-head'>
          <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
          <p className='lp-doc-sub'>
            {withParen(t(strings['claim-auto-crash']), formatDollars(level.annualCompare.claimLossCents))}
          </p>
        </div>
        <div className='lp-compare-grid'>
          <div
            className='lp-card'
            data-selected={(choice.answered || choice.hinted) && level.annualAnswer === 'plan-a'}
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
          </div>
          <div
            className='lp-card'
            data-selected={(choice.answered || choice.hinted) && level.annualAnswer === 'plan-b'}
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
          </div>
        </div>
      </div>
    ) : (
      <div className='lp-doc'>
        <div className='lp-doc-head'>
          <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
          {level.mode !== 'match-type' && <p className='lp-doc-sub'>{t(strings[`type-${level.policyType}`])}</p>}
        </div>
        <table className='lp-table'>
          <tbody>
            {level.mode !== 'match-type' ? (
              <>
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
                <tr data-highlight={(choice.answered || choice.hinted) && !level.covered}>
                  <td>{t(strings.rowExcluded)}</td>
                  <td>{t(strings[`excluded-${level.policyType}`])}</td>
                </tr>
              </>
            ) : (
              <>
                <tr>
                  <td>{t(strings['type-renters'])}</td>
                  <td>{t(strings['covered-renters'])}</td>
                </tr>
                <tr>
                  <td>{t(strings['type-auto'])}</td>
                  <td>{t(strings['covered-auto'])}</td>
                </tr>
                <tr>
                  <td>{t(strings['type-health'])}</td>
                  <td>{t(strings['covered-health'])}</td>
                </tr>
              </>
            )}
          </tbody>
        </table>
        {level.scenarioId !== null && (
          <div className='lp-card'>
            <h3 className='lp-card-title'>{t(strings.eventHeading)}</h3>
            <p className='lp-note'>{withParen(t(strings[level.scenarioId]), formatDollars(level.lossCents))}</p>
          </div>
        )}
      </div>
    );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      <fieldset
        className='lp-choices'
        data-cols={level.mode === 'claim-payout' ? '2' : undefined}
        aria-label={t(shared.answersLabel)}
      >
        {level.mode === 'match-type' &&
          level.typeChoices.map((typeId) => (
            <button
              key={typeId}
              type='button'
              className='lp-choice'
              data-choice={typeId}
              {...choice.buttonProps(typeId)}
            >
              <span>{t(strings[`type-${typeId}`])}</span>
            </button>
          ))}
        {level.mode === 'claim-payout' &&
          level.amountChoices.map((cents) => {
            const key = String(cents);
            return (
              <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
                <span>{formatDollars(cents)}</span>
              </button>
            );
          })}
        {level.mode === 'annual-compare' &&
          level.annualChoices.map((key) => (
            <button key={key} type='button' className='lp-choice' data-choice={key} {...choice.buttonProps(key)}>
              <span>{t(annualChoiceLabel(key))}</span>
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

  return <LifePrepWorkspace document={docPane} task={taskPane} />;
}
