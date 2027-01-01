import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import { strings as math } from '../../math/strings.ts';
import type { StoryLevel, StorySetting } from './level.ts';
import { StoryScene } from './StoryScene.tsx';
import { strings } from './strings.ts';
import './storyProblems.css';

const COMPARE_NAMES: Readonly<Record<StorySetting, readonly [StringHandle, StringHandle]>> = {
  pond: [strings.miaName, strings.leoName],
  log: [strings.noraName, strings.samName],
  orchard: [strings.noraName, strings.benName],
  kitchen: [strings.leoName, strings.avaName],
  garden: [strings.avaName, strings.maxName],
  beach: [strings.maxName, strings.zoeName],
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
    return strings.whySmallerThanWhole;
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

/**
 * Schematic part-part-whole bar, equation chain, or compare summary shown beneath the scene for
 * ages 6 to 8 and 9 to 12. Never rendered for ages 3 to 5, who learn purely from the picture and
 * the spoken story.
 */
function StoryDiagram({
  level,
  answered,
  compareNames,
}: {
  readonly level: StoryLevel;
  readonly answered: boolean;
  readonly compareNames: readonly [StringHandle, StringHandle];
}) {
  const [nameA, nameB] = compareNames;

  switch (level.mode) {
    case 'separate':
    case 'join-part':
      return (
        <div className='stp-diagram stp-ppw' data-diagram='ppw'>
          <div className='stp-bar stp-whole'>
            <span className='stp-bar-label'>
              {t(level.mode === 'separate' ? strings.startedWithLabel : strings.wholeLabel)}
            </span>
            <span className='stp-bar-num'>{formatInteger(level.first)}</span>
          </div>
          <div className='stp-parts'>
            <div className='stp-bar stp-known'>
              <span className='stp-bar-label'>
                {t(level.mode === 'separate' ? strings.wentAwayLabel : strings.startedWithLabel)}
              </span>
              <span className='stp-bar-num'>{formatInteger(level.second)}</span>
            </div>
            <div className='stp-bar stp-missing'>
              <span className='stp-bar-label'>
                {t(level.mode === 'separate' ? strings.stillThereLabel : strings.cameLabel)}
              </span>
              <Blank value={level.answer} filled={answered} className='stp-blank' />
            </div>
          </div>
        </div>
      );

    case 'join-result':
      return (
        <div className='stp-diagram stp-chain' data-diagram='chain'>
          <div className='stp-chain-box stp-known'>
            <span className='stp-bar-label'>{t(strings.startedWithLabel)}</span>
            <span className='stp-bar-num'>{formatInteger(level.first)}</span>
          </div>
          <span className='stp-chain-op' aria-hidden='true'>
            {t(math.plus)}
          </span>
          <div className='stp-chain-box stp-known'>
            <span className='stp-bar-label'>{t(strings.cameLabel)}</span>
            <span className='stp-bar-num'>{formatInteger(level.second)}</span>
          </div>
          <span className='stp-chain-op' aria-hidden='true'>
            {t(math.equals)}
          </span>
          <div className='stp-chain-box stp-missing'>
            <span className='stp-bar-label'>{t(strings.nowLabel)}</span>
            <Blank value={level.answer} filled={answered} className='stp-blank' />
          </div>
        </div>
      );

    case 'compare':
      return (
        <div className='stp-diagram stp-compare-bar' data-diagram='compare'>
          <div className='stp-bar stp-known stp-compare-pill' data-row='top'>
            <span className='stp-bar-label'>{t(nameA)}</span>
            <span className='stp-bar-num'>{formatInteger(level.first)}</span>
          </div>
          <div className='stp-bar stp-known stp-compare-pill' data-row='bottom'>
            <span className='stp-bar-label'>{t(nameB)}</span>
            <span className='stp-bar-num'>{formatInteger(level.second)}</span>
          </div>
          <div className='stp-bar stp-missing stp-compare-pill'>
            <span className='stp-bar-label'>{t(strings.moreLabel)}</span>
            <Blank value={level.answer} filled={answered} className='stp-blank' />
          </div>
        </div>
      );

    case 'start-joined':
    case 'start-left':
      return (
        <div className='stp-diagram stp-chain' data-diagram='chain'>
          <div className='stp-chain-box stp-missing'>
            <span className='stp-bar-label'>{t(strings.startLabel)}</span>
            <Blank value={level.answer} filled={answered} className='stp-blank' />
          </div>
          <span className='stp-chain-op' aria-hidden='true'>
            {t(level.mode === 'start-joined' ? math.plus : math.minus)}
          </span>
          <div className='stp-chain-box stp-known'>
            <span className='stp-bar-label'>
              {t(level.mode === 'start-joined' ? strings.cameLabel : strings.wentAwayLabel)}
            </span>
            <span className='stp-bar-num'>{formatInteger(level.second)}</span>
          </div>
          <span className='stp-chain-op' aria-hidden='true'>
            {t(math.equals)}
          </span>
          <div className='stp-chain-box stp-whole'>
            <span className='stp-bar-label'>{t(strings.nowLabel)}</span>
            <span className='stp-bar-num'>{formatInteger(level.first)}</span>
          </div>
        </div>
      );
  }
}

/**
 * Story problems: spoken math stories where the illustrated setting fills the stage and every
 * object stands right inside the picture. Ages 3 to 5 see only the scene and large number choices
 * with no equation, operator signs, or words. Ages 6 to 8 and 9 to 12 also see a clear
 * part-part-whole bar or chain directly below the scene.
 */
export default function StoryProblemsActivity({ level, band, kit }: ActivityProps<StoryLevel>) {
  const [motionRun, setMotionRun] = useState(0);
  const equation = explainEquation(level);
  const showDiagram = band !== 'band-3-5';
  const compareNames = COMPARE_NAMES[level.setting];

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

  // Replay the short scene motion whenever the child activates the shell's Replay control.
  useEffect(() => {
    if (kit.reducedMotion) return;
    return kit.scope.listen(document, 'click', (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-control="replay"]') !== null) {
        setMotionRun((run) => run + 1);
      }
    });
  }, [kit]);

  return (
    <div className='math-stage stp-stage' data-mode={level.mode} data-setting={level.setting} data-band-view={band}>
      <div className='math-board stp-board' data-has-diagram={showDiagram ? 'true' : 'false'}>
        <StoryScene
          level={level}
          showLabels={showDiagram}
          compareNames={compareNames}
          answered={round.answered}
          hinted={round.hinted}
          reducedMotion={kit.reducedMotion}
          motionRun={motionRun}
        />

        {showDiagram && <StoryDiagram level={level} answered={round.answered} compareNames={compareNames} />}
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
