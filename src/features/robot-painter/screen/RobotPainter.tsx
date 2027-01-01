import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import { ACTIVITY_PATH, AREA_PATH } from '../../../activityShell/paths.ts';
import { Emoji } from '../../../components/ui/Emoji.tsx';
import type { Band } from '../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../core/strings/shared/index.ts';
import { openPaintStudioWith } from '../../paint-studio/startingPicture.ts';
import { strings as freeDrawStrings } from '../activities/robot-free-draw/strings.ts';
import { hintSpeech, introSpeech } from '../blocks/speech.ts';
import { toPaintPicture } from '../engine/drawing.ts';
import type { FreeMode } from '../engine/freeMode.ts';
import { insideCanvas, samePoint, type Segment } from '../engine/geometry.ts';
import { runProgram, stepProgram, type RobotState, type RunResult, type World } from '../engine/interpreter.ts';
import { MOVE_DIRECTIONS, PEN_COLORS, type BlockDraft, type Program } from '../engine/program.ts';
import { canReachGoal, checkRun, DIRECT_PRESS_LIMIT, whyBlank, type Hint, type Puzzle } from '../engine/puzzle.ts';
import { freeKey, packWalk, savedProgram, type RobotWork } from '../savedWork.ts';
import { validateProgram, type ValidProgram } from '../engine/validate.ts';
import { clearProgram, commit, startEditor, undo, type EditorState } from '../editor/editorState.ts';
import { ProgramEditor } from '../editor/ProgramEditor.tsx';
import { appendBlock, EMPTY_PROGRAM, MAIN, removeBlock, type EditRefusal } from '../editor/programEdit.ts';
import { RobotStage, stageSizes, type StageBump } from '../stage/RobotStage.tsx';
import { useRobotRun } from '../stage/useRobotRun.ts';
import { strings } from '../strings.ts';
import { RESULT_PAUSE_MS, VISUAL_HINT_AFTER } from '../timing.ts';
import { SavedRobotWork, useSavedProgramSync } from './SavedRobotWork.tsx';
import { useFreeDrawVisible } from './useFreeDrawVisible.ts';
import { usePaintStudioVisible } from './usePaintStudioVisible.ts';
import {
  ArrowPad,
  ColorChoices,
  ControlButton,
  DrawingPreview,
  GoPicture,
  NextPicture,
  OrderPlanStrip,
  PlanStrip,
  StartOverPicture,
  StayPicture,
  StepPicture,
  StopPicture,
  ToStartPicture,
  UndoPicture,
} from './parts.tsx';
import './robotPainter.css';

/**
 * The robot painter screen for a puzzle or for free play. Three layouts:
 *
 * - `direct`: arrows that move the robot at once. The first tier 1 puzzles, and free play for the
 *   youngest children.
 * - `plan`: the youngest children's plan of a few arrows, a row of places, and go.
 * - `editor`: a toolbox, a program with repeats and defined blocks, and the run controls.
 */

type RobotMode =
  | { readonly kind: 'puzzle'; readonly puzzle: Puzzle }
  | { readonly kind: 'free'; readonly free: FreeMode };

type Layout = 'direct' | 'plan' | 'editor';

function layoutOf(mode: RobotMode, band: Band): Layout {
  const direct = mode.kind === 'puzzle' ? mode.puzzle.kind === 'direct' : mode.free.style === 'direct';
  if (direct) return 'direct';
  if (band === 'band-3-5') {
    const arrowsOnly = mode.kind === 'puzzle' && mode.puzzle.toolbox.every((item) => item.kind === 'move');
    if (arrowsOnly) return 'plan';
  }
  return 'editor';
}

function goalInstructionOf(mode: RobotMode, layout: Layout): SpokenHandle {
  if (mode.kind === 'free') return layout === 'direct' ? strings.doFreeDirect : strings.doFreeBuild;
  const { puzzle } = mode;
  // fixSwappedArrows uses its own goal wording because two arrows traded places rather than one being wrong.
  if (puzzle.intro === 'fix-swapped') return introSpeech(puzzle.intro);
  if (layout === 'direct') return strings.doDirect;
  if (puzzle.kind === 'predict') {
    return puzzle.predict?.kind === 'drawing' ? strings.doPredictDrawing : strings.doPredictSpot;
  }
  if (puzzle.kind === 'order') return layout === 'plan' ? strings.doOrderPlan : strings.doOrder;
  if (puzzle.kind === 'fix') return strings.doFix;
  if (layout === 'plan') return strings.doPlan;
  if (puzzle.solution.definitions.length > 0) return strings.doDefine;
  return strings.doBuild;
}

