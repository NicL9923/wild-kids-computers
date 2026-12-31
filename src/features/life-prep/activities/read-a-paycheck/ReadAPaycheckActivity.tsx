import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { hoursAtRate } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWorkspace } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { formatCents } from '../../town/money.ts';
import type { PaycheckAsk, PaycheckLevel, SlipLineId } from './level.ts';
import { strings } from './strings.ts';

function questionFor(ask: PaycheckAsk): SpokenHandle {
  switch (ask) {
    case 'gross':
      return strings.qReadGross;
    case 'net':
      return strings.qReadNet;
    case 'deductions':
      return strings.qTotalDeductions;
    case 'overtime':
      return strings.qOvertimePay;
    case 'slip':
      return strings.qSpotSlip;
  }
}

function explanationFor(level: PaycheckLevel): SpokenHandle {
  switch (level.ask) {
    case 'gross':
      return strings.explainGross;
    case 'net':
      return strings.explainNet;
    case 'deductions':
      return strings.explainDeductions;
    case 'overtime':
      return strings.explainOvertime;
    case 'slip':
      switch (level.slipLine) {
        case 'regular':
          return strings.explainSlipRegular;
        case 'overtime':
          return strings.explainSlipOvertime;
        case 'deductions':
          return strings.explainSlipDeductions;
        case 'net':
        case null:
          return strings.explainSlipNet;
      }
  }
}

function slipLabel(line: SlipLineId): SpokenHandle {
  switch (line) {
    case 'regular':
      return strings.lineRegular;
    case 'overtime':
      return strings.lineOvertime;
    case 'deductions':
      return strings.lineDeductions;
    case 'net':
      return strings.lineNet;
  }
}

export default function ReadAPaycheckActivity({ level, kit }: ActivityProps<PaycheckLevel>) {
  const question = questionFor(level.ask);
  const explanation = explanationFor(level);
  const answerKey = level.ask === 'slip' ? (level.slipLine ?? 'net') : String(level.amountAnswer ?? 0);
  const choiceCount = level.ask === 'slip' ? level.slipChoices.length : level.amountChoices.length;

  const choice = useStepChoice<string>(kit, {
    answer: answerKey,
    choiceCount,
    onRight: [explanation],
    onHint: [shared.hereItIs, explanation],
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  const { printed } = level;
  const highlightSlip = (line: SlipLineId) => (choice.answered || choice.hinted) && level.slipLine === line;
  const highlightField = (target: PaycheckAsk) => (choice.answered || choice.hinted) && level.ask === target;

  const payStubDoc = (
    <div className='lp-doc'>
      <div className='lp-doc-head'>
        <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        <p className='lp-doc-sub'>{level.employer.name}</p>
      </div>
      <div className='lp-meta-grid'>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.employeeLabel)}</span>
          <span className='lp-meta-value'>{level.person.name}</span>
        </div>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.employerLabel)}</span>
          <span className='lp-meta-value'>{level.employer.role}</span>
        </div>
        <div className='lp-meta-item'>
          <span className='lp-meta-label'>{t(strings.payPeriodLabel)}</span>
          <span className='lp-meta-value'>{level.payPeriod}</span>
        </div>
      </div>

      <table className='lp-table'>
        <thead>
          <tr>
            <th>{t(strings.colLine)}</th>
            <th>{t(strings.colDetail)}</th>
            <th className='lp-num'>{t(strings.colAmount)}</th>
          </tr>
        </thead>
        <tbody>
          <tr data-highlight={highlightSlip('regular')}>
            <td>{t(strings.regularPay)}</td>
            <td>{hoursAtRate(printed.regularHours, formatCents(printed.hourlyRateCents))}</td>
            <td className='lp-num'>{formatCents(printed.regularPayCents)}</td>
          </tr>
          {printed.overtimeHours > 0 && (
            <tr data-highlight={highlightSlip('overtime') || highlightField('overtime')}>
              <td>{t(strings.overtimePay)}</td>
              <td>{hoursAtRate(printed.overtimeHours, formatCents(printed.overtimeRateCents))}</td>
              <td className='lp-num'>{formatCents(printed.overtimePayCents)}</td>
            </tr>
          )}
          <tr data-emphasis='total' data-highlight={highlightField('gross')}>
            <td colSpan={2}>{t(strings.grossPay)}</td>
            <td className='lp-num'>{formatCents(printed.grossPayCents)}</td>
          </tr>
          <tr>
            <td colSpan={2}>{t(strings.federalTax)}</td>
            <td className='lp-num'>{formatCents(-printed.federalTaxCents)}</td>
          </tr>
          <tr>
            <td colSpan={2}>{t(strings.stateTax)}</td>
            <td className='lp-num'>{formatCents(-printed.stateTaxCents)}</td>
          </tr>
          <tr>
            <td colSpan={2}>{t(strings.socialSecurity)}</td>
            <td className='lp-num'>{formatCents(-printed.socialSecurityCents)}</td>
          </tr>
          <tr>
            <td colSpan={2}>{t(strings.medicare)}</td>
            <td className='lp-num'>{formatCents(-printed.medicareCents)}</td>
          </tr>
          {printed.healthBenefitCents > 0 && (
            <tr>
              <td colSpan={2}>{t(strings.healthPlan)}</td>
              <td className='lp-num'>{formatCents(-printed.healthBenefitCents)}</td>
            </tr>
          )}
          <tr data-emphasis='total' data-highlight={highlightSlip('deductions') || highlightField('deductions')}>
            <td colSpan={2}>{t(strings.totalDeductions)}</td>
            <td className='lp-num'>{formatCents(-printed.totalDeductionsCents)}</td>
          </tr>
          <tr data-emphasis='total' data-highlight={highlightSlip('net') || highlightField('net')}>
            <td colSpan={2}>{t(strings.netPay)}</td>
            <td className='lp-num'>{formatCents(printed.netPayCents)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      <fieldset className='lp-choices' aria-label={t(shared.answersLabel)}>
        {level.ask === 'slip'
          ? level.slipChoices.map((line) => (
              <button key={line} type='button' className='lp-choice' data-choice={line} {...choice.buttonProps(line)}>
                <span>{t(slipLabel(line))}</span>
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

  return <LifePrepWorkspace document={payStubDoc} task={taskPane} />;
}
