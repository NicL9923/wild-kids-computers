import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { stepText } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { formatDollars } from '../../town/money.ts';
import type { OutcomeChoice, TaxFormLevel } from './level.ts';
import { strings } from './strings.ts';

function formatOutcome(choice: OutcomeChoice): string {
  const prefix = choice.kind === 'refund' ? t(strings.outcomeRefundPrefix) : t(strings.outcomeOwePrefix);
  return `${prefix} ${formatDollars(choice.amountCents)}`;
}

function Step1Panel({
  level,
  kit,
  onDone,
}: {
  level: TaxFormLevel;
  kit: ActivityProps<TaxFormLevel>['kit'];
  onDone: () => void;
}) {
  const question = level.step1Mode === 'combine-wages' ? strings.qStep1TwoJobs : strings.qStep1Single;
  const explanation = level.step1Mode === 'combine-wages' ? strings.explainStep1TwoJobs : strings.explainStep1Single;
  const choice = useStepChoice<number>(kit, {
    answer: level.step1AnswerCents,
    choiceCount: level.step1Choices.length,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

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
      {(choice.answered || choice.hinted) && (
        <LifePrepFooter explanation={t(explanation)} ready={choice.answered} isLastStep={false} onNext={onDone} />
      )}
    </div>
  );
}

function Step2Panel({
  level,
  kit,
  onDone,
}: {
  level: TaxFormLevel;
  kit: ActivityProps<TaxFormLevel>['kit'];
  onDone: () => void;
}) {
  const explanation = level.taxReturn.outcome === 'owe' ? strings.explainOwe : strings.explainRefund;
  const choice = useStepChoice<string>(kit, {
    answer: level.step2AnswerId,
    choiceCount: level.step2Choices.length,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
  });

  useEffect(() => {
    kit.setInstruction([strings.qStep2Outcome], { shown: [strings.instruction] });
  }, [kit]);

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
  const { taxReturn } = level;

  const documents = (
    <div className='lp-doc'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.slipTitle)}</h2>
        <p className='lp-doc-sub'>{level.person.name}</p>
      </div>
      <div className='lp-compare-grid'>
        {level.slips.map((slip) => (
          <div key={slip.employer.id} className='lp-card'>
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
          <tr data-highlight={step === 1 && level.step1Mode === 'combine-wages'}>
            <td>{t(strings.line1Wages)}</td>
            <td className='lp-num'>
              {step === 1 && level.step1Mode === 'combine-wages'
                ? t(strings.pendingEntry)
                : formatDollars(taxReturn.grossWagesCents)}
            </td>
          </tr>
          <tr>
            <td>{t(strings.line2Deduction)}</td>
            <td className='lp-num'>{formatDollars(taxReturn.standardDeductionCents)}</td>
          </tr>
          <tr data-highlight={step === 1 && level.step1Mode === 'taxable-income'}>
            <td>{t(strings.line3Taxable)}</td>
            <td className='lp-num'>
              {step === 1 ? t(strings.pendingEntry) : formatDollars(taxReturn.taxableIncomeCents)}
            </td>
          </tr>
          <tr data-highlight={step === 2}>
            <td>{t(strings.line4Owed)}</td>
            <td className='lp-num'>{formatDollars(taxReturn.taxOwedCents)}</td>
          </tr>
          <tr data-highlight={step === 2}>
            <td>{t(strings.line5Withheld)}</td>
            <td className='lp-num'>{formatDollars(taxReturn.taxWithheldCents)}</td>
          </tr>
          <tr data-emphasis='total'>
            <td>{t(strings.line6Result)}</td>
            <td className='lp-num'>{t(strings.pendingEntry)}</td>
          </tr>
        </tbody>
      </table>
      <p className='lp-note'>{t(strings.ratesLine2)}</p>
    </div>
  );

  const taskPane =
    step === 1 ? (
      <Step1Panel level={level} kit={kit} onDone={() => setStep(2)} />
    ) : (
      <Step2Panel level={level} kit={kit} onDone={() => kit.roundComplete({ choices: level.step2Choices.length })} />
    );

  return <LifePrepWorkspace document={documents} task={taskPane} />;
}
