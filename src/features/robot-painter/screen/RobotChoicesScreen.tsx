import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../activityShell/kit.ts';
import { ACTIVITY_PATH, AREA_PATH } from '../../../activityShell/paths.ts';
import type { Band } from '../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { feedback } from '../../../core/strings/shared/index.ts';
import { strings as choiceStrings } from '../activities/robot-choices/strings.ts';
import { strings as freeDrawStrings } from '../activities/robot-free-draw/strings.ts';
import { clearProgram, startEditor, undo, type EditorState } from '../editor/editorState.ts';
import { ProgramEditor } from '../editor/ProgramEditor.tsx';
import { EMPTY_PROGRAM, type EditRefusal } from '../editor/programEdit.ts';
import { boardWorld, runChoicePuzzle, type ChoicePuzzle } from '../engine/choices.ts';
import { samePoint, type Segment } from '../engine/geometry.ts';
import { runProgram, stepProgram, type RobotState, type RunStep } from '../engine/interpreter.ts';
import { validateProgram } from '../engine/validate.ts';
import { savedProgram, type RobotWork } from '../savedWork.ts';
import { RobotStage, type StageBump } from '../stage/RobotStage.tsx';
import { strings as sharedStrings } from '../strings.ts';
import { RESULT_PAUSE_MS, stepPause, stepsPerTick } from '../timing.ts';
import {
  ControlButton,
  GoPicture,
  NextPicture,
  StartOverPicture,
  StayPicture,
  StepPicture,
  StopPicture,
  ToStartPicture,
  UndoPicture,
} from './parts.tsx';
import { SavedRobotWork, useSavedProgramSync } from './SavedRobotWork.tsx';
import { useFreeDrawVisible } from './useFreeDrawVisible.ts';
import './robotPainter.css';
import '../activities/robot-choices/robotChoices.css';

interface BoardView {
  readonly robot: RobotState;
  readonly drawing: readonly Segment[];
  readonly bump: StageBump | null;
  readonly active: { readonly blockId: string; readonly within: readonly string[] } | null;
  readonly reached: boolean;
}

function initialBoardViews(puzzle: ChoicePuzzle): BoardView[] {
  return puzzle.boards.map((board) => ({
    robot: board.start,
    drawing: [],
    bump: null,
    active: null,
    reached: false,
  }));
}

function choiceIntro(puzzle: ChoicePuzzle): SpokenHandle | null {
  const { intro } = puzzle;
  if (intro === undefined) return null;
  switch (intro) {
    case 'if-rock':
      return choiceStrings.introIfRock;
    case 'if-tile':
      return choiceStrings.introIfTile;
    case 'if-else':
      return choiceStrings.introIfElse;
    case 'repeat-until':
      return choiceStrings.introRepeatUntil;
  }
}

function choiceGoalInstruction(puzzle: ChoicePuzzle, fallback: SpokenHandle): SpokenHandle {
  const hasIf = puzzle.toolbox.some((item) => item.kind === 'if' || item.kind === 'if-else');
  if (!hasIf && puzzle.toolbox.some((item) => item.kind === 'repeat-until')) {
    return choiceStrings.instructionRepeatUntil;
  }
  return fallback;
}

export interface RobotChoicesScreenProps {
  readonly level: ChoicePuzzle;
  readonly band: Band;
  readonly kit: ActivityProps<ChoicePuzzle, RobotWork>['kit'];
  readonly steps: readonly ChoicePuzzle[];
  readonly keyPrefix: string;
  readonly defaultInstruction?: SpokenHandle;
}

export function RobotChoicesScreen(props: RobotChoicesScreenProps) {
  const workKey = `${props.keyPrefix}:${props.level.id}`;
  return (
    <SavedRobotWork kit={props.kit} workKey={workKey}>
      {(work) => (
        <ChoicesScreenInner
          level={props.level}
          band={props.band}
          kit={props.kit}
          steps={props.steps}
          workKey={workKey}
          initialWork={work}
          defaultInstruction={props.defaultInstruction ?? choiceStrings.instruction}
        />
      )}
    </SavedRobotWork>
  );
}

