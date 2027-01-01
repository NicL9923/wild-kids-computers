import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import { strings as math } from '../../math/strings.ts';
import type { StoryLevel, StorySetting } from './level.ts';
import { strings } from './strings.ts';
import './storyProblems.css';

const COMPARE_NAMES: Readonly<Record<StorySetting, readonly [StringHandle, StringHandle]>> = {
  pond: [strings.miaName, strings.leoName],
  log: [strings.noraName, strings.samName],
  orchard: [strings.noraName, strings.benName],
  kitchen: [strings.leoName, strings.avaName],
  garden: [strings.avaName, strings.eliName],
  beach: [strings.eliName, strings.zoeName],
  picnic: [strings.benName, strings.miaName],
  treehouse: [strings.zoeName, strings.leoName],
};

/** Full spoken story for every setting and problem type. */
export function storySpeech(level: StoryLevel): SpokenHandle[] {
  const { setting, mode: storyType, first, second } = level;
  const n1 = sayInteger(first);
  const n2 = sayInteger(second);

  switch (setting) {
    case 'pond':
      switch (storyType) {
        case 'separate':
          return [...n1, strings.pondSat, ...n2, strings.pondSwamAway];
        case 'join-result':
          return [...n1, strings.pondSat, ...n2, strings.pondMoreSwamNow];
        case 'join-part':
          return [...n2, strings.pondJoinMid, ...n1, strings.pondJoinAsk];
        case 'compare':
          return [strings.pondCompareA, ...n1, strings.pondCompareMid, ...n2, strings.pondCompareAsk];
        case 'start-joined':
          return [strings.pondStartSome, ...n2, strings.moreJoinedInAll, ...n1, strings.pondStartEnd];
        case 'start-left':
          return [strings.pondStartSome, ...n2, strings.pondStartSwam, ...n1, strings.pondStartStill];
      }
    case 'log':
      switch (storyType) {
        case 'separate':
          return [...n1, strings.logSat, ...n2, strings.logHoppedAway];
        case 'join-result':
          return [...n1, strings.logSat, ...n2, strings.logMoreHoppedNow];
        case 'join-part':
          return [...n2, strings.logJoinMid, ...n1, strings.logJoinAsk];
        case 'compare':
          return [strings.logCompareA, ...n1, strings.logCompareMid, ...n2, strings.logCompareAsk];
        case 'start-joined':
          return [strings.logStartSome, ...n2, strings.logStartMore, ...n1, strings.logStartEnd];
        case 'start-left':
          return [strings.logStartSome, ...n2, strings.logStartOff, ...n1, strings.logStartEnd];
      }
    case 'orchard':
      switch (storyType) {
        case 'separate':
          return [strings.orchardPicked, ...n1, strings.orchardShareMid, ...n2, strings.orchardShareAsk];
        case 'join-result':
          return [strings.orchardPicked, ...n1, strings.orchardMoreMid, ...n2, strings.orchardMoreAsk];
        case 'join-part':
          return [strings.orchardJoinStart, ...n2, strings.orchardJoinMid, ...n1, strings.orchardJoinAsk];
        case 'compare':
          return [strings.orchardPicked, ...n1, strings.orchardCompareMid, ...n2, strings.orchardCompareAsk];
        case 'start-joined':
          return [strings.orchardStartSome, ...n2, strings.orchardStartMore, ...n1, strings.orchardStartEnd];
        case 'start-left':
          return [strings.orchardStartGaveSome, ...n2, strings.orchardStartGaveMid, ...n1, strings.orchardStartEnd];
      }
    case 'kitchen':
      switch (storyType) {
        case 'separate':
          return [strings.kitchenBaked, ...n1, strings.kitchenAteMid, ...n2, strings.kitchenAteAsk];
        case 'join-result':
          return [strings.kitchenBaked, ...n1, strings.kitchenMoreMid, ...n2, strings.kitchenMoreAsk];
        case 'join-part':
          return [strings.kitchenJoinStart, ...n2, strings.kitchenJoinMid, ...n1, strings.kitchenJoinAsk];
        case 'compare':
          return [strings.kitchenBaked, ...n1, strings.kitchenCompareMid, ...n2, strings.kitchenCompareAsk];
        case 'start-joined':
          return [strings.kitchenStartSome, ...n2, strings.kitchenStartMore, ...n1, strings.kitchenStartEnd];
        case 'start-left':
          return [strings.kitchenStartAteSome, ...n2, strings.kitchenStartAteMid, ...n1, strings.kitchenStartEnd];
      }
    case 'garden':
      switch (storyType) {
        case 'separate':
          return [strings.gardenGrew, ...n1, strings.gardenPickedMid, ...n2, strings.gardenPickedAsk];
        case 'join-result':
          return [strings.gardenPlanted, ...n1, strings.gardenMoreMid, ...n2, strings.gardenMoreAsk];
        case 'join-part':
          return [strings.gardenPlanted, ...n2, strings.gardenJoinMid, ...n1, strings.gardenJoinAsk];
        case 'compare':
          return [strings.gardenPlanted, ...n1, strings.gardenCompareMid, ...n2, strings.gardenCompareAsk];
        case 'start-joined':
          return [strings.gardenStartSome, ...n2, strings.kitchenStartMore, ...n1, strings.gardenStartEnd];
        case 'start-left':
          return [strings.gardenStartPickSome, ...n2, strings.gardenStartPickMid, ...n1, strings.gardenStartEnd];
      }
    case 'beach':
      switch (storyType) {
        case 'separate':
          return [strings.beachFound, ...n1, strings.beachPutBackMid, ...n2, strings.beachPutBackAsk];
        case 'join-result':
          return [strings.beachFound, ...n1, strings.beachMoreMid, ...n2, strings.beachMoreAsk];
        case 'join-part':
          return [strings.beachJoinStart, ...n2, strings.beachJoinMid, ...n1, strings.beachJoinAsk];
        case 'compare':
          return [strings.beachFound, ...n1, strings.beachCompareMid, ...n2, strings.beachCompareAsk];
        case 'start-joined':
          return [strings.beachStartSome, ...n2, strings.orchardStartMore, ...n1, strings.beachStartEnd];
        case 'start-left':
          return [strings.beachStartBackSome, ...n2, strings.beachStartBackMid, ...n1, strings.beachStartEnd];
      }
    case 'picnic':
      switch (storyType) {
        case 'separate':
          return [strings.picnicBrought, ...n1, strings.picnicAteMid, ...n2, strings.picnicAteAsk];
        case 'join-result':
          return [strings.picnicBrought, ...n1, strings.picnicMoreMid, ...n2, strings.picnicMoreAsk];
        case 'join-part':
          return [strings.picnicJoinStart, ...n2, strings.picnicJoinMid, ...n1, strings.picnicJoinAsk];
        case 'compare':
          return [strings.picnicBrought, ...n1, strings.picnicCompareMid, ...n2, strings.picnicCompareAsk];
        case 'start-joined':
          return [strings.picnicStartSome, ...n2, strings.kitchenStartMore, ...n1, strings.picnicStartEnd];
        case 'start-left':
          return [strings.picnicStartAteSome, ...n2, strings.kitchenStartAteMid, ...n1, strings.picnicStartEnd];
      }
    case 'treehouse':
      switch (storyType) {
        case 'separate':
          return [...n1, strings.treePerched, ...n2, strings.treeFlewAway];
        case 'join-result':
          return [...n1, strings.treePerched, ...n2, strings.treeMoreFlewNow];
        case 'join-part':
          return [...n2, strings.treeJoinMid, ...n1, strings.treeJoinAsk];
        case 'compare':
          return [strings.treeCompareA, ...n1, strings.treeCompareMid, ...n2, strings.treeCompareAsk];
        case 'start-joined':
          return [strings.treeStartSome, ...n2, strings.treeStartFlewIn, ...n1, strings.treeStartEnd];
        case 'start-left':
          return [strings.treeStartSome, ...n2, strings.treeStartFlewOut, ...n1, strings.treeStartEnd];
      }
  }
}

