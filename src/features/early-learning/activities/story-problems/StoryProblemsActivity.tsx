import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import { strings as math } from '../../math/strings.ts';
import type { StoryLevel } from './level.ts';
import { strings } from './strings.ts';
import './storyProblems.css';

function storySpeech(level: StoryLevel): SpokenHandle[] {
  if (level.mode === 'part-whole') {
    return [
      strings.thereAre,
      ...sayInteger(level.first),
      strings.inAll,
      ...sayInteger(level.second),
      strings.inFirstBox,
    ];
  }
  if (level.mode === 'compare') {
    return [
      strings.topRowHas,
      ...sayInteger(level.first),
      strings.bottomRowHas,
      ...sayInteger(level.second),
      strings.howManyMore,
    ];
  }
  if (level.action === 'joined') {
    return [
      strings.someAtStart,
      ...sayInteger(level.second),
      level.first === 1 ? strings.moreJoinedOne : strings.moreJoined,
      ...sayInteger(level.first),
      strings.howManyStart,
    ];
  }
  return [
    strings.someAtStart,
    ...sayInteger(level.second),
    level.first === 1 ? strings.wentAwayOne : strings.wentAway,
    ...sayInteger(level.first),
    strings.howManyStart,
  ];
}

function whyForWrong(level: StoryLevel, choice: number): SpokenHandle | undefined {
  if (level.mode === 'part-whole' && choice >= level.first) return strings.whyBiggerThanWhole;
  if (level.mode === 'compare' && choice === level.first + level.second) return strings.whyAddedBothRows;
  if (level.mode === 'start-unknown') {
    if (level.action === 'joined' && choice >= level.first) return strings.whyCheckStartSize;
    if (level.action === 'left' && choice <= level.first) return strings.whyCheckStartSize;
  }
  return undefined;
}

function explainEquation(level: StoryLevel): SpokenHandle[] {
  if (level.mode === 'part-whole') {
    return [
      ...sayInteger(level.second),
      math.plus,
      ...sayInteger(level.answer),
      math.equals,
      ...sayInteger(level.first),
    ];
  }
  if (level.mode === 'compare') {
    return [
      ...sayInteger(level.first),
      math.minus,
      ...sayInteger(level.second),
      math.equals,
      ...sayInteger(level.answer),
    ];
  }
  if (level.action === 'joined') {
    return [
      ...sayInteger(level.answer),
      math.plus,
      ...sayInteger(level.second),
      math.equals,
      ...sayInteger(level.first),
    ];
  }
  return [
    ...sayInteger(level.answer),
    math.minus,
    ...sayInteger(level.second),
    math.equals,
    ...sayInteger(level.first),
  ];
}

/** Compact cluster of emoji counters, capped visually so large counts stay crisp on small screens. */
function CounterCluster({
  count,
  kind,
  highlightFrom,
}: {
  count: number;
  kind: StoryLevel['kind'];
  highlightFrom?: number | undefined;
}) {
  return (
    <div className='stp-icons' data-count={count}>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className='stp-icon'
          data-extra={highlightFrom !== undefined && index >= highlightFrom ? 'true' : undefined}
        >
          <Emoji id={kind} decorative className='stp-emoji' />
        </span>
      ))}
    </div>
  );
}

/**
 * Story problems with one clear diagram per problem type: part-part-whole bars, aligned comparison
 * rows, or start-change-end boxes. Children can also tap to place test counters into the missing
 * box to reason visually before picking the number.
 */
