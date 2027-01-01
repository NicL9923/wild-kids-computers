import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import robotArt from '../../../../../assets/art/activities/robot-painter/robot.svg';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { ACTIVITY_PATH, AREA_PATH } from '../../../../activityShell/paths.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { strings as freeDrawStrings } from '../robot-free-draw/strings.ts';
import { BlockPicture } from '../../blocks/BlockPicture.tsx';
import { blockSpeech } from '../../blocks/speech.ts';
import {
  fireEventTrigger,
  initialEventRun,
  isEventSolved,
  satisfiesColorOrder,
  type EventProgramDraft,
  type EventPuzzle,
  type EventRunState,
} from '../../engine/events.ts';
import { MOVE_DIRECTIONS, type BlockDraft, type PenColor } from '../../engine/program.ts';
import { eventKeys, packEventTrigger, savedEventProgram, type RobotWork } from '../../savedWork.ts';
import { SavedRobotWork } from '../../screen/SavedRobotWork.tsx';
import { useFreeDrawVisible } from '../../screen/useFreeDrawVisible.ts';
import {
  ArrowPad,
  ColorChoices,
  ControlButton,
  NextPicture,
  StartOverPicture,
  StayPicture,
} from '../../screen/parts.tsx';
import { RobotStage } from '../../stage/RobotStage.tsx';
import { strings as sharedStrings } from '../../strings.ts';
import { RESULT_PAUSE_MS } from '../../timing.ts';
import { steps } from './level.ts';
import { strings } from './strings.ts';
import '../../screen/robotPainter.css';
import './robotEvents.css';

function useIsCoarsePointer(): boolean {
  const [coarse] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches,
  );
  return coarse;
}

const EVENT_COLORS: readonly PenColor[] = ['red', 'blue', 'green', 'orange'];

export default function RobotEventsActivity(props: ActivityProps<EventPuzzle, RobotWork>) {
  const workKey = `event:${props.level.id}`;
  return (
    <SavedRobotWork kit={props.kit} workKey={workKey}>
      {(work) => <EventsScreen level={props.level} band={props.band} kit={props.kit} initialWork={work} />}
    </SavedRobotWork>
  );
}