function whyForWrong(level: StoryLevel, choice: number): SpokenHandle | undefined {
  if ((level.mode === 'separate' || level.mode === 'join-part') && choice >= level.first) {
    return strings.whyBiggerThanWhole;
  }
  if (level.mode === 'join-result' && choice <= Math.max(level.first, level.second)) {
    return strings.whySmallerThanParts;
  }
  if (level.mode === 'compare' && choice === level.first + level.second) return strings.whyAddedBothRows;
  if (level.mode === 'start-joined' && choice >= level.first) return strings.whyCheckStartSize;
  if (level.mode === 'start-left' && choice <= level.first) return strings.whyCheckStartSize;
  return undefined;
}

function explainEquation(level: StoryLevel): SpokenHandle[] {
  switch (level.mode) {
    case 'separate':
      return [
        ...sayInteger(level.first),
        math.minus,
        ...sayInteger(level.second),
        math.equals,
        ...sayInteger(level.answer),
      ];
    case 'join-result':
      return [
        ...sayInteger(level.first),
        math.plus,
        ...sayInteger(level.second),
        math.equals,
        ...sayInteger(level.answer),
      ];
    case 'join-part':
      return [
        ...sayInteger(level.second),
        math.plus,
        ...sayInteger(level.answer),
        math.equals,
        ...sayInteger(level.first),
      ];
    case 'compare':
      return [
        ...sayInteger(level.first),
        math.minus,
        ...sayInteger(level.second),
        math.equals,
        ...sayInteger(level.answer),
      ];
    case 'start-joined':
      return [
        ...sayInteger(level.answer),
        math.plus,
        ...sayInteger(level.second),
        math.equals,
        ...sayInteger(level.first),
      ];
    case 'start-left':
      return [
        ...sayInteger(level.answer),
        math.minus,
        ...sayInteger(level.second),
        math.equals,
        ...sayInteger(level.first),
      ];
  }
}

