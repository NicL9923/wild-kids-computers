import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { formatInteger, formatPercent, sayInteger, sayPercent } from '../../math/sayNumber.ts';
import type { PercentLevel } from './level.ts';
import './percentLine.css';
import { strings } from './strings.ts';

function whyForWrong(level: PercentLevel, choice: number): SpokenHandle {
  if (level.mode === 'find-part' && choice === level.percent) return strings.whyPercentNotAmount;
  if (level.mode === 'find-whole') return strings.whyFindWhole;
  return strings.whyUseBenchmark;
}

/**
 * Percent line: a double number line showing 0..whole on the top track and 0%..100% on the bottom
 * track, aligned at the marked percent so children see percents as proportional parts of a whole.
 */
export default function PercentLineActivity({ level, kit }: ActivityProps<PercentLevel>) {
  const { mode, percent, whole, part, tickStep, answer, choicesArePercent } = level;

  const sentence: SpokenHandle[] = [
    ...sayPercent(percent),
    strings.ofWord,
    ...sayInteger(whole),
    strings.isWord,
    ...sayInteger(part),
  ];

  const round = useChoiceRound<number>(kit, {
    choices: level.choices.length,
    answer,
    onRight: [...sentence, feedback.thatsIt],
    onWrong: (choice) => (choicesArePercent ? sayPercent(choice) : sayInteger(choice)),
    whyOnWrong: (choice) => whyForWrong(level, choice),
    explain: [[strings.whyUseBenchmark], sentence],
  });

  useEffect(() => {
    if (mode === 'find-percent') kit.setInstruction(strings.percentInstruction);
    else if (mode === 'find-whole') kit.setInstruction(strings.wholeInstruction);
    else kit.setInstruction(strings.partInstruction);
  }, [kit, mode]);

  const ticks = Array.from({ length: Math.round(100 / tickStep) + 1 }, (_, i) => i * tickStep);
  const PAD_LEFT = 86;
  const PAD_RIGHT = 108;
  const WIDTH = 860;
  const TRACK = WIDTH - PAD_LEFT - PAD_RIGHT;
  const xAt = (p: number) => PAD_LEFT + (p / 100) * TRACK;
  const pctLeft = (p: number) => `${String((xAt(p) / WIDTH) * 100)}%`;

  return (
    <div className='math-stage pl-stage' data-mode={mode}>
      <div className='math-board pl-board'>
        <p className='math-sentence pl-prompt'>
          <span>
            {mode === 'find-percent' ? (
              <Blank value={formatPercent(percent)} filled={round.answered} />
            ) : (
              formatPercent(percent)
            )}
          </span>
          <span className='pl-word'>{t(strings.ofWord)}</span>
          <span>{mode === 'find-whole' ? <Blank value={whole} filled={round.answered} /> : formatInteger(whole)}</span>
          <span className='pl-word'>{t(strings.isWord)}</span>
          <span>{mode === 'find-part' ? <Blank value={part} filled={round.answered} /> : formatInteger(part)}</span>
        </p>

        <div className='pl-double-line'>
          <div className='pl-track-labels'>
            <span className='pl-track-name'>{t(strings.amountLabel)}</span>
            <span className='pl-track-name'>{t(strings.percentLabel)}</span>
          </div>

          <div className='pl-line-wrap'>
            <svg viewBox={`0 0 ${String(WIDTH)} 248`} className='pl-svg' aria-hidden='true' focusable='false'>
              {/* Shaded progress fill up to the target percent */}
              <rect x={PAD_LEFT} y='76' width={(percent / 100) * TRACK} height='20' rx='10' className='pl-fill' />
              <rect x={PAD_LEFT} y='152' width={(percent / 100) * TRACK} height='20' rx='10' className='pl-fill' />

              {/* Top track (Amount) and bottom track (Percent) */}
              <line x1={PAD_LEFT} y1='86' x2={PAD_LEFT + TRACK} y2='86' className='pl-axis' />
              <line x1={PAD_LEFT} y1='162' x2={PAD_LEFT + TRACK} y2='162' className='pl-axis' />

              {/* Aligned ticks */}
              {ticks.map((p) => {
                const x = xAt(p);
                const isMajor = p === 0 || p === 50 || p === 100;
                return (
                  <g key={p}>
                    <line
                      x1={x}
                      y1={isMajor ? 68 : 75}
                      x2={x}
                      y2={isMajor ? 104 : 97}
                      className={isMajor ? 'pl-tick pl-tick-major' : 'pl-tick'}
                    />
                    <line
                      x1={x}
                      y1={isMajor ? 144 : 151}
                      x2={x}
                      y2={isMajor ? 180 : 173}
                      className={isMajor ? 'pl-tick pl-tick-major' : 'pl-tick'}
                    />
                  </g>
                );
              })}

              {/* Vertical connector at target percent */}
              <line x1={xAt(percent)} y1='86' x2={xAt(percent)} y2='162' className='pl-connector' />
              <circle cx={xAt(percent)} cy='86' r='11' className='pl-marker' />
              <circle cx={xAt(percent)} cy='162' r='11' className='pl-marker' />

              {/* Fixed end labels placed outside the track ends so badges at 10% or 90% never collide */}
              <text x={PAD_LEFT - 16} y='95' textAnchor='end' className='pl-num'>
                {formatInteger(0)}
              </text>
              <text x={PAD_LEFT + TRACK + 16} y='95' textAnchor='start' className='pl-num'>
                {mode === 'find-whole' && !round.answered ? '?' : formatInteger(whole)}
              </text>
              <text x={PAD_LEFT - 16} y='171' textAnchor='end' className='pl-num'>
                {formatPercent(0)}
              </text>
              <text x={PAD_LEFT + TRACK + 16} y='171' textAnchor='start' className='pl-num'>
                {formatPercent(100)}
              </text>
            </svg>

            {/* Target top badge (amount) */}
            <span className='pl-badge pl-badge-top' style={{ left: pctLeft(percent) }}>
              {mode === 'find-part' && !round.answered ? '?' : formatInteger(part)}
            </span>

            {/* Target bottom badge (percent) */}
            <span className='pl-badge pl-badge-bottom' style={{ left: pctLeft(percent) }}>
              {mode === 'find-percent' && !round.answered ? '?' : formatPercent(percent)}
            </span>
          </div>
        </div>
      </div>

      <ChoiceRow
        kind='number'
        label={t(strings.choicesLabel)}
        items={level.choices.map((value) => ({
          key: value,
          content: choicesArePercent ? formatPercent(value) : formatInteger(value),
          say: choicesArePercent ? sayPercent(value) : sayInteger(value),
          why: whyForWrong(level, value),
        }))}
        round={round}
        kit={kit}
      />
    </div>
  );
}
