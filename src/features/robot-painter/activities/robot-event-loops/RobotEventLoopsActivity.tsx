import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import robotArt from '../../../../../assets/art/activities/robot-painter/robot.svg';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { ACTIVITY_PATH, AREA_PATH } from '../../../../activityShell/paths.ts';
import type { Band } from '../../../../core/bands.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { clearProgram, startEditor, undo, type EditorState } from '../../editor/editorState.ts';
import { ProgramEditor } from '../../editor/ProgramEditor.tsx';
import type { EditRefusal } from '../../editor/programEdit.ts';
import { compareDrawings } from '../../engine/drawing.ts';
import {
  eventLoopWorld,
  fireEventLoopTrigger,
  initialEventLoopRun,
  isEventLoopSolved,
  type EventLoopPuzzle,
  type EventLoopRunState,
} from '../../engine/events.ts';
import { validateProgram } from '../../engine/validate.ts';
import { savedProgram, type RobotWork } from '../../savedWork.ts';
import {
  ControlButton,
  NextPicture,
  StartOverPicture,
  StayPicture,
  ToStartPicture,
  UndoPicture,
} from '../../screen/parts.tsx';
import { SavedRobotWork } from '../../screen/SavedRobotWork.tsx';
import { useFreeDrawVisible } from '../../screen/useFreeDrawVisible.ts';
import { RobotStage } from '../../stage/RobotStage.tsx';
import { strings as sharedStrings } from '../../strings.ts';
import { RESULT_PAUSE_MS } from '../../timing.ts';
import { strings as eventStrings } from '../robot-events/strings.ts';
import { strings as freeDrawStrings } from '../robot-free-draw/strings.ts';
import { steps } from './level.ts';
import { strings } from './strings.ts';
import '../../screen/robotPainter.css';
import './robotEventLoops.css';

function useIsCoarsePointer(): boolean {
  const [coarse] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches,
  );
  return coarse;
}

const triggerKey = (puzzleId: string, trigger: 'robot' | 'second') => `eventloop:${puzzleId}:${trigger}`;

function SpacePicture() {
  return (
    <svg className='rp-picture' viewBox='0 0 48 48' aria-hidden='true' focusable='false'>
      <rect x='4' y='16' width='40' height='18' rx='5' fill='none' stroke='currentColor' strokeWidth='4' />
      <path d='M14 27h20' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
    </svg>
  );
}

export default function RobotEventLoopsActivity(props: ActivityProps<EventLoopPuzzle, RobotWork>) {
  const workKey = `eventloop:${props.level.id}`;
  return (
    <SavedRobotWork kit={props.kit} workKey={workKey}>
      {(work) => <EventLoopsScreen level={props.level} band={props.band} kit={props.kit} initialWork={work} />}
    </SavedRobotWork>
  );
}

