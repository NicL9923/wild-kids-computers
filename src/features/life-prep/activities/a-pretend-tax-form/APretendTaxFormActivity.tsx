import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { stepText } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { PRETEND_TAX_RULES } from '../../town/cedarCreek.ts';
import { formatDollars } from '../../town/money.ts';
import type { OutcomeChoice, TaxFormLevel } from './level.ts';
import { strings } from './strings.ts';

function formatOutcome(choice: OutcomeChoice): string {
  const prefix = choice.kind === 'refund' ? t(strings.outcomeRefundPrefix) : t(strings.outcomeOwePrefix);
  return `${prefix} ${formatDollars(choice.amountCents)}`;
}

function whyStep1Wrong(level: TaxFormLevel, picked: number): SpokenHandle {
  if (level.step1Mode === 'combine-wages') {
    const matchesSingle = level.slips.some((slip) => slip.wagesCents === picked);
    return matchesSingle ? strings.whyStep1PickedOneJob : strings.whyStep1TwoJobsGeneral;
  }
  if (picked === level.taxReturn.grossWagesCents) return strings.whyStep1PickedGross;
  if (picked === PRETEND_TAX_RULES.standardDeductionCents) return strings.whyStep1PickedDeduction;
  return strings.whyStep1SingleGeneral;
}

function whyStep2Wrong(level: TaxFormLevel, pickedId: string): SpokenHandle {
  const picked = level.step2Choices.find((item) => item.id === pickedId);
  const expectedKind = level.taxReturn.outcome === 'owe' ? 'owe' : 'refund';
  if (picked === undefined || picked.kind === expectedKind) return strings.whyStep2WrongAmount;
  return expectedKind === 'refund' ? strings.whyStep2ShouldBeRefund : strings.whyStep2ShouldBeOwe;
}

