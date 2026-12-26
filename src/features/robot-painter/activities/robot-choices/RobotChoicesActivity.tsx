import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { ACTIVITY_PATH } from '../../../../activityShell/paths.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { strings as freeDrawStrings } from '../robot-free-draw/strings.ts';
import { clearProgram, startEditor, undo, type EditorState } from '../../editor/editorState.ts';
import { ProgramEditor } from '../../editor/ProgramEditor.tsx';
import { EMPTY_PROGRAM, type EditRefusal } from '../../editor/programEdit.ts';
import { boardWorld, runChoicePuzzle, type ChoicePuzzle } from '../../engine/choices.ts';
import { samePoint, type Segment } from '../../engine/geometry.ts';
import { stepProgram, type RobotState, type RunStep } from '../../engine/interpreter.ts';
import { validateProgram } from '../../engine/validate.ts';
import { savedProgram, type RobotWork } from '../../savedWork.ts';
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
} from '../../screen/parts.tsx';
import { RobotStage, type StageBump } from '../../stage/RobotStage.tsx';
import { strings as sharedStrings } from '../../strings.ts';
import { RESULT_PAUSE_MS } from '../../timing.ts';
import { steps } from './level.ts';
import { strings } from './strings.ts';
import '../../screen/robotPainter.css';
import './robotChoices.css';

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

export default function RobotChoicesActivity({ level: puzzle, kit }: ActivityProps<ChoicePuzzle, RobotWork>) {
  const navigate = useNavigate();
  const stepIndex = steps.findIndex((step) => step.id === puzzle.id);
  const isLast = stepIndex < 0 || stepIndex >= steps.length - 1;
  const key = `choice:${puzzle.id}`;

  const [editor, setEditor] = useState<EditorState>(() => {
    const saved = savedProgram(kit.state.value, key, puzzle.toolbox, puzzle.blockLimit);
    return startEditor(saved ?? EMPTY_PROGRAM);
  });
  const [views, setViews] = useState<BoardView[]>(() => initialBoardViews(puzzle));
  const [running, setRunning] = useState(false);
  const [solved, setSolved] = useState(false);
  const cancelTimer = useRef<(() => void) | null>(null);
  const stepperRef = useRef<{ gens: (Generator<RunStep, unknown> | null)[]; done: boolean[] } | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const choicesRef = useRef<HTMLDivElement | null>(null);

  const instruction =
    puzzle.intro === 'if-rock'
      ? strings.introIfRock
      : puzzle.intro === 'if-tile'
        ? strings.introIfTile
        : strings.instruction;

  useEffect(() => {
    kit.setInstruction(instruction);
  }, [instruction, kit]);

  useEffect(() => {
    if (solved) choicesRef.current?.focus();
  }, [solved]);

  const savedProgramRef = useRef(editor.program);
  const update = kit.state.update;
  useEffect(() => {
    if (savedProgramRef.current === editor.program) return;
    savedProgramRef.current = editor.program;
    update((work) => ({ ...work, programs: { ...work.programs, [key]: editor.program } }));
  }, [editor.program, key, update]);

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
      void kit.speakSequence([feedback.youDidIt, isLast ? sharedStrings.chooseFreeDraw : sharedStrings.choose]);
      return;
    }
    const anyBumped = result.boards.some((b) => b.bumped);
    kit.hint(anyBumped ? strings.hintBumped : strings.hintNotAll);
    cancelTimer.current = kit.scope.setTimeout(resetBoards, RESULT_PAUSE_MS);
  };

  const stepAllOnce = (): boolean => {
    if (stepperRef.current === null) {
      const checked = validateProgram(editor.program);
      if (!checked.ok) return true;
      stepperRef.current = {
        gens: puzzle.boards.map((board) => stepProgram(checked.program, boardWorld(board))),
        done: puzzle.boards.map(() => false),
      };
    }
    const state = stepperRef.current;
    let anyLive = false;
    const nextViews = views.map((prev, index): BoardView => {
      const gen = state.gens[index];
      const board = puzzle.boards[index];
      if (gen === null || gen === undefined || board === undefined || state.done[index] === true) return prev;
      const step = gen.next();
      if (step.done === true) {
        state.done[index] = true;
        return { ...prev, active: null, reached: samePoint(prev.robot, board.finish) && prev.bump === null };
      }
      anyLive = true;
      const event = step.value.event;
      const bump =
        event.kind === 'bumped'
          ? { key: (prev.bump?.key ?? 0) + 1, at: step.value.robot, blocked: event.blocked }
          : null;
      return {
        robot: step.value.robot,
        drawing: step.value.drawing,
        bump,
        active: { blockId: step.value.blockId, within: step.value.within },
        reached: samePoint(step.value.robot, board.finish) && bump === null,
      };
    });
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
    stepperRef.current = {
      gens: puzzle.boards.map((board) => stepProgram(checked.program, boardWorld(board))),
      done: puzzle.boards.map(() => false),
    };
    setViews(initialBoardViews(puzzle));
    setRunning(true);
  };

  useEffect(() => {
    if (!running) return undefined;
    const cancel = kit.scope.setTimeout(
      () => {
        const finished = stepAllOnce();
        if (finished) setRunning(false);
      },
      kit.reducedMotion ? 80 : 260,
    );
    return cancel;
  });

  const refused = (reason: EditRefusal) => {
    if (reason === 'full') void kit.speak(sharedStrings.boardFullRepeat);
    else kit.play('nudge');
  };

  const edit = (next: EditorState) => {
    setEditor(next);
    if (next.program !== editor.program) resetBoards();
  };

  const active = views.find((v) => v.active !== null)?.active ?? null;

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
                tweenMs={kit.reducedMotion ? 0 : 200}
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
              speech={[isLast ? freeDrawStrings.title : sharedStrings.nextPicture]}
              picture={<NextPicture puzzle={isLast ? null : undefined} freeDraw={isLast} />}
              className='rp-choice'
              data-choice='next'
              onClick={() => {
                if (isLast) void navigate({ to: ACTIVITY_PATH('robot-free-draw') });
                else kit.roundComplete();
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
          onClick={() => (running ? resetBoards() : go())}
        />
        <ControlButton
          kit={kit}
          speech={[sharedStrings.stepOnce]}
          picture={<StepPicture />}
          data-control='step'
          disabled={solved || running}
          onClick={() => {
            stopTimer();
            stepAllOnce();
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
            setEditor(clearProgram(editor, EMPTY_PROGRAM));
          }}
        />
      </fieldset>
    </div>
  );
}
