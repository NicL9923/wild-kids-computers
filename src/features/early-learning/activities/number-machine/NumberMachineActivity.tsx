import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import { strings as math } from '../../math/strings.ts';
import type { MachineLevel, MachineRule } from './level.ts';
import './numberMachine.css';
import { strings } from './strings.ts';

function formatRule(rule: MachineRule): string {
  if (rule.op === 'add') return `${t(math.plus)} ${formatInteger(rule.a)}`;
  if (rule.op === 'sub') return `${t(math.minus)} ${formatInteger(rule.a)}`;
  if (rule.op === 'mul') return `${t(math.times)} ${formatInteger(rule.a)}`;
  return `${t(math.times)} ${formatInteger(rule.a)} ${t(math.plus)} ${formatInteger(rule.b)}`;
}

function speakRule(rule: MachineRule): SpokenHandle[] {
  if (rule.op === 'add') return [strings.addWord, ...sayInteger(rule.a)];
  if (rule.op === 'sub') return [strings.takeAwayWord, ...sayInteger(rule.a)];
  if (rule.op === 'mul') return [strings.timesWord, ...sayInteger(rule.a)];
  return [strings.timesWord, ...sayInteger(rule.a), strings.thenPlus, ...sayInteger(rule.b)];
}

/**
 * Input-and-output rule machine: predicts outputs, discovers hidden rules from a table, and works
 * backward to solve one-step equations.
 */
export default function NumberMachineActivity({ level, kit }: ActivityProps<MachineLevel>) {
  const isRuleMode = level.mode === 'rule';
  const answerKey: string | number = isRuleMode
    ? level.rule.id
    : level.mode === 'output'
      ? level.askOutput
      : level.askInput;

  const round = useChoiceRound<string | number>(kit, {
    choices: isRuleMode ? level.ruleChoices.length : level.numberChoices.length,
    answer: answerKey,
    onRight: isRuleMode
      ? [...speakRule(level.rule), feedback.thatsIt]
      : [...sayInteger(level.mode === 'output' ? level.askOutput : level.askInput), feedback.thatsIt],
    whyOnWrong: () => {
      if (isRuleMode) return strings.whyCheckEveryRow;
      if (level.mode === 'input') return strings.whyWorkBackward;
      return undefined;
    },
    explain: isRuleMode
      ? [speakRule(level.rule)]
      : [speakRule(level.rule), sayInteger(level.mode === 'output' ? level.askOutput : level.askInput)],
  });

  useEffect(() => {
    const prompt =
      level.mode === 'output'
        ? strings.outputInstruction
        : level.mode === 'rule'
          ? strings.ruleInstruction
          : strings.inputInstruction;
    kit.setInstruction(prompt);
  }, [kit, level.mode]);

  return (
    <div className='math-stage nm-stage' data-mode={level.mode}>
      <div className='math-board nm-board'>
        <div className='nm-diagram' aria-label={t(strings.machineLabel)}>
          <div className='nm-hopper'>
            <span className='nm-tag'>{t(strings.inLabel)}</span>
            {level.mode === 'input' ? (
              <Blank value={level.askInput} filled={round.answered} />
            ) : level.mode === 'output' ? (
              <span className='nm-val'>{formatInteger(level.askInput)}</span>
            ) : (
              <span className='nm-val'>{formatInteger(level.rows[0]?.input ?? 0)}</span>
            )}
          </div>
          <span className='nm-arrow' aria-hidden='true'>
            {t(strings.arrow)}
          </span>
          <div className='nm-box' data-hidden={isRuleMode && !round.answered}>
            <span className='nm-tag'>{t(strings.ruleLabel)}</span>
            <span className='nm-rule-text'>
              {isRuleMode && !round.answered ? t(math.unknown) : formatRule(level.rule)}
            </span>
          </div>
          <span className='nm-arrow' aria-hidden='true'>
            {t(strings.arrow)}
          </span>
          <div className='nm-hopper'>
            <span className='nm-tag'>{t(strings.outLabel)}</span>
            {level.mode === 'output' ? (
              <Blank value={level.askOutput} filled={round.answered} />
            ) : level.mode === 'input' ? (
              <span className='nm-val'>{formatInteger(level.askOutput)}</span>
            ) : (
              <span className='nm-val'>{formatInteger(level.rows[0]?.output ?? 0)}</span>
            )}
          </div>
        </div>

        <table className='nm-table'>
          <thead>
            <tr>
              <th>{t(strings.inLabel)}</th>
              <th>{t(strings.outLabel)}</th>
            </tr>
          </thead>
          <tbody>
            {level.rows.map((row) => (
              <tr key={row.input}>
                <td>{formatInteger(row.input)}</td>
                <td>{formatInteger(row.output)}</td>
              </tr>
            ))}
            {level.mode !== 'rule' && (
              <tr className='nm-ask-row'>
                <td>
                  {level.mode === 'input'
                    ? round.answered
                      ? formatInteger(level.askInput)
                      : t(math.unknown)
                    : formatInteger(level.askInput)}
                </td>
                <td>
                  {level.mode === 'output'
                    ? round.answered
                      ? formatInteger(level.askOutput)
                      : t(math.unknown)
                    : formatInteger(level.askOutput)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isRuleMode ? (
        <ChoiceRow
          kind='word'
          label={t(strings.choicesLabel)}
          items={level.ruleChoices.map((rule) => ({
            key: rule.id,
            content: formatRule(rule),
            say: speakRule(rule),
            why: strings.whyCheckEveryRow,
          }))}
          round={round}
          kit={kit}
        />
      ) : (
        <ChoiceRow
          kind='number'
          label={t(strings.choicesLabel)}
          items={integerItems(level.numberChoices, () =>
            level.mode === 'input' ? strings.whyWorkBackward : undefined,
          )}
          round={round}
          kit={kit}
        />
      )}
    </div>
  );
}
