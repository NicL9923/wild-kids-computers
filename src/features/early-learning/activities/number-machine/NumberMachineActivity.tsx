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

/** Original quiet SVG of the rule machine: input funnel, geared body, and output chute. */
function MachineArt({ answered, reducedMotion }: { answered: boolean; reducedMotion: boolean }) {
  return (
    <svg
      viewBox='0 0 680 300'
      className='nm-art'
      data-answered={answered}
      data-reduced-motion={reducedMotion}
      aria-hidden='true'
      focusable='false'
    >
      {/* Conveyor rails running into and out of the machine */}
      <rect x='18' y='136' width='180' height='36' rx='18' className='nm-svg-belt' />
      <rect x='482' y='136' width='180' height='36' rx='18' className='nm-svg-belt' />

      {/* Subtle directional chevrons moving left to right along the belts */}
      <g className='nm-svg-chevrons'>
        <path d='M138 145 L149 154 L138 163' />
        <path d='M156 145 L167 154 L156 163' />
        <path d='M514 145 L525 154 L514 163' />
        <path d='M532 145 L543 154 L532 163' />
      </g>

      {/* Left input funnel mouth */}
      <polygon points='172,102 214,116 214,192 172,206' className='nm-svg-chute' />
      {/* Right output chute mouth */}
      <polygon points='466,116 508,102 508,206 466,192' className='nm-svg-chute' />

      {/* Top antenna lamp */}
      <line x1='340' y1='26' x2='340' y2='52' className='nm-svg-stroke' />
      <circle cx='340' cy='22' r='10' className='nm-svg-lamp' />

      {/* Machine feet */}
      <rect x='236' y='252' width='36' height='22' rx='8' className='nm-svg-foot' />
      <rect x='408' y='252' width='36' height='22' rx='8' className='nm-svg-foot' />

      {/* Main machine housing */}
      <rect x='204' y='52' width='272' height='206' rx='30' className='nm-svg-body' />

      {/* Meshing gears tucked neatly into the top corners of the housing */}
      <g className='nm-svg-gear nm-gear-left'>
        <circle cx='242' cy='90' r='15' />
        <circle cx='242' cy='90' r='5' className='nm-svg-gear-hub' />
        <path d='M242 70 V76 M242 104 V110 M222 90 H228 M256 90 H262 M228 76 L232 80 M252 100 L256 104 M256 76 L252 80 M232 100 L228 104' />
      </g>
      <g className='nm-svg-gear nm-gear-right'>
        <circle cx='438' cy='90' r='12' />
        <circle cx='438' cy='90' r='4' className='nm-svg-gear-hub' />
        <path d='M438 74 V79 M438 101 V106 M422 90 H427 M449 90 H454 M427 79 L430 82 M446 98 L449 101 M449 79 L446 82 M430 98 L427 101' />
      </g>

      {/* Corner rivets */}
      <circle cx='226' cy='236' r='4.5' className='nm-svg-rivet' />
      <circle cx='454' cy='236' r='4.5' className='nm-svg-rivet' />
    </svg>
  );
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
        <div className='nm-layout'>
          <div className='nm-machine' aria-label={t(strings.machineLabel)}>
            <MachineArt answered={round.answered} reducedMotion={kit.reducedMotion} />
            <div className='nm-overlay'>
              <div className='nm-hopper nm-hopper-in'>
                <span className='nm-tag'>{t(strings.inLabel)}</span>
                {level.mode === 'input' ? (
                  <Blank value={level.askInput} filled={round.answered} className='nm-blank' />
                ) : level.mode === 'output' ? (
                  <span className='nm-val'>{formatInteger(level.askInput)}</span>
                ) : (
                  <span className='nm-val'>{formatInteger(level.rows[0]?.input ?? 0)}</span>
                )}
              </div>

              <div className='nm-window' data-hidden={isRuleMode && !round.answered}>
                <span className='nm-tag'>{t(strings.ruleLabel)}</span>
                <span className='nm-rule-text'>
                  {isRuleMode && !round.answered ? t(math.unknown) : formatRule(level.rule)}
                </span>
              </div>

              <div className='nm-hopper nm-hopper-out'>
                <span className='nm-tag'>{t(strings.outLabel)}</span>
                {level.mode === 'output' ? (
                  <Blank value={level.askOutput} filled={round.answered} className='nm-blank' />
                ) : level.mode === 'input' ? (
                  <span className='nm-val'>{formatInteger(level.askOutput)}</span>
                ) : (
                  <span className='nm-val'>{formatInteger(level.rows[0]?.output ?? 0)}</span>
                )}
              </div>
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