function EventsScreen({
  level: puzzle,
  band,
  kit,
  initialWork,
}: {
  readonly level: EventPuzzle;
  readonly band: Band;
  readonly kit: ActivityProps<EventPuzzle, RobotWork>['kit'];
  readonly initialWork: RobotWork;
}) {
  const navigate = useNavigate();
  const touch = useIsCoarsePointer();
  const freeDrawVisible = useFreeDrawVisible(band);
  const useSpace = isBandAtLeast(band, 'band-6-8');
  const stepIndex = steps.findIndex((step) => step.id === puzzle.id);
  const isLast = stepIndex < 0 || stepIndex >= steps.length - 1;
  const keys = eventKeys(puzzle.id);

  const [program, setProgram] = useState<EventProgramDraft>(() => savedEventProgram(initialWork, puzzle));
  const [activeTab, setActiveTab] = useState<'robot' | 'second'>(() =>
    program.robot.length > 0 && program.second.length === 0 ? 'second' : 'robot',
  );
  const [runState, setRunState] = useState<EventRunState>(() => initialEventRun(puzzle));
  const [solved, setSolved] = useState(false);
  const [lastFired, setLastFired] = useState<'robot' | 'second' | null>(null);
  const paperRef = useRef<HTMLElement | null>(null);
  const choicesRef = useRef<HTMLDivElement | null>(null);
  const cancelReset = useRef<(() => void) | null>(null);
  const programRef = useRef(program);
  const runRef = useRef(runState);
  const solvedRef = useRef(solved);
  useEffect(() => {
    programRef.current = program;
    runRef.current = runState;
    solvedRef.current = solved;
  });

  const saveProgram = (next: EventProgramDraft) => {
    kit.state.update((work) => ({
      ...work,
      programs: {
        ...work.programs,
        [keys.robot]: packEventTrigger(next.robot),
        [keys.second]: packEventTrigger(next.second),
      },
    }));
  };

  const instruction = puzzle.allowColor
    ? strings.instructionColor
    : useSpace
      ? touch
        ? strings.instructionSpaceTouch
        : strings.instructionSpace
      : touch
        ? strings.instructionTouch
        : strings.instruction;

  useEffect(() => {
    kit.setInstruction(instruction);
  }, [instruction, kit]);

  useEffect(() => {
    if (solved) choicesRef.current?.focus();
  }, [solved]);

  const stopReset = () => {
    cancelReset.current?.();
    cancelReset.current = null;
  };

  const resetRun = () => {
    stopReset();
    setLastFired(null);
    setRunState(initialEventRun(puzzle));
  };

  const fire = (trigger: 'robot' | 'second') => {
    if (solvedRef.current) return;
    stopReset();
    const currentProgram = programRef.current;
    if (currentProgram[trigger].length === 0) {
      kit.play('nudge');
      void kit.speak(strings.hintEmptyTrigger);
      return;
    }
    const next = fireEventTrigger(puzzle, runRef.current, trigger, currentProgram);
    setRunState(next);
    setLastFired(trigger);
    kit.play(next.bumped ? 'nudge' : 'tap');

    if (isEventSolved(puzzle, next)) {
      setSolved(true);
      kit.stepSolved();
      kit.feedback.correct(paperRef.current === null ? {} : { at: paperRef.current });
      const afterPrompt = isLast
        ? freeDrawVisible
          ? sharedStrings.chooseFreeDraw
          : sharedStrings.chooseArea
        : sharedStrings.choose;
      void kit.speakSequence([feedback.youDidIt, afterPrompt]);
      return;
    }

    if (next.bumped) {
      kit.hint(sharedStrings.hintBumped);
      cancelReset.current = kit.scope.setTimeout(resetRun, RESULT_PAUSE_MS);
      return;
    }

    if (next.fired.includes('robot') && next.fired.includes('second')) {
      const orderWrong = puzzle.allowColor === true && !satisfiesColorOrder(puzzle, next);
      kit.hint(orderWrong ? strings.hintOrderColor : sharedStrings.hintAnotherWay);
      cancelReset.current = kit.scope.setTimeout(resetRun, RESULT_PAUSE_MS);
    } else {
      void kit.speak(touch ? strings.hintFireBothTouch : strings.hintFireBoth);
    }
  };

  const fireRef = useRef(fire);
  useEffect(() => {
    fireRef.current = fire;
  });

  // On band-6-8, pressing the real Space bar fires the second event trigger (unless a button owns focus).
  useEffect(() => {
    if (!useSpace) return undefined;
    return kit.scope.listen(window, 'keydown', (event: Event) => {
      if (!(event instanceof KeyboardEvent) || event.repeat || event.key !== ' ') return;
      if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      fireRef.current('second');
    });
  }, [kit.scope, useSpace, fireRef]);

  const addBlock = (block: BlockDraft) => {
    if (solved) return;
    const current = program[activeTab];
    if (current.length >= puzzle.slotLimit) {
      kit.play('nudge');
      void kit.speak(strings.slotFull);
      return;
    }
    kit.play('snap');
    const next = { ...program, [activeTab]: [...current, block] };
    setProgram(next);
    saveProgram(next);
    resetRun();
  };

  const removeBlock = (trigger: 'robot' | 'second', index: number) => {
    if (solved) return;
    kit.play('tap');
    const next = { ...program, [trigger]: program[trigger].filter((_, i) => i !== index) };
    setProgram(next);
    saveProgram(next);
    resetRun();
  };

  const startOver = () => {
    stopReset();
    setSolved(false);
    const next = { robot: [...puzzle.starting.robot], second: [...puzzle.starting.second] };
    setProgram(next);
    saveProgram(next);
    setLastFired(null);
    setRunState(initialEventRun(puzzle));
  };

  const robotTabLabel = touch ? strings.whenRobotTouch : strings.whenRobot;
  const secondTabLabel = useSpace ? strings.whenSpace : touch ? strings.whenFlowerTouch : strings.whenFlower;
  const runRobotLabel = touch ? strings.runRobotTouch : strings.runRobot;
  const runSecondLabel = useSpace ? strings.runSpace : touch ? strings.runFlowerTouch : strings.runFlower;

  const secondPicture = useSpace ? (
    <svg className='rp-picture' viewBox='0 0 48 48' aria-hidden='true' focusable='false'>
      <rect x='4' y='16' width='40' height='18' rx='5' fill='none' stroke='currentColor' strokeWidth='4' />
      <path d='M14 27h20' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
    </svg>
  ) : (
    <Emoji id='sunflower' decorative className='rp-picture' />
  );

  return (
    <div className='re-screen' data-solved={solved} data-puzzle={puzzle.id}>
      <figure className='rp-stage-area' ref={paperRef} tabIndex={-1} aria-label={t(sharedStrings.drawing)}>
        <RobotStage
          canvas={puzzle.canvas}
          robot={runState.robot}
          drawing={runState.segments}
          target={puzzle.target}
          finish={puzzle.finish}
          hints={null}
          bump={null}
          tweenMs={kit.reducedMotion ? 0 : 280}
          scope={kit.scope}
          clock={kit.clock}
        />
        {solved && (
          <div className='rp-choices' ref={choicesRef} tabIndex={-1} data-choices=''>
            <ControlButton
              kit={kit}
              speech={[
                isLast
                  ? freeDrawVisible
                    ? freeDrawStrings.title
                    : sharedStrings.robotPainterTitle
                  : sharedStrings.nextPicture,
              ]}
              picture={
                <NextPicture
                  puzzle={isLast ? (freeDrawVisible ? null : undefined) : undefined}
                  freeDraw={isLast && freeDrawVisible}
                />
              }
              className='rp-choice'
              data-choice='next'
              onClick={() => {
                if (isLast) {
                  void navigate({
                    to: freeDrawVisible ? ACTIVITY_PATH('robot-free-draw') : AREA_PATH('robot-painter'),
                  });
                } else kit.roundComplete();
              }}
            />
            <ControlButton
              kit={kit}
              speech={[sharedStrings.stayHere]}
              picture={<StayPicture />}
              className='rp-choice'
              data-choice='stay'
              onClick={() => {
                setSolved(false);
                resetRun();
              }}
            />
          </div>
        )}
      </figure>

      <section className='re-events' aria-label={t(sharedStrings.program)}>
        {(['robot', 'second'] as const).map((trigger) => {
          const isRobot = trigger === 'robot';
          const selected = activeTab === trigger;
          const blocks = program[trigger];
          const tabSpeech = isRobot ? robotTabLabel : secondTabLabel;
          const runSpeech = isRobot ? runRobotLabel : runSecondLabel;
          const firedNow = lastFired === trigger;
          return (
            <div
              key={trigger}
              className='re-trigger-card'
              data-trigger-card={trigger}
              data-selected={selected}
              data-fired={firedNow}
            >
              <div className='re-trigger-head'>
                <button
                  type='button'
                  className='wk-button re-tab'
                  data-tab={trigger}
                  aria-pressed={selected}
                  aria-label={t(tabSpeech)}
                  onPointerEnter={() => void kit.speakLabel([tabSpeech])}
                  onFocus={() => void kit.speakLabel([tabSpeech])}
                  onClick={() => {
                    setActiveTab(trigger);
                    void kit.speakLabel([tabSpeech]);
                  }}
                >
                  {isRobot ? <img src={robotArt} alt='' className='rp-picture' /> : secondPicture}
                  <span className='wk-reading-text re-tab-label' aria-hidden='true'>
                    {t(tabSpeech)}
                  </span>
                </button>
                <ControlButton
                  kit={kit}
                  speech={[runSpeech]}
                  picture={isRobot ? <img src={robotArt} alt='' className='rp-picture' /> : secondPicture}
                  showLabel={false}
                  className='re-run-btn'
                  data-variant='primary'
                  data-fire={trigger}
                  disabled={solved}
                  onClick={(event) => {
                    fire(trigger);
                    // After a pointer press, move focus to the stage so Space fires the second trigger.
                    // Keyboard activations (detail === 0) keep focus on the button.
                    if (useSpace && event.detail > 0) paperRef.current?.focus({ preventScroll: true });
                  }}
                />
              </div>
              <ol className='re-slots' aria-label={t(strings.editBlocks)}>
                {Array.from({ length: puzzle.slotLimit }, (_, index) => {
                  const block = blocks[index];
                  return (
                    <li key={index} className='re-slot'>
                      {block === undefined ? (
                        <button
                          type='button'
                          className='re-slot-empty'
                          aria-label={t(sharedStrings.putHere)}
                          onClick={() => setActiveTab(trigger)}
                        />
                      ) : (
                        <ControlButton
                          kit={kit}
                          speech={[...blockSpeech(block), sharedStrings.takeOut]}
                          showLabel={false}
                          picture={<BlockPicture block={block} />}
                          className='re-slot-block'
                          data-slot-block={`${trigger}-${String(index)}`}
                          disabled={solved}
                          onClick={() => removeBlock(trigger, index)}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </section>

      <fieldset className='re-controls' aria-label={t(sharedStrings.controls)}>
        <ArrowPad
          kit={kit}
          directions={MOVE_DIRECTIONS}
          disabled={solved}
          onArrow={(direction) => addBlock({ kind: 'move', direction })}
        />
        {puzzle.allowColor === true && (
          <ColorChoices
            kit={kit}
            colors={EVENT_COLORS}
            current={runState.robot.color}
            disabled={solved}
            onColor={(color) => addBlock({ kind: 'color', color })}
          />
        )}
        <ControlButton
          kit={kit}
          speech={[sharedStrings.startOver]}
          picture={<StartOverPicture />}
          showLabel={false}
          data-control='start-over'
          onClick={startOver}
        />
      </fieldset>
    </div>
  );
}
