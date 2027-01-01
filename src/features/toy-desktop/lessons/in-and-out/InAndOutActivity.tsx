import { useEffect, useRef, useState } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import { FindEveryWayControls, useFindEveryWay } from '../../../../activityShell/deeper/index.ts';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { afterSpeech } from '../harness/afterSpeech.ts';
import { useStallHint } from '../harness/useStallHint.ts';
import { DirectionArrow, FlowArrow, IoPartArt, QuestionMark, WarmupInputArt } from './InOutArt.tsx';
import type { Direction, InOutLevel, IoPartId, WarmupKind } from './level.ts';
import { strings } from './strings.ts';
import './inAndOut.css';

const TRIES_BEFORE_HINT = 2;
const WARMUP_PAUSE_MS = 1000;
const ROUND_END_PAUSE_MS = 1200;

const PART_NAMES: Readonly<Record<IoPartId, SpokenHandle>> = {
  keyboard: strings.keyboard,
  mouse: strings.mouse,
  camera: strings.camera,
  microphone: strings.microphone,
  screen: strings.screen,
  speaker: strings.speaker,
  printer: strings.printer,
  'touch-screen': strings.touchScreen,
};

const WHY_WRONG: Readonly<Record<IoPartId, SpokenHandle>> = {
  keyboard: strings.whyKeyboard,
  mouse: strings.whyMouse,
  camera: strings.whyCamera,
  microphone: strings.whyMicrophone,
  screen: strings.whyScreen,
  speaker: strings.whySpeaker,
  printer: strings.whyPrinter,
  'touch-screen': strings.whyTouchScreen,
};

const WARMUP_PROMPT: Readonly<Record<WarmupKind, SpokenHandle>> = {
  key: strings.warmupKey,
  song: strings.warmupSong,
  print: strings.warmupPrint,
};

const WARMUP_DONE: Readonly<Record<WarmupKind, SpokenHandle>> = {
  key: strings.warmupKeyDone,
  song: strings.warmupSongDone,
  print: strings.warmupPrintDone,
};

const WARMUP_NUDGE: Readonly<Record<WarmupKind, SpokenHandle>> = {
  key: strings.warmupNudgeScreen,
  song: strings.warmupNudgeSpeaker,
  print: strings.warmupNudgePrinter,
};

const WARMUP_INPUT_LABEL: Readonly<Record<WarmupKind, StringHandle>> = {
  key: strings.keyPressed,
  song: strings.playPressed,
  print: strings.printPressed,
};

const BIN_LABELS: Readonly<Record<Direction, SpokenHandle>> = {
  in: strings.binIn,
  out: strings.binOut,
  both: strings.binBoth,
};

/**
 * First follows an action from input to output on a small diagram, then sorts computer parts into
 * Goes in, Comes out, and (on level 5) Does both using useCarry. Past levels 6 and 7 use Find
 * every way to pick every input part or every output part.
 */
export default function InAndOutActivity({ level, kit }: ActivityProps<InOutLevel>) {
  if (level.mode === 'find-every') {
    return <FindEveryIoView level={level} kit={kit} />;
  }
  return <SortIoView level={level} kit={kit} />;
}

function FindEveryIoView({ level, kit }: { level: InOutLevel; kit: ActivityKit }) {
  const prompt = level.targetDirection === 'in' ? strings.findEveryIn : strings.findEveryOut;
  useEffect(() => {
    kit.setInstruction(prompt);
  }, [kit, prompt]);

  const expectedIds = level.cards.filter((card) => card.answer === level.targetDirection).map((card) => card.id);
  const ctrl = useFindEveryWay<IoPartId>(kit, {
    expectedIds,
    onFoundSay: (id) => WHY_WRONG[id],
    onInvalidSay: (id) => WHY_WRONG[id],
  });

  return (
    <div className='io-stage'>
      <div className='io-every-layout'>
        <section className='io-every-grid' aria-label={t(strings.partsListLabel)}>
          {level.cards.map((card) => {
            const found = ctrl.state.foundIds.includes(card.id);
            const lit = ctrl.state.revealedId === card.id;
            return (
              <button
                key={card.id}
                type='button'
                className='io-every-card'
                data-io-choice={card.id}
                data-found={found}
                data-highlight={lit}
                aria-pressed={found}
                aria-label={t(PART_NAMES[card.id])}
                onPointerEnter={() => void kit.speakLabel(PART_NAMES[card.id])}
                onFocus={() => void kit.speakLabel(PART_NAMES[card.id])}
                onClick={(event) => ctrl.submitWay(card.id, event.currentTarget)}
              >
                <span className='io-part-art'>
                  <IoPartArt part={card.id} />
                </span>
                <span className='io-label'>{t(PART_NAMES[card.id])}</span>
              </button>
            );
          })}
        </section>
        <FindEveryWayControls controller={ctrl} />
      </div>
    </div>
  );
}