export default function StoryProblemsActivity({ level, kit }: ActivityProps<StoryLevel>) {
  const [placed, setPlaced] = useState(0);
  const equation = explainEquation(level);

  const round = useChoiceRound<number>(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [...equation, feedback.thatsIt],
    whyOnWrong: (choice) => whyForWrong(level, choice),
    explain: [equation],
  });

  useEffect(() => {
    kit.setInstruction(storySpeech(level));
  }, [kit, level]);

  function addOne(): void {
    if (round.answered || placed >= 20) return;
    const next = placed + 1;
    setPlaced(next);
    kit.play('tap');
    void kit.speak(numberHandle(next));
  }

  function clearCounters(): void {
    if (round.answered || placed === 0) return;
    setPlaced(0);
    kit.play('tap');
  }

  const shownInBlank = round.answered ? level.answer : placed;

  return (
    <div className='math-stage stp-stage' data-mode={level.mode}>
      <div className='math-board stp-board'>
        {level.mode === 'part-whole' && (
          <div className='stp-ppw'>
            <div className='stp-bar stp-whole'>
              <span className='stp-bar-label'>{t(strings.wholeLabel)}</span>
              <span className='stp-bar-num'>{formatInteger(level.first)}</span>
              {level.first <= 10 && <CounterCluster count={level.first} kind={level.kind} />}
            </div>
            <div className='stp-parts'>
              <div className='stp-bar stp-known'>
                <span className='stp-bar-label'>{t(strings.partLabel)}</span>
                <span className='stp-bar-num'>{formatInteger(level.second)}</span>
                <CounterCluster count={Math.min(level.second, 10)} kind={level.kind} />
              </div>
              <div className='stp-bar stp-missing'>
                <span className='stp-bar-label'>{t(strings.missingPartLabel)}</span>
                <Blank value={level.answer} filled={round.answered} />
                {shownInBlank > 0 && <CounterCluster count={Math.min(shownInBlank, 10)} kind={level.kind} />}
                {!round.answered && (
                  <div className='stp-counter-controls'>
                    <button
                      type='button'
                      className='stp-mini-btn'
                      data-action='add-counter'
                      aria-label={t(strings.addCounter)}
                      onClick={addOne}
                    >
                      {t(math.plus)}
                    </button>
                    {placed > 0 && (
                      <button
                        type='button'
                        className='stp-mini-btn stp-clear-btn'
                        data-action='clear-counters'
                        aria-label={t(strings.clearCounters)}
                        onClick={clearCounters}
                      >
                        {formatInteger(placed)}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {level.mode === 'compare' && (
          <div className='stp-compare'>
            <div className='stp-compare-row' data-row='top'>
              <span className='stp-row-head'>
                <span className='stp-bar-label'>{t(strings.topRowLabel)}</span>
                <span className='stp-bar-num'>{formatInteger(level.first)}</span>
              </span>
              <CounterCluster
                count={level.first}
                kind={level.kind}
                highlightFrom={round.hinted || round.answered ? level.second : undefined}
              />
            </div>
            <div className='stp-compare-row' data-row='bottom'>
              <span className='stp-row-head'>
                <span className='stp-bar-label'>{t(strings.bottomRowLabel)}</span>
                <span className='stp-bar-num'>{formatInteger(level.second)}</span>
              </span>
              <CounterCluster count={level.second} kind={level.kind} />
            </div>
          </div>
        )}

        {level.mode === 'start-unknown' && (
          <div className='stp-chain'>
            <div className='stp-chain-box stp-missing'>
              <span className='stp-bar-label'>{t(strings.startLabel)}</span>
              <Blank value={level.answer} filled={round.answered} />
            </div>
            <span className='stp-chain-op' aria-hidden='true'>
              {t(level.action === 'joined' ? math.plus : math.minus)}
            </span>
            <div className='stp-chain-box stp-known'>
              <span className='stp-bar-label'>{t(strings.changeLabel)}</span>
              <span className='stp-bar-num'>{formatInteger(level.second)}</span>
              {level.second <= 8 && <CounterCluster count={level.second} kind={level.kind} />}
            </div>
            <span className='stp-chain-op' aria-hidden='true'>
              {t(math.equals)}
            </span>
            <div className='stp-chain-box stp-whole'>
              <span className='stp-bar-label'>{t(strings.endLabel)}</span>
              <span className='stp-bar-num'>{formatInteger(level.first)}</span>
              {level.first <= 8 && <CounterCluster count={level.first} kind={level.kind} />}
            </div>
          </div>
        )}
      </div>

      <ChoiceRow
        kind='number'
        label={t(math.numbers)}
        items={integerItems(level.choices, (choice) => whyForWrong(level, choice))}
        round={round}
        kit={kit}
      />
    </div>
  );
}