function blockIntroOf(mode: RobotMode): SpokenHandle | null {
  if (mode.kind !== 'puzzle' || mode.puzzle.intro === undefined || mode.puzzle.intro === 'fix-swapped') return null;
  return introSpeech(mode.puzzle.intro);
}

/** What the screen starts from: the child's saved program or walk when there is one. */
function restoredWork(
  mode: RobotMode,
  band: Band,
  layout: Layout,
  work: RobotWork,
  world: World,
  workKey?: string,
  enforceLimit = false,
) {
  const puzzle = mode.kind === 'puzzle' ? mode.puzzle : null;
  const toolbox = puzzle?.toolbox ?? (mode.kind === 'free' ? mode.free.toolbox : []);
  const limit = puzzle?.blockLimit ?? (mode.kind === 'free' ? mode.free.blockLimit : 0);
  const key = workKey ?? puzzle?.id ?? freeKey(band);
  const fallback = puzzle?.startingProgram ?? EMPTY_PROGRAM;
  let program = savedProgram(work, key, toolbox, limit, enforceLimit) ?? fallback;
  let shown: ValidProgram | null = null;
  // Only an arrow walk and free play show what they drew; a puzzle's paper waits for go.
  if (puzzle === null || layout === 'direct') shown = checked(program);
  // A walk that reached the flower, or can no longer reach it, starts fresh.
  if (puzzle !== null && layout === 'direct' && shown !== null) {
    const run = runProgram(shown, world);
    if (checkRun(puzzle, run).solved || !canReachGoal(puzzle, run.robot)) {
      program = EMPTY_PROGRAM;
      shown = null;
    }
  }
  const walk = puzzle === null && layout === 'direct' ? work.walks[key] : undefined;
  const direct: DirectState =
    walk !== undefined && insideCanvas(walk.robot, world.canvas)
      ? { ...startDirect(world), robot: walk.robot, drawing: walk.drawing }
      : startDirect(world);
  return { key, program, shown, direct };
}

/** Validates the program the screen holds. Edits keep it valid, so this only guards. */
function checked(program: Program) {
  const result = validateProgram(program);
  return result.ok ? result.program : null;
}

interface DirectState {
  readonly robot: RobotState;
  readonly drawing: readonly Segment[];
  readonly bump: StageBump | null;
  readonly bumps: number;
}

function startDirect(world: World): DirectState {
  return { robot: world.start, drawing: [], bump: null, bumps: 0 };
}

export interface RobotPainterProps {
  readonly mode: RobotMode;
  readonly band: Band;
  /** The puzzle after this one in its tier, or null on the last puzzle (offers Robot drawing). */
  readonly nextPuzzle?: Puzzle | null | undefined;
  /** True for generated rounds, where solving advances to the next round instead of a sequence step. */
  readonly isRound?: boolean | undefined;
  /** Optional saved-work key override (for generated rounds, so each round starts clean). */
  readonly workKey?: string | undefined;
}