/** Original quiet SVG setting banner so the picture matches each of the eight stories. */
function SettingArt({ setting }: { setting: StorySetting }) {
  switch (setting) {
    case 'pond':
      return (
        <svg
          viewBox='0 0 800 96'
          preserveAspectRatio='xMidYMid slice'
          className='stp-scene-art'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='800' height='96' fill='#e6f4fb' />
          <path d='M 0 58 Q 200 40 400 58 T 800 54 L 800 96 L 0 96 Z' fill='#b9e0f2' />
          <ellipse cx='140' cy='76' rx='46' ry='10' fill='#74b86a' opacity='0.75' />
          <ellipse cx='670' cy='74' rx='40' ry='9' fill='#74b86a' opacity='0.75' />
          <path
            d='M 54 96 Q 48 56 62 24 M 72 96 Q 76 58 68 30'
            stroke='#5d9654'
            strokeWidth='5'
            fill='none'
            strokeLinecap='round'
          />
          <path
            d='M 738 96 Q 744 58 730 26 M 754 96 Q 750 60 760 32'
            stroke='#5d9654'
            strokeWidth='5'
            fill='none'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'log':
      return (
        <svg
          viewBox='0 0 800 96'
          preserveAspectRatio='xMidYMid slice'
          className='stp-scene-art'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='800' height='96' fill='#ebf5e4' />
          <path d='M 0 64 Q 240 50 480 66 T 800 60 L 800 96 L 0 96 Z' fill='#c5e2b1' />
          <rect x='110' y='44' width='580' height='36' rx='18' fill='#9b6d46' stroke='#664528' strokeWidth='3' />
          <ellipse cx='126' cy='62' rx='10' ry='16' fill='#c69c72' stroke='#664528' strokeWidth='2.5' />
          <path
            d='M 220 46 Q 270 34 320 46 M 480 46 Q 530 34 570 46'
            stroke='#68a857'
            strokeWidth='8'
            fill='none'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'orchard':
      return (
        <svg
          viewBox='0 0 800 96'
          preserveAspectRatio='xMidYMid slice'
          className='stp-scene-art'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='800' height='96' fill='#edf6e8' />
          <circle cx='120' cy='22' r='64' fill='#9cd082' opacity='0.65' />
          <circle cx='210' cy='16' r='54' fill='#87bf6d' opacity='0.55' />
          <circle cx='660' cy='20' r='66' fill='#9cd082' opacity='0.65' />
          <path d='M 0 70 Q 400 58 800 72 L 800 96 L 0 96 Z' fill='#c9e2b4' />
        </svg>
      );
    case 'kitchen':
      return (
        <svg
          viewBox='0 0 800 96'
          preserveAspectRatio='xMidYMid slice'
          className='stp-scene-art'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='800' height='96' fill='#fbf2e4' />
          <rect x='0' y='66' width='800' height='30' fill='#e3c297' />
          <rect x='140' y='52' width='520' height='22' rx='6' fill='#c4ced8' stroke='#6e7c8a' strokeWidth='2.5' />
        </svg>
      );
    case 'garden':
      return (
        <svg
          viewBox='0 0 800 96'
          preserveAspectRatio='xMidYMid slice'
          className='stp-scene-art'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='800' height='96' fill='#eef6fd' />
          <circle cx='712' cy='28' r='20' fill='#f6d465' opacity='0.85' />
          {Array.from({ length: 16 }, (_, i) => (
            <rect
              key={i}
              x={18 + i * 50}
              y='26'
              width='18'
              height='48'
              rx='4'
              fill='#ffffff'
              stroke='#ccd6c8'
              strokeWidth='2'
            />
          ))}
          <rect x='0' y='64' width='800' height='32' fill='#b6dca2' />
        </svg>
      );
    case 'beach':
      return (
        <svg
          viewBox='0 0 800 96'
          preserveAspectRatio='xMidYMid slice'
          className='stp-scene-art'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='800' height='96' fill='#e6f5fb' />
          <path d='M 0 38 Q 200 26 400 38 T 800 34 L 800 62 L 0 62 Z' fill='#9ed6ea' />
          <path d='M 0 56 Q 220 46 440 58 T 800 54 L 800 96 L 0 96 Z' fill='#f4dfb0' />
        </svg>
      );
    case 'picnic':
      return (
        <svg
          viewBox='0 0 800 96'
          preserveAspectRatio='xMidYMid slice'
          className='stp-scene-art'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='800' height='96' fill='#e5f3dc' />
          <rect x='90' y='28' width='620' height='68' rx='12' fill='#fce8e8' stroke='#d98a8a' strokeWidth='2.5' />
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={110 + i * 68} y='28' width='24' height='68' fill='#f3bebe' opacity='0.5' />
          ))}
        </svg>
      );
    case 'treehouse':
      return (
        <svg
          viewBox='0 0 800 96'
          preserveAspectRatio='xMidYMid slice'
          className='stp-scene-art'
          aria-hidden='true'
          focusable='false'
        >
          <rect width='800' height='96' fill='#e9f4fc' />
          <ellipse cx='160' cy='28' rx='54' ry='18' fill='#ffffff' opacity='0.9' />
          <ellipse cx='620' cy='24' rx='62' ry='18' fill='#ffffff' opacity='0.9' />
          <path
            d='M 0 74 Q 260 44 540 62 T 800 56'
            stroke='#8a5c34'
            strokeWidth='14'
            fill='none'
            strokeLinecap='round'
          />
          <circle cx='120' cy='58' r='26' fill='#7fb86a' opacity='0.75' />
          <circle cx='690' cy='54' r='28' fill='#7fb86a' opacity='0.75' />
        </svg>
      );
  }
}