function EventLoopsScreen({
  level: puzzle,
  band,
  kit,
  initialWork,
}: {
  readonly level: EventLoopPuzzle;
  readonly band: Band;
  readonly kit: ActivityProps<EventLoopPuzzle, RobotWork>['kit'];
  readonly initialWork: RobotWork;
}) {
  const navigate = useNavigate();
  const touch = useIsCoarsePointer();
  const freeDrawVisible = useFreeDrawVisible(band);
  const stepIndex = steps.findIndex((step) => step.id === puzzle.id);
  const isLast = stepIndex < 0 || stepIndex >= steps.length - 1;

  const [editors, setEditors] = useState<{ readonly robot: EditorState; readonly second: EditorState }>(() => {
    const savedRobot = savedProgram(initialWork, triggerKey(puzzle.id, 'robot'), puzzle.toolbox, puzzle.blockLimit);
    const savedSecond = savedProgram(initialWork, triggerKey(puzzle.id, 'second'), puzzle.toolbox, puzzle.blockLimit);
    return {
      robot: startEditor(savedRobot ?? puzzle.starting.robot),
      second: startEditor(savedSecond ?? puzzle.starting.second),
    };
  });
  const [activeTab, setActiveTab] = useState<'robot' | 'second'>(() =>
    editors.robot.program.blocks.length > 0 && editors.second.program.blocks.length === 0 ? 'second' : 'robot',
  );
  const [runState, setRunState] = useState<EventLoopRunState>(() => initialEventLoopRun(puzzle));
  const [solved, setSolved] = useState(false);
  const paperRef = useRef<HTMLElement | null>(null);
  const choicesRef = useRef<HTMLDivElement | null>(null);
  const cancelReset = useRef<(() => void) | null>(null);
  const editorsRef = useRef(editors);
  const runRef = useRef(runState);
  const solvedRef = useRef(solved);
  useEffect(() => {
    editorsRef.current = editors;
    runRef.current = runState;
    solvedRef.current = solved;
  });

  const instruction = touch ? strings.instructionTouch : strings.instruction;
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
    setRunState(initialEventLoopRun(puzzle));
  };

  const saveTrigger = (trigger: 'robot' | 'second', next: EditorState) => {
    const key = triggerKey(puzzle.id, trigger);
    kit.state.update((work) => ({ ...work, programs: { ...work.programs, [key]: next.program } }));
  };

  const editActive = (next: EditorState) => {
    setEditors((prev) => ({ ...prev, [activeTab]: next }));
    if (next.program !== editors[activeTab].program) {
      saveTrigger(activeTab, next);
      resetRun();
    }
  };

  const fire = (trigger: 'robot' | 'second') => {
    if (solvedRef.current) return;
    stopReset();
    const robotChecked = validateProgram(editorsRef.current.robot.program);
    const secondChecked = validateProgram(editorsRef.current.second.program);
    if (!robotChecked.ok || !secondChecked.ok) return;
    const chosen = trigger === 'robot' ? robotChecked.program : secondChecked.program;
    if (chosen.blocks.length === 0) {
      kit.play('nudge');
      void kit.speak(eventStrings.hintEmptyTrigger);
      return;
    }
    const next = fireEventLoopTrigger(puzzle, runRef.current, trigger, {
      robot: robotChecked.program,
      second: secondChecked.program,
    });
    setRunState(next);
    kit.play(next.bumped ? 'nudge' : 'tap');

    if (isEventLoopSolved(puzzle, next)) {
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

    if (next.hitUntilLimit) {
      kit.hint(sharedStrings.hintUntilLimit);
      cancelReset.current = kit.scope.setTimeout(resetRun, RESULT_PAUSE_MS);
      return;
    }
    if (next.hitStepLimit) {
      kit.hint(sharedStrings.hintStepLimit);
      cancelReset.current = kit.scope.setTimeout(resetRun, RESULT_PAUSE_MS);
      return;
    }
    if (next.bumped) {
      kit.hint(next.bumpedRock ? sharedStrings.hintBumpedRock : sharedStrings.hintBumped);
      cancelReset.current = kit.scope.setTimeout(resetRun, RESULT_PAUSE_MS);
      return;
    }
    if (!next.fired.includes('robot') || !next.fired.includes('second')) {
      void kit.speak(touch ? eventStrings.hintFireBothTouch : eventStrings.hintFireBoth);
      return;
    }
    const diff = compareDrawings(next.segments, puzzle.target);
    const hasMistake = diff.extra.length > 0 || diff.wrongColor.length > 0 || next.segments.length === 0;
    if (hasMistake || next.fires >= puzzle.fireOrder.length) {
      const onlyWrongColor = diff.wrongColor.length > 0 && diff.extra.length === 0 && diff.missing.length === 0;
      kit.hint(onlyWrongColor ? sharedStrings.hintWrongColor : sharedStrings.hintAnotherWay);
      cancelReset.current = kit.scope.setTimeout(resetRun, RESULT_PAUSE_MS);
    }
  };

  const fireRef = useRef(fire);
  useEffect(() => {
    fireRef.current = fire;
  });

  useEffect(
    () =>
      kit.scope.listen(window, 'keydown', (event: Event) => {
        if (!(event instanceof KeyboardEvent) || event.repeat || event.key !== ' ') return;
        if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) return;
        event.preventDefault();
        fireRef.current('second');
      }),
    [kit.scope],
  );

  const refused = (reason: EditRefusal) => {
    if (reason === 'full') {
      const hasRepeat = puzzle.toolbox.some((item) => item.kind === 'repeat');
      void kit.speak(hasRepeat ? sharedStrings.boardFullRepeat : sharedStrings.boardFull);
    } else kit.play('nudge');
  };

  const startOver = () => {
    resetRun();
    setSolved(false);
    const nextRobot = clearProgram(editors.robot, puzzle.starting.robot);
    const nextSecond = clearProgram(editors.second, puzzle.starting.second);
    setEditors({ robot: nextRobot, second: nextSecond });
    saveTrigger('robot', nextRobot);
    saveTrigger('second', nextSecond);
  };

  const activeEditor = editors[activeTab];
  const robotLabel = touch ? eventStrings.whenRobotTouch : eventStrings.whenRobot;
  const runRobotLabel = touch ? eventStrings.runRobotTouch : eventStrings.runRobot;
  const world = eventLoopWorld(puzzle, runState.robot);

  return (
    <div className='rel-screen' data-solved={solved} data-puzzle={puzzle.id}>
      <fieldset className='rel-tabs' aria-label={t(strings.triggers)}>
        <button
          type='button'
          className='wk-button rel-tab'
          data-tab='robot'
          aria-pressed={activeTab === 'robot'}
          aria-label={t(robotLabel)}
          onPointerEnter={() => void kit.speakLabel([robotLabel])}
          onFocus={() => void kit.speakLabel([robotLabel])}
          onClick={() => setActiveTab('robot')}
        >
          <img src={robotArt} alt='' className='rp-picture' />
          <span className='wk-reading-text rel-tab-label' aria-hidden='true'>
            {t(robotLabel)}
          </span>
        </button>
        <button
          type='button'
          className='wk-button rel-tab'
          data-tab='second'
          aria-pressed={activeTab === 'second'}
          aria-label={t(eventStrings.whenSpace)}
          onPointerEnter={() => void kit.speakLabel([eventStrings.whenSpace])}
          onFocus={() => void kit.speakLabel([eventStrings.whenSpace])}
          onClick={() => setActiveTab('second')}
        >
          <SpacePicture />
          <span className='wk-reading-text rel-tab-label' aria-hidden='true'>
            {t(eventStrings.whenSpace)}
          </span>
        </button>
      </fieldset>

      <ProgramEditor
        kit={kit}
        editor={activeEditor}
        toolbox={puzzle.toolbox}
        limit={puzzle.blockLimit}
        locked={solved}
        active={null}
        flagged={[]}
        onChange={editActive}
        onRefused={refused}
      />

      <figure className='rp-stage-area' ref={paperRef} tabIndex={-1} aria-label={t(sharedStrings.drawing)}>
        <RobotStage
          canvas={world.canvas}
          robot={runState.robot}
          drawing={runState.segments}
          target={puzzle.target}
          finish={null}
          {...(world.rocks !== undefined ? { rocks: world.rocks } : {})}
          {...(world.redTiles !== undefined ? { redTiles: world.redTiles } : {})}
          hints={null}
          bump={null}
          tweenMs={kit.reducedMotion ? 0 : 240}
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

      <fieldset className='rp-controls' aria-label={t(sharedStrings.controls)}>
        <ControlButton
          kit={kit}
          speech={[runRobotLabel]}
          picture={<img src={robotArt} alt='' className='rp-picture' />}
          data-variant='primary'
          data-fire='robot'
          disabled={solved}
          onClick={(event) => {
            fire('robot');
            if (event.detail > 0) paperRef.current?.focus({ preventScroll: true });
          }}
        />
        <ControlButton
          kit={kit}
          speech={[eventStrings.runSpace]}
          picture={<SpacePicture />}
          data-variant='primary'
          data-fire='second'
          disabled={solved}
          onClick={() => fire('second')}
        />
        <ControlButton
          kit={kit}
          speech={[sharedStrings.robotToStart]}
          picture={<ToStartPicture />}
          data-control='to-start'
          disabled={solved}
          onClick={resetRun}
        />
        <ControlButton
          kit={kit}
          speech={[sharedStrings.undo]}
          picture={<UndoPicture />}
          data-control='undo'
          disabled={solved || activeEditor.past.length === 0}
          onClick={() => editActive(undo(activeEditor))}
        />
        <ControlButton
          kit={kit}
          speech={[sharedStrings.startOver]}
          picture={<StartOverPicture />}
          data-control='start-over'
          disabled={solved}
          onClick={startOver}
        />
      </fieldset>
    </div>
  );
}