/** A held key is one press: the browser and the carry hook would each repeat it. */
function ignoreRepeats(event: KeyboardEvent) {
  if (!event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  event.stopPropagation();
}

export function RobotPainter(props: RobotPainterProps & { readonly kit: ActivityKit<RobotWork> }) {
  const workKey = props.workKey ?? (props.mode.kind === 'puzzle' ? props.mode.puzzle.id : freeKey(props.band));
  return (
    <SavedRobotWork kit={props.kit} workKey={workKey}>
      {() => <RobotScreen {...props} />}
    </SavedRobotWork>
  );
}

function RobotScreen({
  mode,
  band,
  nextPuzzle,
  isRound = false,
  workKey,
  kit,
}: RobotPainterProps & { readonly kit: ActivityKit<RobotWork> }) {
  const puzzle = mode.kind === 'puzzle' ? mode.puzzle : null;
  const world = puzzle?.world ?? (mode.kind === 'free' ? mode.free.world : null);
  if (world === null) throw new Error('A robot painter screen needs a puzzle or a free mode.');
  const toolbox = puzzle?.toolbox ?? (mode.kind === 'free' ? mode.free.toolbox : []);
  const limit = puzzle?.blockLimit ?? (mode.kind === 'free' ? mode.free.blockLimit : 0);
  const layout = layoutOf(mode, band);
  const freeDrawVisible = useFreeDrawVisible(band);
  const paintStudioVisible = usePaintStudioVisible(band);

  const navigate = useNavigate();
  const [restored] = useState(() => restoredWork(mode, band, layout, kit.state.value, world, workKey, isRound));
  const runner = useRobotRun(kit, world, band, restored.shown);
  const [editor, setEditor] = useState<EditorState>(() => startEditor(restored.program));
  const [direct, setDirect] = useState<DirectState>(() => restored.direct);
  // Saved as it changes, so leaving, painting it, or closing the app never loses it.
  const { key } = restored;
  const saveProgram = useSavedProgramSync(kit, key, editor.program, { onlyRound: isRound });
  const savedDirect = useRef(restored.direct);
  const update = kit.state.update;
  useEffect(() => {
    if (savedDirect.current === direct) return;
    savedDirect.current = direct;
    update((work) => ({ ...work, walks: { ...work.walks, [key]: packWalk(direct) } }));
  }, [direct, key, update]);
  const [solved, setSolved] = useState(false);
  const [visualHints, setVisualHints] = useState<readonly Hint[] | null>(null);
  const [selectedSpot, setSelectedSpot] = useState<number | null>(null);
  const [selectedDrawing, setSelectedDrawing] = useState<'correct' | 'decoy' | null>(null);
  const [predictMisses, setPredictMisses] = useState(0);
  const failures = useRef(0);
  const cancelResult = useRef<(() => void) | null>(null);
  const paper = useRef<HTMLElement | null>(null);
  const choices = useRef<HTMLDivElement | null>(null);
  const isPredict = puzzle?.kind === 'predict';
  const isOrder = puzzle?.kind === 'order';
  const predict = puzzle?.predict;
  const allowFreeEvents = mode.kind === 'free' && mode.free.allowEvents === true;

  // Each puzzle kind has its own goal instruction; puzzles that introduce a new block
  // speak that first, on Replay too, and show only the goal.
  const goalInstruction = goalInstructionOf(mode, layout);
  const blockIntro = blockIntroOf(mode);
  useEffect(() => {
    if (blockIntro === null) {
      kit.setInstruction(goalInstruction);
      return;
    }
    kit.setInstruction([blockIntro, goalInstruction], { shown: goalInstruction });
  }, [blockIntro, goalInstruction, kit]);

  useEffect(() => {
    if (solved) choices.current?.focus();
  }, [solved]);

  const directions = MOVE_DIRECTIONS.filter((direction) =>
    toolbox.some((item) => item.kind === 'move' && item.direction === direction),
  );
  const penColors = PEN_COLORS.filter((color) => toolbox.some((item) => item.kind === 'color' && item.color === color));
  const running = runner.status === 'running';

  // Free play ends at the parent's session length only at a calm moment: after a direct move or a
  // finished program, never part way through a run, even one paused by "one step".
  const free = puzzle === null;
  const directFree = free && layout === 'direct';
  const stageRobot = directFree ? direct.robot : runner.view.robot;
  const stageDrawing = directFree ? direct.drawing : runner.view.drawing;
  const stageBump = directFree ? direct.bump : runner.view.bump;
  const midRun = runner.status === 'running' || runner.status === 'paused';
  useEffect(() => (free && midRun ? kit.holdCheckpoint() : undefined), [free, midRun, kit]);

  const stopResultPause = () => {
    cancelResult.current?.();
    cancelResult.current = null;
  };

  const refused = (reason: EditRefusal) => {
    if (reason === 'full') {
      const hasRepeat = toolbox.some((item) => item.kind === 'repeat');
      void kit.speak(hasRepeat ? strings.boardFullRepeat : strings.boardFull);
    } else kit.play('nudge');
  };

  const isLastPuzzle = !isRound && puzzle !== null && nextPuzzle === null;

  const markSolved = () => {
    setSolved(true);
    // The next picture opens now, whether the child goes on or stays here and leaves later.
    if (puzzle !== null && !isRound) kit.stepSolved();
    kit.feedback.correct(paper.current === null ? {} : { at: paper.current });
    const afterPrompt = isLastPuzzle ? (freeDrawVisible ? strings.chooseFreeDraw : strings.chooseArea) : strings.choose;
    void kit.speakSequence([feedback.youDidIt, afterPrompt]);
  };

  const ended = (result: RunResult) => {
    if (puzzle === null) {
      if (result.hitUntilLimit === true) void kit.speak(strings.hintUntilLimit);
      else if (result.outcome === 'step-limit') void kit.speak(strings.hintStepLimit);
      // The run's hold lets go when the screen shows it ended; the check waits for that.
      kit.checkpoint();
      return;
    }
    if (isPredict && predict !== undefined) {
      const guessedRight =
        predict.kind === 'spot'
          ? selectedSpot !== null &&
            predict.spots[selectedSpot] !== undefined &&
            samePoint(predict.spots[selectedSpot], puzzle.finish)
          : selectedDrawing === 'correct';
      if (guessedRight) {
        markSolved();
        return;
      }
      setPredictMisses((count) => count + 1);
      kit.hint(predict.kind === 'spot' ? strings.predictTryAgain : strings.predictDrawingTryAgain);
      cancelResult.current = kit.scope.setTimeout(() => {
        cancelResult.current = null;
        runner.reset();
      }, RESULT_PAUSE_MS);
      return;
    }
    const check = checkRun(puzzle, result);
    if (check.solved) {
      markSolved();
      return;
    }
    failures.current += 1;
    const first = check.hints[0];
    const hasMissing = check.hints.some((hint) => hint.kind === 'missing-line');
    const hasExtra = check.hints.some((hint) => hint.kind === 'extra-line');
    if (
      hasMissing &&
      hasExtra &&
      first?.kind !== 'until-limit' &&
      first?.kind !== 'step-limit' &&
      first?.kind !== 'bumped'
    ) {
      kit.hint(strings.hintAnotherWay);
    } else if (first !== undefined) {
      kit.hint(layout === 'plan' && first.kind === 'nothing-drawn' ? strings.hintNoArrows : hintSpeech(first));
    }
    // Show hint marks on the first unsolved try for the youngest band so they can see both errors.
    const visualAfter = band === 'band-3-5' ? 1 : VISUAL_HINT_AFTER;
    if (failures.current >= visualAfter) setVisualHints(check.hints);
    // The child sees where the robot ended, then it goes back to the start. The program stays.
    cancelResult.current = kit.scope.setTimeout(() => {
      cancelResult.current = null;
      runner.reset();
    }, RESULT_PAUSE_MS);
  };

  const go = () => {
    if (solved || running) return;
    if (isPredict && predict !== undefined) {
      const hasGuess = predict.kind === 'spot' ? selectedSpot !== null : selectedDrawing !== null;
      if (!hasGuess) {
        kit.play('nudge');
        void kit.speak(strings.predictPickFirst);
        return;
      }
    }
    stopResultPause();
    const program = checked(editor.program);
    if (program === null) return;
    if (runner.status === 'ended') runner.reset();
    setVisualHints(null);
    runner.run(program, ended);
  };

  const fireFreeEvent = () => {
    if (!allowFreeEvents || running) return;
    const eventBlocks = editor.program.onEvent;
    if (eventBlocks === undefined || eventBlocks.length === 0) {
      kit.play('nudge');
      void kit.speak(strings.eventEmpty);
      return;
    }
    const eventProgram = checked({ blocks: eventBlocks, definitions: editor.program.definitions });
    if (eventProgram === null) return;
    stopResultPause();
    runner.runFrom(eventProgram, stageRobot, stageDrawing, ended);
  };

  const fireFreeEventRef = useRef(fireFreeEvent);
  useEffect(() => {
    fireFreeEventRef.current = fireFreeEvent;
  });

  useEffect(() => {
    if (!allowFreeEvents) return undefined;
    return kit.scope.listen(window, 'keydown', (event: Event) => {
      if (!(event instanceof KeyboardEvent) || event.repeat || event.key !== ' ') return;
      if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) return;
      if (editor.program.onEvent === undefined) return;
      event.preventDefault();
      fireFreeEventRef.current();
    });
  }, [allowFreeEvents, editor.program.onEvent, kit.scope]);

  const stepOnce = () => {
    if (solved || running) return;
    stopResultPause();
    const program = checked(editor.program);
    if (program === null) return;
    if (runner.status === 'ended') runner.reset();
    setVisualHints(null);
    runner.stepOnce(program, ended);
  };

  const robotToStart = () => {
    stopResultPause();
    runner.reset();
  };

  /** Any change to the program. A run part way through starts again from the start. */
  const edit = (next: EditorState) => {
    setEditor(next);
    if (next.program === editor.program) return;
    saveProgram(next.program);
    setVisualHints(null);
    stopResultPause();
    if (runner.status === 'paused' || (puzzle !== null && runner.status !== 'idle')) runner.reset();
  };

  /** An arrow or a color that runs at once. */
  const press = (draft: BlockDraft) => {
    if (solved) return;
    stopResultPause();
    if (directFree) {
      const single = appendBlock(EMPTY_PROGRAM, MAIN, draft, 1);
      if (!single.ok) {
        refused(single.reason);
        return;
      }
      const program = checked(single.program);
      if (program === null) return;
      const step = stepProgram(program, { canvas: world.canvas, start: direct.robot }).next();
      if (step.done === true) return;
      const event = step.value.event;
      const bumps = event.kind === 'bumped' ? direct.bumps + 1 : direct.bumps;
      const bump: StageBump | null =
        event.kind === 'bumped'
          ? { key: bumps, at: { x: step.value.robot.x, y: step.value.robot.y }, blocked: event.blocked }
          : null;
      const drawing =
        event.kind === 'moved' && event.segment !== null ? [...direct.drawing, event.segment] : direct.drawing;
      setDirect({ robot: step.value.robot, drawing, bump, bumps });
      kit.play('tap');
      if (event.kind === 'bumped') kit.play('nudge');
      kit.checkpoint();
      return;
    }
    // A child who wandered far on a direct puzzle starts over, so the press log stays small.
    const base = puzzle !== null && editor.program.blocks.length >= DIRECT_PRESS_LIMIT ? EMPTY_PROGRAM : editor.program;
    const result = appendBlock(base, MAIN, draft, limit);
    if (!result.ok) {
      refused(result.reason);
      return;
    }
    setEditor(commit(editor, result).state);
    const program = checked(result.program);
    if (program === null) return;
    kit.play('tap');
    const run = runner.show(program);
    if (puzzle === null) {
      kit.checkpoint();
      return;
    }
    if (checkRun(puzzle, run).solved) {
      markSolved();
      return;
    }
    const addedId = result.program.blocks.at(-1)?.id;
    const bumpedNow = addedId !== undefined && run.bumps.some((bump) => bump.blockId === addedId);
    const stuck = !canReachGoal(puzzle, run.robot);
    if (bumpedNow || stuck) {
      if (!bumpedNow) kit.play('nudge');
      cancelResult.current = kit.scope.setTimeout(() => {
        cancelResult.current = null;
        setEditor(startEditor(EMPTY_PROGRAM));
        runner.reset();
      }, RESULT_PAUSE_MS);
    }
  };

  /** The youngest children's plan: an arrow goes into the next place. */
  const plan = (draft: BlockDraft) => {
    if (solved || running) return;
    const result = appendBlock(editor.program, MAIN, draft, limit);
    if (!result.ok) {
      refused(result.reason);
      return;
    }
    kit.play('snap');
    edit(commit(editor, result).state);
  };

  /** Why there is nothing to paint yet, in words about what is missing. */
  const emptyHint = (): SpokenHandle => {
    if (layout === 'direct') return strings.doFreeDirect;
    const program = checked(editor.program);
    if (program === null || program.blocks.length === 0) return strings.hintNothingDrawn;
    const run = runProgram(program, world);
    return run.segments.length > 0 ? strings.hintPressGo : hintSpeech(whyBlank(run));
  };

  const paintIt = () => {
    if (stageDrawing.length === 0) {
      void kit.speak(emptyHint());
      return;
    }
    void navigate({ to: openPaintStudioWith({ kind: 'lines', ...toPaintPicture(stageDrawing, world.canvas) }) });
  };

  const startOver = () => {
    stopResultPause();
    setVisualHints(null);
    if (directFree) {
      setDirect(startDirect(world));
    } else {
      const next = clearProgram(editor, puzzle?.startingProgram ?? EMPTY_PROGRAM);
      setEditor(next);
      saveProgram(next.program);
    }
    runner.reset();
  };

  const stay = () => {
    setSolved(false);
    setVisualHints(null);
    setSelectedSpot(null);
    setSelectedDrawing(null);
    setPredictMisses(0);
    if (layout === 'direct') {
      const next = clearProgram(editor, puzzle?.startingProgram ?? EMPTY_PROGRAM);
      setEditor(next);
      saveProgram(next.program);
    }
    runner.reset();
  };

  const swapPlanBlocks = (fromIndex: number, toIndex: number) => {
    if (solved || running) return;
    const blocks = [...editor.program.blocks];
    const a = blocks[fromIndex];
    const b = blocks[toIndex];
    if (a === undefined || b === undefined) return;
    blocks[fromIndex] = b;
    blocks[toIndex] = a;
    edit(commit(editor, { ok: true, program: { ...editor.program, blocks } }).state);
  };

  const noToolbox = layout === 'editor' && (isOrder || isPredict);
  const stageSize = stageSizes(world.canvas);
  const vbWidth = world.canvas.width + stageSize.margin * 2;
  const vbHeight = world.canvas.height + stageSize.margin * 2;
  const revealPredict = predictMisses >= 2;
  const drawingOptions =
    predict?.kind === 'drawing' && puzzle !== null
      ? predict.correctFirst
        ? [
            { kind: 'correct' as const, segments: puzzle.target, label: strings.firstPicture },
            { kind: 'decoy' as const, segments: predict.decoyTarget, label: strings.secondPicture },
          ]
        : [
            { kind: 'decoy' as const, segments: predict.decoyTarget, label: strings.firstPicture },
            { kind: 'correct' as const, segments: puzzle.target, label: strings.secondPicture },
          ]
      : null;

  const flagged = visualHints?.flatMap((hint) => (hint.kind === 'bumped' ? hint.blockIds : [])) ?? [];
  const goOrStop = (event: MouseEvent) => {
    if (!running) go();
    // The second click of a double-click would stop the run it just started.
    else if (event.detail <= 1) runner.halt();
  };
  const goButton = (
    <ControlButton
      kit={kit}
      speech={[running ? strings.stop : strings.go]}
      picture={running ? <StopPicture /> : <GoPicture />}
      showLabel={layout === 'editor'}
      className='rp-go'
      data-variant='primary'
      data-control='go'
      disabled={solved}
      onClick={goOrStop}
    />
  );

  return (
    <div
      className='rp-screen'
      data-layout={layout}
      data-no-toolbox={noToolbox || undefined}
      data-predict={predict?.kind}
      data-solved={solved}
      data-puzzle={puzzle?.id}
      onKeyDownCapture={ignoreRepeats}
    >
      <figure className='rp-stage-area' ref={paper} aria-label={t(strings.drawing)}>
        {predict?.kind === 'spot' ? (
          <div
            className='rp-stage-frame'
            style={{ '--rp-aspect': String(vbWidth / vbHeight) } as Record<string, string>}
          >
            <RobotStage
              canvas={world.canvas}
              robot={stageRobot}
              drawing={stageDrawing}
              target={null}
              finish={solved ? (puzzle?.finish ?? null) : null}
              hints={visualHints}
              bump={stageBump}
              tweenMs={kit.reducedMotion ? 0 : Math.round(runner.glide)}
              scope={kit.scope}
              clock={kit.clock}
            />
            <fieldset className='rp-spot-layer' aria-label={t(strings.spotChoices)}>
              {predict.spots.map((spot, index) => {
                const leftPct = ((spot.x + stageSize.margin) / vbWidth) * 100;
                const topPct = ((spot.y + stageSize.margin) / vbHeight) * 100;
                const isAnswer = puzzle !== null && samePoint(spot, puzzle.finish);
                const speech = [strings.spotChoice, numberHandle(index + 1)];
                return (
                  <button
                    key={`${String(spot.x)}-${String(spot.y)}`}
                    type='button'
                    className='rp-spot-btn'
                    data-predict-spot={index}
                    data-predict-correct={isAnswer}
                    data-reveal={revealPredict && isAnswer ? 'true' : undefined}
                    aria-pressed={selectedSpot === index}
                    aria-label={speech.map((handle) => t(handle)).join(' ')}
                    disabled={solved || running}
                    style={{ left: `${String(leftPct)}%`, top: `${String(topPct)}%` }}
                    onPointerEnter={() => void kit.speakLabel(speech)}
                    onFocus={() => void kit.speakLabel(speech)}
                    onClick={() => {
                      kit.play('tap');
                      setSelectedSpot(index);
                      void kit.speakSequence(speech);
                    }}
                  >
                    <span aria-hidden='true'>{index + 1}</span>
                  </button>
                );
              })}
            </fieldset>
          </div>
        ) : (
          <RobotStage
            canvas={world.canvas}
            robot={stageRobot}
            drawing={stageDrawing}
            target={isPredict ? null : (puzzle?.target ?? null)}
            finish={
              !isPredict && puzzle !== null && (puzzle.goal.kind === 'reach' || puzzle.goal.end !== null)
                ? puzzle.finish
                : null
            }
            hints={visualHints}
            bump={stageBump}
            tweenMs={kit.reducedMotion ? 0 : Math.round(runner.glide)}
            scope={kit.scope}
            clock={kit.clock}
          />
        )}
        {drawingOptions !== null && !solved && (
          <fieldset className='rp-predict-drawings' aria-label={t(strings.predictChoices)}>
            {drawingOptions.map((option, index) => (
              <button
                key={option.kind}
                type='button'
                className='wk-button rp-predict-card'
                data-predict-choice={index}
                data-predict-correct={option.kind === 'correct'}
                data-reveal={revealPredict && option.kind === 'correct' ? 'true' : undefined}
                aria-pressed={selectedDrawing === option.kind}
                aria-label={t(option.label)}
                disabled={running}
                onPointerEnter={() => void kit.speakLabel([option.label])}
                onFocus={() => void kit.speakLabel([option.label])}
                onClick={() => {
                  kit.play('tap');
                  setSelectedDrawing(option.kind);
                  void kit.speakLabel([option.label]);
                }}
              >
                <DrawingPreview
                  canvas={world.canvas}
                  segments={option.segments}
                  start={world.start}
                  className='rp-predict-thumb'
                />
                <span className='wk-reading-text rp-predict-label' aria-hidden='true'>
                  {t(option.label)}
                </span>
              </button>
            ))}
          </fieldset>
        )}
        {toolbox.some(
          (item) => item.kind === 'forward-size' || item.kind === 'set-size' || item.kind === 'change-size',
        ) && (
          <div className='rp-size-badge' data-size={stageRobot.size ?? 1}>
            <span>{t(strings.sizeLabel)}</span>
            <strong>{stageRobot.size ?? 1}</strong>
          </div>
        )}
        {solved && (
          <div className='rp-choices' ref={choices} tabIndex={-1} data-choices=''>
            <ControlButton
              kit={kit}
              speech={[
                isLastPuzzle
                  ? freeDrawVisible
                    ? freeDrawStrings.title
                    : strings.robotPainterTitle
                  : strings.nextPicture,
              ]}
              picture={
                <NextPicture
                  puzzle={isLastPuzzle ? (freeDrawVisible ? null : undefined) : nextPuzzle}
                  freeDraw={isLastPuzzle && freeDrawVisible}
                />
              }
              className='rp-choice'
              data-choice='next'
              onClick={() => {
                if (isLastPuzzle) {
                  void navigate({
                    to: freeDrawVisible ? ACTIVITY_PATH('robot-free-draw') : AREA_PATH('robot-painter'),
                  });
                } else kit.roundComplete();
              }}
            />
            <ControlButton
              kit={kit}
              speech={[strings.stayHere]}
              picture={<StayPicture />}
              className='rp-choice'
              data-choice='stay'
              onClick={stay}
            />
          </div>
        )}
      </figure>

      {layout === 'editor' && (
        <ProgramEditor
          kit={kit}
          editor={editor}
          toolbox={toolbox}
          limit={limit}
          locked={running || solved}
          orderOnly={isOrder}
          readOnly={isPredict}
          allowEvents={allowFreeEvents}
          onFireEvent={allowFreeEvents ? fireFreeEvent : undefined}
          active={runner.view.active}
          flagged={flagged}
          onChange={edit}
          onRefused={refused}
        />
      )}

      {layout === 'plan' &&
        (isOrder ? (
          <OrderPlanStrip
            kit={kit}
            blocks={editor.program.blocks}
            activeId={runner.view.active?.blockId ?? null}
            disabled={running || solved}
            onSwap={swapPlanBlocks}
          />
        ) : (
          <PlanStrip
            kit={kit}
            blocks={editor.program.blocks}
            places={limit}
            activeId={runner.view.active?.blockId ?? null}
            readOnly={isPredict}
            disabled={running || solved}
            onRemove={(id) => edit(commit(editor, removeBlock(editor.program, id)).state)}
          />
        ))}

      <fieldset className='rp-controls' aria-label={t(strings.controls)}>
        {layout === 'editor' ? (
          <>
            {goButton}
            {!isPredict && (
              <ControlButton
                kit={kit}
                speech={[strings.stepOnce]}
                picture={<StepPicture />}
                data-control='step'
                disabled={solved || running}
                onClick={stepOnce}
              />
            )}
            <ControlButton
              kit={kit}
              speech={[strings.robotToStart]}
              picture={<ToStartPicture />}
              data-control='to-start'
              disabled={solved}
              onClick={robotToStart}
            />
            {!isPredict && (
              <>
                <ControlButton
                  kit={kit}
                  speech={[strings.undo]}
                  picture={<UndoPicture />}
                  data-control='undo'
                  disabled={solved || running || editor.past.length === 0}
                  onClick={() => edit(undo(editor))}
                />
                <ControlButton
                  kit={kit}
                  speech={[strings.startOver]}
                  picture={<StartOverPicture />}
                  data-control='start-over'
                  disabled={solved || running}
                  onClick={startOver}
                />
              </>
            )}
            {mode.kind === 'free' && paintStudioVisible && (
              <PaintItButton kit={kit} disabled={running} onClick={paintIt} />
            )}
          </>
        ) : isOrder || isPredict ? (
          <>
            {goButton}
            {isOrder && (
              <ControlButton
                kit={kit}
                speech={[strings.startOver]}
                picture={<StartOverPicture />}
                showLabel={false}
                data-control='start-over'
                disabled={solved || running}
                onClick={startOver}
              />
            )}
          </>
        ) : (
          <>
            <ArrowPad
              kit={kit}
              directions={directions}
              disabled={solved || running}
              onArrow={(direction) => (layout === 'direct' ? press : plan)({ kind: 'move', direction })}
              center={layout === 'plan' ? goButton : undefined}
            />
            {layout === 'direct' && mode.kind === 'puzzle' && (
              <ControlButton
                kit={kit}
                speech={[strings.startOver]}
                picture={<StartOverPicture />}
                showLabel={false}
                data-control='start-over'
                disabled={solved}
                onClick={startOver}
              />
            )}
            {mode.kind === 'free' && (
              <>
                <ColorChoices
                  kit={kit}
                  colors={penColors}
                  current={stageRobot.color}
                  onColor={(color) => press({ kind: 'color', color })}
                />
                <div className='rp-free-actions'>
                  <ControlButton
                    kit={kit}
                    speech={[strings.startOver]}
                    picture={<StartOverPicture />}
                    showLabel={false}
                    data-control='start-over'
                    onClick={startOver}
                  />
                  {paintStudioVisible && <PaintItButton kit={kit} onClick={paintIt} showLabel={false} />}
                </div>
              </>
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}

function PaintItButton({
  kit,
  onClick,
  disabled = false,
  showLabel = true,
}: {
  kit: Pick<ActivityKit<unknown>, 'speakLabel'>;
  onClick: () => void;
  disabled?: boolean;
  showLabel?: boolean;
}) {
  return (
    <ControlButton
      kit={kit}
      speech={[strings.paintIt]}
      picture={<Emoji id='paintbrush' decorative className='rp-picture' />}
      showLabel={showLabel}
      data-control='paint-it'
      disabled={disabled}
      onClick={onClick}
    />
  );
}