function Step1Panel({
  level,
  kit,
  onSolved,
  onDone,
}: {
  readonly level: TaxFormLevel;
  readonly kit: ActivityProps<TaxFormLevel>['kit'];
  readonly onSolved: () => void;
  readonly onDone: () => void;
}) {
  const question = level.step1Mode === 'combine-wages' ? strings.qStep1TwoJobs : strings.qStep1Single;
  const explanation = level.step1Mode === 'combine-wages' ? strings.explainStep1TwoJobs : strings.explainStep1Single;
  const choice = useStepChoice<number>(kit, {
    answer: level.step1AnswerCents,
    choiceCount: level.step1Choices.length,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
    whyWrong: (picked) => whyStep1Wrong(level, picked),
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  useEffect(() => {
    if (choice.answered) onSolved();
  }, [choice.answered, onSolved]);

  return (
    <div className='lp-task-card'>
      <div className='lp-step-bar'>
        <span>{stepText(1, 2)}</span>
      </div>
      <p className='lp-question'>{t(question)}</p>
      <fieldset className='lp-choices' data-cols='2' aria-label={t(shared.answersLabel)}>
        {level.step1Choices.map((cents) => (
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
      {!choice.answered && <LifePrepWhy handle={choice.lastWhy} />}
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter explanation={t(explanation)} ready={choice.answered} isLastStep={false} onNext={onDone} />
      )}
    </div>
  );
}

function Step2Panel({
  level,
  kit,
  onSolved,
  onDone,
}: {
  readonly level: TaxFormLevel;
  readonly kit: ActivityProps<TaxFormLevel>['kit'];
  readonly onSolved: () => void;
  readonly onDone: () => void;
}) {
  const explanation = level.taxReturn.outcome === 'owe' ? strings.explainOwe : strings.explainRefund;
  const choice = useStepChoice<string>(kit, {
    answer: level.step2AnswerId,
    choiceCount: level.step2Choices.length,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
    whyWrong: (picked) => whyStep2Wrong(level, picked),
  });

  useEffect(() => {
    kit.setInstruction([strings.qStep2Outcome], { shown: [strings.instruction] });
  }, [kit]);

  useEffect(() => {
    if (choice.answered) onSolved();
  }, [choice.answered, onSolved]);

  return (
    <div className='lp-task-card'>
      <div className='lp-step-bar'>
        <span>{stepText(2, 2)}</span>
      </div>
      <p className='lp-question'>{t(strings.qStep2Outcome)}</p>
      <fieldset className='lp-choices' aria-label={t(shared.answersLabel)}>
        {level.step2Choices.map((item) => (
          <button
            key={item.id}
            type='button'
            className='lp-choice'
            data-choice={item.id}
            {...choice.buttonProps(item.id)}
          >
            <span>{formatOutcome(item)}</span>
          </button>
        ))}
      </fieldset>
      {!choice.answered && <LifePrepWhy handle={choice.lastWhy} />}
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

export default function APretendTaxFormActivity({ level, kit }: ActivityProps<TaxFormLevel>) {
  const [step, setStep] = useState<1 | 2>(1);
  const [step1Filled, setStep1Filled] = useState(false);
  const [step2Filled, setStep2Filled] = useState(false);
  const { taxReturn } = level;

  const outcomeChoice = level.step2Choices.find((item) => item.id === level.step2AnswerId);
  const line1NeedsFill = level.step1Mode === 'combine-wages';
  const line3NeedsFill = level.step1Mode === 'taxable-income';

  const documents = (
    <div className='lp-doc' data-paper='taxform'>
      <div className='lp-doc-head'>
        <div className='lp-doc-title-row'>
          <span className='lp-form-code'>{t(strings.formBadge)}</span>
          <h2 className='lp-doc-title'>{t(strings.slipTitle)}</h2>
        </div>
        <p className='lp-doc-sub'>{level.person.name}</p>
      </div>
      <div className='lp-compare-grid'>
        {level.slips.map((slip) => (
          <div key={slip.employer.id} className='lp-card lp-card-accent-a'>
            <h3 className='lp-card-title'>{slip.employer.name}</h3>
            <div className='lp-kv'>
              <span className='lp-kv-label'>{t(strings.boxWages)}</span>
              <span className='lp-kv-val'>{formatDollars(slip.wagesCents)}</span>
            </div>
            <div className='lp-kv'>
              <span className='lp-kv-label'>{t(strings.boxWithheld)}</span>
              <span className='lp-kv-val'>{formatDollars(slip.withheldCents)}</span>
            </div>
          </div>
        ))}
      </div>

      <table className='lp-table'>
        <thead>
          <tr>
            <th>{t(strings.formTitle)}</th>
            <th className='lp-num'>{t(strings.ratesLine1)}</th>
          </tr>
        </thead>
        <tbody>
          <tr data-highlight={step === 1 && line1NeedsFill}>
            <td>
              <span className='lp-line-num'>{String(1)}</span>
              {t(strings.line1Wages)}
            </td>
            <td className='lp-num'>
              {line1NeedsFill ? (
                <span className='lp-blank-box' data-blank='line-1' data-filled={step1Filled || step === 2}>
                  {step1Filled || step === 2 ? formatDollars(taxReturn.grossWagesCents) : t(shared.fillBlank)}
                </span>
              ) : (
                formatDollars(taxReturn.grossWagesCents)
              )}
            </td>
          </tr>
          <tr>
            <td>
              <span className='lp-line-num'>{String(2)}</span>
              {t(strings.line2Deduction)}
            </td>
            <td className='lp-num'>{formatDollars(taxReturn.standardDeductionCents)}</td>
          </tr>
          <tr data-highlight={step === 1 && line3NeedsFill}>
            <td>
              <span className='lp-line-num'>{String(3)}</span>
              {t(strings.line3Taxable)}
            </td>
            <td className='lp-num'>
              {line3NeedsFill ? (
                <span className='lp-blank-box' data-blank='line-3' data-filled={step1Filled || step === 2}>
                  {step1Filled || step === 2 ? formatDollars(taxReturn.taxableIncomeCents) : t(shared.fillBlank)}
                </span>
              ) : step === 2 ? (
                formatDollars(taxReturn.taxableIncomeCents)
              ) : (
                t(shared.fillBlank)
              )}
            </td>
          </tr>
          <tr data-highlight={step === 2}>
            <td>
              <span className='lp-line-num'>{String(4)}</span>
              {t(strings.line4Owed)}
            </td>
            <td className='lp-num'>{formatDollars(taxReturn.taxOwedCents)}</td>
          </tr>
          <tr data-highlight={step === 2}>
            <td>
              <span className='lp-line-num'>{String(5)}</span>
              {t(strings.line5Withheld)}
            </td>
            <td className='lp-num'>{formatDollars(taxReturn.taxWithheldCents)}</td>
          </tr>
          <tr data-emphasis='total' data-highlight={step === 2}>
            <td>
              <span className='lp-line-num'>{String(6)}</span>
              {t(strings.line6Result)}
            </td>
            <td className='lp-num'>
              <span className='lp-blank-box' data-blank='line-6' data-filled={step2Filled}>
                {step2Filled && outcomeChoice !== undefined ? formatOutcome(outcomeChoice) : t(shared.fillBlank)}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
      <p className='lp-note'>{t(strings.ratesLine2)}</p>
    </div>
  );

  const taskPane =
    step === 1 ? (
      <Step1Panel level={level} kit={kit} onSolved={() => setStep1Filled(true)} onDone={() => setStep(2)} />
    ) : (
      <Step2Panel
        level={level}
        kit={kit}
        onSolved={() => setStep2Filled(true)}
        onDone={() => kit.roundComplete({ choices: level.step2Choices.length })}
      />
    );

  return <LifePrepWorkspace document={documents} task={taskPane} />;
}