function SortIoView({ level, kit }: { level: InOutLevel; kit: ActivityKit }) {
  const [phase, setPhase] = useState<'warmup' | 'sort' | 'done'>('warmup');
  const [warmupSolved, setWarmupSolved] = useState(false);
  const [sortedCount, setSortedCount] = useState(0);
  const [lit, setLit] = useState(false);
  const tries = useRef(0);
  const spokeSort = useRef(false);

  const currentCard = level.cards[sortedCount];
  const bins: readonly Direction[] = level.includeBoth ? ['in', 'out', 'both'] : ['in', 'out'];

  // Warm-up prompt updates only when it differs from the default "You press a key. What comes out?".
  useEffect(() => {
    if (phase === 'warmup' && level.warmup.kind !== 'key') {
      kit.setInstruction(WARMUP_PROMPT[level.warmup.kind]);
    } else if (phase === 'sort' && !spokeSort.current) {
      spokeSort.current = true;
      kit.setInstruction(level.includeBoth ? strings.sortInstructionBoth : strings.sortInstruction);
    }
  }, [phase, level.warmup.kind, level.includeBoth, kit]);

  useStallHint(
    kit,
    phase === 'done' || (phase === 'warmup' && warmupSolved) ? null : `${phase}-${String(sortedCount)}`,
    () => {
      if (lit) return;
      setLit(true);
      kit.hint(feedback.hereItIs);
    },
  );

  function pickWarmup(choice: 'screen' | 'speaker' | 'printer', element: HTMLElement): void {
    if (phase !== 'warmup' || warmupSolved) return;
    if (choice !== level.warmup.answer) {
      tries.current += 1;
      kit.feedback.wrong({ at: element, say: WARMUP_NUDGE[level.warmup.kind] });
      if (tries.current >= TRIES_BEFORE_HINT && !lit) {
        setLit(true);
        kit.hint();
      }
      return;
    }
    tries.current = 0;
    setLit(false);
    setWarmupSolved(true);
    const doneLine = WARMUP_DONE[level.warmup.kind];
    kit.feedback.correct({ at: element });
    kit.setInstruction(doneLine, { speak: false });
    afterSpeech(kit, doneLine, WARMUP_PAUSE_MS, () => setPhase('sort'));
  }

  function sortInto(part: IoPartId, bin: Direction, element?: HTMLElement): void {
    if (phase !== 'sort' || currentCard === undefined || part !== currentCard.id) return;
    if (bin !== currentCard.answer) {
      tries.current += 1;
      kit.feedback.wrong({ at: element, say: WHY_WRONG[part] });
      if (tries.current >= TRIES_BEFORE_HINT && !lit) {
        setLit(true);
        kit.hint();
      }
      return;
    }
    tries.current = 0;
    setLit(false);
    kit.feedback.correct(element === undefined ? undefined : { at: element });
    const next = sortedCount + 1;
    setSortedCount(next);
    if (next >= level.cards.length) {
      setPhase('done');
      kit.scope.setTimeout(() => kit.roundComplete(), ROUND_END_PAUSE_MS);
    }
  }

  const carry = useCarry<IoPartId, Direction>(kit, {
    kind: 'targets',
    accepts: (_item, _target) => true,
    onDrop: (item, target) => sortInto(item, target),
  });

  if (phase === 'warmup') {
    return (
      <div className='io-stage'>
        <section className='io-warmup' aria-label={t(strings.diagramScene)}>
          <div className='io-flow-row'>
            <div className='io-flow-node'>
              <div className='io-part-art io-input-art'>
                <WarmupInputArt kind={level.warmup.kind} />
              </div>
              <span className='io-label'>{t(WARMUP_INPUT_LABEL[level.warmup.kind])}</span>
            </div>
            <FlowArrow />
            <div className='io-flow-box'>
              <span className='io-label'>{t(strings.computerBox)}</span>
            </div>
            <FlowArrow />
            <QuestionMark />
          </div>

          <div className='io-choices'>
            {level.warmup.choices.map((choice) => (
              <button
                key={choice}
                type='button'
                className='io-choice'
                data-warmup-choice={choice}
                data-answer={warmupSolved && choice === level.warmup.answer}
                data-highlight={lit && choice === level.warmup.answer}
                aria-label={t(PART_NAMES[choice])}
                onClick={(event) => pickWarmup(choice, event.currentTarget)}
              >
                <span className='io-part-art'>
                  <IoPartArt part={choice} />
                </span>
                <span className='io-label'>{t(PART_NAMES[choice])}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className='io-stage'>
      <div className='io-sort-layout'>
        <div className='io-card-area'>
          {currentCard !== undefined && (
            <button
              type='button'
              className='io-part-card'
              data-io-card={currentCard.id}
              data-highlight={lit && carry.carried === null}
              aria-label={t(PART_NAMES[currentCard.id])}
              {...carry.item(currentCard.id)}
            >
              <span className='io-card-art'>
                <IoPartArt part={currentCard.id} />
              </span>
              <span className='io-card-name'>{t(PART_NAMES[currentCard.id])}</span>
            </button>
          )}
        </div>

        <div className='io-bins' data-count={bins.length}>
          {bins.map((bin) => (
            <button
              key={bin}
              type='button'
              className='io-bin'
              data-io-bin={bin}
              data-direction={bin}
              data-highlight={lit && currentCard?.answer === bin && carry.carried !== null}
              aria-label={t(BIN_LABELS[bin])}
              {...carry.target(bin)}
            >
              <DirectionArrow direction={bin} />
              <span className='io-bin-label'>{t(BIN_LABELS[bin])}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