/** Compact cluster of emoji counters matching the story's object. */
function CounterCluster({
  count,
  kind,
  highlightFrom,
  faded,
}: {
  count: number;
  kind: StoryLevel['kind'];
  highlightFrom?: number | undefined;
  faded?: boolean | undefined;
}) {
  return (
    <div className='stp-icons' data-count={count} data-faded={faded ? 'true' : undefined}>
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
 * Story problems: spoken stories with characters, settings, and events, paired with a matching
 * setting picture and diagram for each problem type. Ages 3 to 5 hear everything and read nothing.
 */
export default function StoryProblemsActivity({ level, band, kit }: ActivityProps<StoryLevel>) {
  const [placed, setPlaced] = useState(0);
  const equation = explainEquation(level);
  const showLabels = band !== 'band-3-5';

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
  const [nameA, nameB] = COMPARE_NAMES[level.setting];

  return (
    <div className='math-stage stp-stage' data-mode={level.mode} data-setting={level.setting}>
      <div className='math-board stp-board'>
        <div className='stp-scene-card'>
          <SettingArt setting={level.setting} />

          <div className='stp-scene-body'>
            {(level.mode === 'separate' || level.mode === 'join-part') && (
              <div className='stp-ppw'>
                <div className='stp-bar stp-whole'>
                  {showLabels && (
                    <span className='stp-bar-label'>
                      {t(level.mode === 'separate' ? strings.startedWithLabel : strings.wholeLabel)}
                    </span>
                  )}
                  <span className='stp-bar-num'>{formatInteger(level.first)}</span>
                  {level.first <= 12 && <CounterCluster count={level.first} kind={level.kind} />}
                </div>
                <div className='stp-parts'>
                  <div className='stp-bar stp-known'>
                    {showLabels && (
                      <span className='stp-bar-label'>
                        {t(level.mode === 'separate' ? strings.wentAwayLabel : strings.startedWithLabel)}
                      </span>
                    )}
                    <span className='stp-bar-num'>{formatInteger(level.second)}</span>
                    <CounterCluster
                      count={Math.min(level.second, 12)}
                      kind={level.kind}
                      faded={level.mode === 'separate'}
                    />
                  </div>
                  <div className='stp-bar stp-missing'>
                    {showLabels && (
                      <span className='stp-bar-label'>
                        {t(level.mode === 'separate' ? strings.stillThereLabel : strings.cameLabel)}
                      </span>
                    )}
                    <div className='stp-missing-row'>
                      <Blank value={level.answer} filled={round.answered} className='stp-blank' />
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
                    {shownInBlank > 0 && <CounterCluster count={Math.min(shownInBlank, 10)} kind={level.kind} />}
                  </div>
                </div>
              </div>
            )}

            {level.mode === 'join-result' && (
              <div className='stp-chain'>
                <div className='stp-chain-box stp-known'>
                  {showLabels && <span className='stp-bar-label'>{t(strings.startedWithLabel)}</span>}
                  <span className='stp-bar-num'>{formatInteger(level.first)}</span>
                  {level.first <= 10 && <CounterCluster count={level.first} kind={level.kind} />}
                </div>
                <span className='stp-chain-op' aria-hidden='true'>
                  {t(math.plus)}
                </span>
                <div className='stp-chain-box stp-known'>
                  {showLabels && <span className='stp-bar-label'>{t(strings.cameLabel)}</span>}
                  <span className='stp-bar-num'>{formatInteger(level.second)}</span>
                  {level.second <= 10 && <CounterCluster count={level.second} kind={level.kind} />}
                </div>
                <span className='stp-chain-op' aria-hidden='true'>
                  {t(math.equals)}
                </span>
                <div className='stp-chain-box stp-missing'>
                  {showLabels && <span className='stp-bar-label'>{t(strings.nowLabel)}</span>}
                  <Blank value={level.answer} filled={round.answered} className='stp-blank' />
                </div>
              </div>
            )}

            {level.mode === 'compare' && (
              <div className='stp-compare'>
                <div className='stp-compare-row' data-row='top'>
                  <span className='stp-row-head'>
                    {showLabels && <span className='stp-bar-label'>{t(nameA)}</span>}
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
                    {showLabels && <span className='stp-bar-label'>{t(nameB)}</span>}
                    <span className='stp-bar-num'>{formatInteger(level.second)}</span>
                  </span>
                  <CounterCluster count={level.second} kind={level.kind} />
                </div>
              </div>
            )}

            {(level.mode === 'start-joined' || level.mode === 'start-left') && (
              <div className='stp-chain'>
                <div className='stp-chain-box stp-missing'>
                  {showLabels && <span className='stp-bar-label'>{t(strings.startLabel)}</span>}
                  <Blank value={level.answer} filled={round.answered} className='stp-blank' />
                </div>
                <span className='stp-chain-op' aria-hidden='true'>
                  {t(level.mode === 'start-joined' ? math.plus : math.minus)}
                </span>
                <div className='stp-chain-box stp-known'>
                  {showLabels && (
                    <span className='stp-bar-label'>
                      {t(level.mode === 'start-joined' ? strings.cameLabel : strings.wentAwayLabel)}
                    </span>
                  )}
                  <span className='stp-bar-num'>{formatInteger(level.second)}</span>
                  <CounterCluster
                    count={level.second <= 8 ? level.second : 1}
                    kind={level.kind}
                    faded={level.mode === 'start-left'}
                  />
                </div>
                <span className='stp-chain-op' aria-hidden='true'>
                  {t(math.equals)}
                </span>
                <div className='stp-chain-box stp-whole'>
                  {showLabels && <span className='stp-bar-label'>{t(strings.nowLabel)}</span>}
                  <span className='stp-bar-num'>{formatInteger(level.first)}</span>
                  <CounterCluster count={level.first <= 8 ? level.first : 1} kind={level.kind} />
                </div>
              </div>
            )}
          </div>
        </div>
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
