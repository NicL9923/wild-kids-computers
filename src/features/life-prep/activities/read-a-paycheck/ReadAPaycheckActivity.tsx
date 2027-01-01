import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { hoursAtRate } from '../../shared/format.ts';
import { LifePrepFooter, LifePrepWhy, LifePrepWorkspace, PerforatedEdge } from '../../shared/LifePrepWorkspace.tsx';
import { strings as shared } from '../../shared/strings.ts';
import { useStepChoice } from '../../shared/useStepChoice.ts';
import { formatCents } from '../../town/money.ts';
import type { PaycheckAsk, PaycheckLevel } from './level.ts';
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

function whyWrongFor(level: PaycheckLevel, pickedKey: string): SpokenHandle {
  if (level.ask === 'slip') {
    switch (pickedKey) {
      case 'regular':
        return strings.whySlipRegularOk;
      case 'overtime':
        return strings.whySlipOvertimeOk;
      case 'deductions':
        return strings.whySlipDeductionsOk;
      default:
        return strings.whySlipNetOk;
    }
  }
  const picked = Number(pickedKey);
  switch (level.ask) {
    case 'gross':
      if (picked === level.actual.netPayCents) return strings.whyGrossPickedNet;
      return level.actual.overtimeHours > 0 ? strings.whyGrossOvertime : strings.whyGrossGeneral;
    case 'net':
      if (picked === level.actual.grossPayCents) return strings.whyNetPickedGross;
      if (picked > level.actual.grossPayCents) return strings.whyNetTooHigh;
      return strings.whyNetGeneral;
    case 'deductions':
      return strings.whyDeductionsGeneral;
    case 'overtime':
      return picked === level.actual.overtimeHours * level.actual.hourlyRateCents
        ? strings.whyOvertimeBaseRate
        : strings.whyOvertimeGeneral;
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
    whyWrong: (picked) => whyWrongFor(level, picked),
  });

  useEffect(() => {
    kit.setInstruction([strings.instruction, question], { shown: [strings.instruction] });
  }, [kit, question]);

  const { printed } = level;
  const isSlipMode = level.ask === 'slip';
  const showBlank = (target: PaycheckAsk) => level.ask === target;

  function amountCell(target: PaycheckAsk, cents: number, negative = false) {
    const formatted = formatCents(negative ? -cents : cents);
    if (!showBlank(target)) return formatted;
    return (
      <span className='lp-blank-box' data-blank={target} data-filled={choice.answered}>
        {choice.answered ? formatted : t(shared.fillBlank)}
      </span>
    );
  }

  const stubHeader = (
    <>
      <PerforatedEdge position='top' />
      <div className='lp-doc-head'>
        <div className='lp-doc-title-row'>
          <svg className='lp-doc-emblem' viewBox='0 0 24 24' aria-hidden='true'>
            <rect x='2' y='4' width='20' height='16' rx='3' fill='none' stroke='currentColor' strokeWidth='2' />
            <path d='M6 9h7M6 13h5M16 9v6' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
          </svg>
          <h2 className='lp-doc-title'>{t(strings.docTitle)}</h2>
        </div>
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
    </>
  );

  const payStubDoc = isSlipMode ? (
    <div className='lp-doc' data-paper='paystub'>
      {stubHeader}
      <fieldset className='lp-stub-rows' aria-label={t(strings.docTitle)}>
        <button type='button' className='lp-stub-row-btn' data-choice='regular' {...choice.buttonProps('regular')}>
          <span>{t(strings.regularPay)}</span>
          <span className='lp-note'>{hoursAtRate(printed.regularHours, formatCents(printed.hourlyRateCents))}</span>
          <span className='lp-num'>{formatCents(printed.regularPayCents)}</span>
        </button>

        {printed.overtimeHours > 0 && (
          <button type='button' className='lp-stub-row-btn' data-choice='overtime' {...choice.buttonProps('overtime')}>
            <span>{t(strings.overtimePay)}</span>
            <span className='lp-note'>
              {hoursAtRate(printed.overtimeHours, formatCents(printed.overtimeRateCents))}
            </span>
            <span className='lp-num'>{formatCents(printed.overtimePayCents)}</span>
          </button>
        )}

        <div className='lp-stub-row' data-emphasis='total'>
          <span>{t(strings.grossPay)}</span>
          <span />
          <span className='lp-num'>{formatCents(printed.grossPayCents)}</span>
        </div>

        <div className='lp-stub-row'>
          <span>{t(strings.federalTax)}</span>
          <span />
          <span className='lp-num'>{formatCents(-printed.federalTaxCents)}</span>
        </div>
        <div className='lp-stub-row'>
          <span>{t(strings.stateTax)}</span>
          <span />
          <span className='lp-num'>{formatCents(-printed.stateTaxCents)}</span>
        </div>
        <div className='lp-stub-row'>
          <span>
            {t(strings.socialSecurity)}
            <span className='lp-row-hint'>{t(strings.socialSecurityRole)}</span>
          </span>
          <span />
          <span className='lp-num'>{formatCents(-printed.socialSecurityCents)}</span>
        </div>
        <div className='lp-stub-row'>
          <span>
            {t(strings.medicare)}
            <span className='lp-row-hint'>{t(strings.medicareRole)}</span>
          </span>
          <span />
          <span className='lp-num'>{formatCents(-printed.medicareCents)}</span>
        </div>
        {printed.healthBenefitCents > 0 && (
          <div className='lp-stub-row'>
            <span>{t(strings.healthPlan)}</span>
            <span />
            <span className='lp-num'>{formatCents(-printed.healthBenefitCents)}</span>
          </div>
        )}

        <button
          type='button'
          className='lp-stub-row-btn'
          data-choice='deductions'
          {...choice.buttonProps('deductions')}
        >
          <span>{t(strings.totalDeductions)}</span>
          <span />
          <span className='lp-num'>{formatCents(-printed.totalDeductionsCents)}</span>
        </button>

        <button type='button' className='lp-stub-row-btn' data-choice='net' {...choice.buttonProps('net')}>
          <span>{t(strings.netPay)}</span>
          <span />
          <span className='lp-num'>{formatCents(printed.netPayCents)}</span>
        </button>
      </fieldset>
      <PerforatedEdge position='bottom' />
    </div>
  ) : (
    <div className='lp-doc' data-paper='paystub'>
      {stubHeader}
      <table className='lp-table'>
        <thead>
          <tr>
            <th>{t(strings.colLine)}</th>
            <th>{t(strings.colDetail)}</th>
            <th className='lp-num'>{t(strings.colAmount)}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t(strings.regularPay)}</td>
            <td>{hoursAtRate(printed.regularHours, formatCents(printed.hourlyRateCents))}</td>
            <td className='lp-num'>{formatCents(printed.regularPayCents)}</td>
          </tr>
          {printed.overtimeHours > 0 && (
            <tr data-highlight={showBlank('overtime')}>
              <td>{t(strings.overtimePay)}</td>
              <td>{hoursAtRate(printed.overtimeHours, formatCents(printed.overtimeRateCents))}</td>
              <td className='lp-num'>{amountCell('overtime', printed.overtimePayCents)}</td>
            </tr>
          )}
          <tr data-emphasis='total' data-highlight={showBlank('gross')}>
            <td colSpan={2}>{t(strings.grossPay)}</td>
            <td className='lp-num'>{amountCell('gross', printed.grossPayCents)}</td>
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
            <td colSpan={2}>
              {t(strings.socialSecurity)}
              <span className='lp-row-hint'>{t(strings.socialSecurityRole)}</span>
            </td>
            <td className='lp-num'>{formatCents(-printed.socialSecurityCents)}</td>
          </tr>
          <tr>
            <td colSpan={2}>
              {t(strings.medicare)}
              <span className='lp-row-hint'>{t(strings.medicareRole)}</span>
            </td>
            <td className='lp-num'>{formatCents(-printed.medicareCents)}</td>
          </tr>
          {printed.healthBenefitCents > 0 && (
            <tr>
              <td colSpan={2}>{t(strings.healthPlan)}</td>
              <td className='lp-num'>{formatCents(-printed.healthBenefitCents)}</td>
            </tr>
          )}
          <tr data-emphasis='total' data-highlight={showBlank('deductions')}>
            <td colSpan={2}>{t(strings.totalDeductions)}</td>
            <td className='lp-num'>{amountCell('deductions', printed.totalDeductionsCents, true)}</td>
          </tr>
          <tr data-emphasis='total' data-highlight={showBlank('net')}>
            <td colSpan={2}>{t(strings.netPay)}</td>
            <td className='lp-num'>{amountCell('net', printed.netPayCents)}</td>
          </tr>
        </tbody>
      </table>
      <PerforatedEdge position='bottom' />
    </div>
  );

  const taskPane = (
    <div className='lp-task-card'>
      <p className='lp-question'>{t(question)}</p>
      {isSlipMode ? (
        <div className='lp-card'>
          <h3 className='lp-card-title'>{t(strings.slipChecklistTitle)}</h3>
          <p className='lp-note'>{t(strings.slipCheck1)}</p>
          {printed.overtimeHours > 0 && <p className='lp-note'>{t(strings.slipCheck2)}</p>}
          <p className='lp-note'>{t(strings.slipCheck3)}</p>
        </div>
      ) : (
        <fieldset className='lp-choices' aria-label={t(shared.answersLabel)}>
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

  return <LifePrepWorkspace document={payStubDoc} task={taskPane} />;
}