function ChoicesScreenInner({
  level: puzzle,
  band,
  kit,
  steps,
  workKey: key,
  initialWork,
  defaultInstruction,
}: {
  readonly level: ChoicePuzzle;
  readonly band: Band;
  readonly kit: ActivityProps<ChoicePuzzle, RobotWork>['kit'];
  readonly steps: readonly ChoicePuzzle[];
  readonly workKey: string;
  readonly initialWork: RobotWork;
  readonly defaultInstruction: SpokenHandle;
}) {
  const navigate = useNavigate();
  const freeDrawVisible = useFreeDrawVisible(band);
  const stepIndex = steps.findIndex((step) => step.id === puzzle.id);
  const isLast = stepIndex < 0 || stepIndex >= steps.length - 1;

  const [editor, setEditor] = useState<EditorState>(() => {
    const saved = savedProgram(initialWork, key, puzzle.toolbox, puzzle.blockLimit);
    return startEditor(saved ?? EMPTY_PROGRAM);
  });
  const saveProgram = useSavedProgramSync(kit, key, editor.program);
  const [views, setViews] = useState<BoardView[]>(() => initialBoardViews(puzzle));
  const [running, setRunning] = useState(false);
  const [solved, setSolved] = useState(false);
  const [glideMs, setGlideMs] = useState(() => Math.round(stepPause(1, band) * 0.85));
  const cancelTimer = useRef<(() => void) | null>(null);
  const stepperRef = useRef<{
    gens: (Generator<RunStep, unknown> | null)[];
    done: boolean[];
    views: BoardView[];
    waitMs: number;
    batch: number;
  } | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const choicesRef = useRef<HTMLDivElement | null>(null);

  const intro = choiceIntro(puzzle);
  const goalInstruction = choiceGoalInstruction(puzzle, defaultInstruction);

  useEffect(() => {
    if (intro === null) {
      kit.setInstruction(goalInstruction);
      return;
    }
    // Speak the new block's meaning followed by the goal, then leave the goal on screen and on Replay.
    kit.setInstruction([intro, goalInstruction]);
    kit.setInstruction(goalInstruction, { speak: false });
  }, [goalInstruction, intro, kit]);

  useEffect(() => {
    if (solved) choicesRef.current?.focus();
  }, [solved]);

  const stopTimer = () => {
    cancelTimer.current?.();
    cancelTimer.current = null;
  };

  const resetBoards = () => {
    stopTimer();
    stepperRef.current = null;
    setRunning(false);
    setViews(initialBoardViews(puzzle));
  };

  const finishRun = () => {
    const checked = validateProgram(editor.program);
    if (!checked.ok) return;
    const result = runChoicePuzzle(puzzle, checked.program);
    setRunning(false);
    stepperRef.current = null;
    setViews(
      result.boards.map((board, index) => ({
        robot: board.run.robot,
        drawing: board.segments,
        bump:
          board.bumped && board.run.bumps[0] !== undefined
            ? { key: index + 1, at: board.run.bumps[0].at, blocked: board.run.bumps[0].blocked }
            : null,
        active: null,
        reached: board.reached,
      })),
    );
    if (result.solved) {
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
    if (editor.program.blocks.length === 0 || result.boards.every((b) => b.run.steps === 0)) {
      kit.hint(sharedStrings.hintNothingDrawn);
    } else if (result.boards.some((b) => b.run.hitUntilLimit === true)) {
      kit.hint(sharedStrings.hintUntilLimit);
    } else if (result.boards.some((b) => b.run.outcome === 'step-limit')) {
      kit.hint(sharedStrings.hintStepLimit);
    } else if (result.boards.some((b) => b.bumpedRock)) {
      kit.hint(choiceStrings.hintBumpedRock);
    } else if (result.boards.some((b) => b.bumped)) {
      kit.hint(sharedStrings.hintBumped);
    } else if (result.boards.every((b) => !b.reached)) {
      kit.hint(choiceStrings.hintNoneReached);
    } else {
      kit.hint(choiceStrings.hintNotAll);
    }
    cancelTimer.current = kit.scope.setTimeout(resetBoards, RESULT_PAUSE_MS);
  };

  const stepBoards = (batchSize: number): boolean => {
    if (stepperRef.current === null) {
      const checked = validateProgram(editor.program);
      if (!checked.ok) return true;
      const total = Math.max(...puzzle.boards.map((board) => runProgram(checked.program, boardWorld(board)).steps));
      stepperRef.current = {
        gens: puzzle.boards.map((board) => stepProgram(checked.program, boardWorld(board))),
        done: puzzle.boards.map(() => false),
        views: initialBoardViews(puzzle),
        waitMs: stepPause(total, band),
        batch: stepsPerTick(total, band),
      };
    }
    const state = stepperRef.current;
    let anyLive = false;
    const nextViews = state.views.map((prev, index): BoardView => {
      const gen = state.gens[index];
      const board = puzzle.boards[index];
      if (gen === null || gen === undefined || board === undefined || state.done[index] === true) return prev;
      let last: RunStep | null = null;
      let bumpedStep: RunStep | null = null;
      let bumpCount = prev.bump?.key ?? 0;
      for (let taken = 0; taken < batchSize; taken++) {
        const step = gen.next();
        if (step.done === true) {
          state.done[index] = true;
          break;
        }
        last = step.value;
        if (step.value.event.kind === 'bumped') {
          bumpCount += 1;
          bumpedStep = step.value;
        }
      }
      if (last === null) {
        return { ...prev, active: null, reached: samePoint(prev.robot, board.finish) && prev.bump === null };
      }
      if (state.done[index] !== true) anyLive = true;
      const bump =
        bumpedStep !== null && bumpedStep.event.kind === 'bumped'
          ? { key: bumpCount, at: bumpedStep.robot, blocked: bumpedStep.event.blocked }
          : null;
      return {
        robot: last.robot,
        drawing: last.drawing,
        bump,
        active: state.done[index] === true ? null : { blockId: last.blockId, within: last.within },
        reached: samePoint(last.robot, board.finish) && bump === null,
      };
    });
    state.views = nextViews;
    setViews(nextViews);
    if (!anyLive) {
      finishRun();
      return true;
    }
    return false;
  };

  const go = () => {
    if (solved || running) return;
    stopTimer();
    const checked = validateProgram(editor.program);
    if (!checked.ok) return;
    const total = Math.max(...puzzle.boards.map((board) => runProgram(checked.program, boardWorld(board)).steps));
    const waitMs = stepPause(total, band);
    const batch = stepsPerTick(total, band);
    setGlideMs(batch > 1 ? 0 : Math.round(waitMs * 0.85));
    const startViews = initialBoardViews(puzzle);
    stepperRef.current = {
      gens: puzzle.boards.map((board) => stepProgram(checked.program, boardWorld(board))),
      done: puzzle.boards.map(() => false),
      views: startViews,
      waitMs,
      batch,
    };
    setViews(startViews);
    setRunning(true);
    const tick = () => {
      const finished = stepBoards(batch);
      if (finished) return;
      cancelTimer.current = kit.scope.setTimeout(tick, waitMs);
    };
    tick();
  };

  const refused = (reason: EditRefusal) => {
    if (reason === 'full') {
      const hasRepeat = puzzle.toolbox.some((item) => item.kind === 'repeat' || item.kind === 'repeat-until');
      void kit.speak(hasRepeat ? sharedStrings.boardFullRepeat : sharedStrings.boardFull);
    } else kit.play('nudge');
  };

  const edit = (next: EditorState) => {
    setEditor(next);
    if (next.program !== editor.program) {
      saveProgram(next.program);
      resetBoards();
    }
  };

  const active = views.find((v) => v.active !== null)?.active ?? null;
  const tweenMs = kit.reducedMotion ? 0 : glideMs;

  return (
    <div className='rc-screen' data-solved={solved} data-puzzle={puzzle.id}>
      <ProgramEditor
        kit={kit}
        editor={editor}
        toolbox={puzzle.toolbox}
        limit={puzzle.blockLimit}
        locked={running || solved}
        active={active}
        flagged={[]}
        onChange={edit}
        onRefused={refused}
      />

      <div className='rc-boards' ref={paperRef} data-boards={puzzle.boards.length}>
        {puzzle.boards.map((board, index) => {
          const view = views[index] ?? {
            robot: board.start,
            drawing: [],
            bump: null,
            active: null,
            reached: false,
          };
          return (
            <figure
              key={board.id}
              className='rc-board'
              data-board={board.id}
              data-reached={view.reached}
              aria-label={t(sharedStrings.drawing)}
            >
              <RobotStage
                canvas={board.canvas}
                robot={view.robot}
                drawing={view.drawing}
                target={null}
                finish={board.finish}
                rocks={board.rocks}
                redTiles={board.redTiles}
                hints={null}
                bump={view.bump}
                tweenMs={tweenMs}
                scope={kit.scope}
                clock={kit.clock}
              />
            </figure>
          );
        })}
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
                resetBoards();
              }}
            />
          </div>
        )}
      </div>

      <fieldset className='rp-controls rc-controls' aria-label={t(sharedStrings.controls)}>
        <ControlButton
          kit={kit}
          speech={[running ? sharedStrings.stop : sharedStrings.go]}
          picture={running ? <StopPicture /> : <GoPicture />}
          className='rp-go'
          data-variant='primary'
          data-control='go'
          disabled={solved}
          onClick={(event) => {
            if (!running) go();
            // The second click of a double-click would stop the run it just started.
            else if (event.detail <= 1) resetBoards();
          }}
        />
        <ControlButton
          kit={kit}
          speech={[sharedStrings.stepOnce]}
          picture={<StepPicture />}
          data-control='step'
          disabled={solved || running}
          onClick={() => {
            stopTimer();
            stepBoards(1);
          }}
        />
        <ControlButton
          kit={kit}
          speech={[sharedStrings.robotToStart]}
          picture={<ToStartPicture />}
          data-control='to-start'
          disabled={solved}
          onClick={resetBoards}
        />
        <ControlButton
          kit={kit}
          speech={[sharedStrings.undo]}
          picture={<UndoPicture />}
          data-control='undo'
          disabled={solved || running || editor.past.length === 0}
          onClick={() => edit(undo(editor))}
        />
        <ControlButton
          kit={kit}
          speech={[sharedStrings.startOver]}
          picture={<StartOverPicture />}
          data-control='start-over'
          disabled={solved || running}
          onClick={() => {
            resetBoards();
            const next = clearProgram(editor, EMPTY_PROGRAM);
            setEditor(next);
            saveProgram(next.program);
          }}
        />
      </fieldset>
    </div>
  );
}
