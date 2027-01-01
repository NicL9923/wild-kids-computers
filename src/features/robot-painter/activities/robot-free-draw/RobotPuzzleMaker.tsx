import { useEffect, useState, type ReactNode } from 'react';
import { MakeForSomeoneFrame, deeperStrings, useMakeForSomeone } from '../../../../activityShell/deeper/index.ts';
import type { ActivityKit } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import {
  emptySavedRobotPuzzles,
  MAX_ROBOT_PUZZLE_STEPS,
  ROBOT_MAKE_WORLD,
  robotAttemptMatches,
  runRobotSteps,
  validateCustomRobotPuzzle,
  type CustomRobotPuzzle,
  type RobotPuzzleInvalidReason,
} from '../../engine/customRobotPuzzle.ts';
import type { Segment } from '../../engine/geometry.ts';
import { MOVE_DIRECTIONS, type MoveDirection } from '../../engine/program.ts';
import type { RobotWork } from '../../savedWork.ts';
import { strings } from './strings.ts';
import './robotDeeper.css';

const DIR_LABELS: Readonly<Record<MoveDirection, SpokenHandle>> = {
  up: strings.dirUp,
  right: strings.dirRight,
  down: strings.dirDown,
  left: strings.dirLeft,
};

const DIR_ARROWS: Readonly<Record<MoveDirection, string>> = {
  up: '↑',
  right: '→',
  down: '↓',
  left: '←',
};

function formatDirLabel(dir: MoveDirection): string {
  return `${DIR_ARROWS[dir]} ${t(DIR_LABELS[dir])}`;
}

const REASON_MSG: Readonly<Record<RobotPuzzleInvalidReason, SpokenHandle>> = {
  'too-short': strings.tooShort,
  'hits-edge': strings.hitsEdge,
  'needs-lines': strings.needsLines,
};

export function RobotPaperPreview({
  drawn,
  target,
  slipped,
}: {
  readonly drawn?: readonly Segment[] | undefined;
  readonly target?: readonly Segment[] | undefined;
  readonly slipped?: readonly Segment[] | undefined;
}) {
  const { width, height } = ROBOT_MAKE_WORLD.canvas;
  const { start } = ROBOT_MAKE_WORLD;
  return (
    <svg
      className='rpd-canvas'
      viewBox={`-0.5 -0.5 ${String(width + 1)} ${String(height + 1)}`}
      role='img'
      aria-label={t(strings.previewLabel)}
    >
      {Array.from({ length: width + 1 }, (_, x) => (
        <line key={`v-${String(x)}`} className='rpd-grid-line' x1={x} y1={0} x2={x} y2={height} />
      ))}
      {Array.from({ length: height + 1 }, (_, y) => (
        <line key={`h-${String(y)}`} className='rpd-grid-line' x1={0} y1={y} x2={width} y2={y} />
      ))}
      {target?.map((seg, i) => (
        <line
          key={`t-${String(i)}`}
          className='rpd-target-line'
          x1={seg.from.x}
          y1={seg.from.y}
          x2={seg.to.x}
          y2={seg.to.y}
        />
      ))}
      {slipped?.map((seg, i) => (
        <line
          key={`s-${String(i)}`}
          className='rpd-slipped-line'
          x1={seg.from.x}
          y1={seg.from.y}
          x2={seg.to.x}
          y2={seg.to.y}
        />
      ))}
      {drawn?.map((seg, i) => (
        <line
          key={`d-${String(i)}`}
          className='rpd-drawn-line'
          x1={seg.from.x}
          y1={seg.from.y}
          x2={seg.to.x}
          y2={seg.to.y}
        />
      ))}
      <circle className='rpd-start-dot' cx={start.x} cy={start.y} r={0.18} />
    </svg>
  );
}

/** Make-one-for-someone mode inside Robot drawing: build a picture, verify, save on device, play. */
export function RobotPuzzleMaker({ kit, header }: { kit: ActivityKit<RobotWork>; header?: ReactNode }) {
  const [steps, setSteps] = useState<MoveDirection[]>([]);

  const ctrl = useMakeForSomeone(kit, {
    bank: kit.state.value.customPuzzles ?? emptySavedRobotPuzzles(),
    onSaveBank: (next) =>
      kit.state.update((current) => ({
        ...current,
        customPuzzles: next,
      })),
    validate: validateCustomRobotPuzzle,
    reasonMessage: (reason) => REASON_MSG[reason],
    idPrefix: 'robot',
  });

  useEffect(() => {
    if (ctrl.phase.kind === 'build') kit.setInstruction(strings.makePrompt);
    else if (ctrl.phase.kind === 'handoff') kit.setInstruction(deeperStrings.readyToShare, { speak: false });
    else if (ctrl.phase.kind === 'play') kit.setInstruction(strings.playPrompt);
  }, [ctrl.phase.kind, kit]);

  const preview = runRobotSteps(steps);

  return (
    <MakeForSomeoneFrame
      controller={ctrl}
      header={header}
      renderBuilder={(errorLine) => (
        <div className='rpd-maker'>
          <RobotPaperPreview drawn={preview.segments} />
          <div className='rpd-controls'>
            <section className='rpd-arrows' aria-label={t(strings.arrowsLabel)}>
              {MOVE_DIRECTIONS.map((dir) => (
                <button
                  key={dir}
                  type='button'
                  className='dp-btn dp-btn-secondary dp-btn-compact'
                  data-maker-dir={dir}
                  disabled={steps.length >= MAX_ROBOT_PUZZLE_STEPS}
                  aria-label={t(DIR_LABELS[dir])}
                  onClick={() => {
                    kit.play('tap');
                    setSteps((current) => [...current, dir]);
                  }}
                >
                  {formatDirLabel(dir)}
                </button>
              ))}
            </section>
            {steps.length > 0 && (
              <ul className='rpd-steps-strip' aria-label={t(strings.arrowsLabel)}>
                {steps.map((dir, index) => (
                  <li key={`${dir}-${String(index)}`} className='rpd-step-pill'>
                    {formatDirLabel(dir)}
                  </li>
                ))}
              </ul>
            )}
            {errorLine}
            <div className='dp-make-actions'>
              <button
                type='button'
                className='dp-btn dp-btn-secondary dp-btn-compact'
                data-maker-undo='true'
                disabled={steps.length === 0}
                onClick={() => setSteps((current) => current.slice(0, -1))}
              >
                {t(strings.undoStep)}
              </button>
              <button
                type='button'
                className='dp-btn dp-btn-secondary dp-btn-compact'
                data-maker-clear='true'
                disabled={steps.length === 0}
                onClick={() => setSteps([])}
              >
                {t(strings.clearSteps)}
              </button>
              <button
                type='button'
                className='dp-btn'
                data-make-check='true'
                onClick={(event) => ctrl.checkAndSave({ steps }, event.currentTarget)}
              >
                {t(deeperStrings.checkMyPuzzle)}
              </button>
            </div>
          </div>
        </div>
      )}
      renderPlayer={(entry, onSolved) => (
        <RobotPuzzlePlayer key={entry.id} puzzle={entry.puzzle} kit={kit} onSolved={onSolved} />
      )}
    />
  );
}

function RobotPuzzlePlayer({
  puzzle,
  kit,
  onSolved,
}: {
  puzzle: CustomRobotPuzzle;
  kit: ActivityKit<RobotWork>;
  onSolved: () => void;
}) {
  const [attempt, setAttempt] = useState<MoveDirection[]>([]);
  const target = runRobotSteps(puzzle.steps);
  const current = runRobotSteps(attempt);

  function check(): void {
    if (robotAttemptMatches(puzzle, attempt)) {
      onSolved();
      return;
    }
    // Never call kit.feedback.wrong in make mode so custom-puzzle tries stay outside activity tallies.
    kit.play('nudge');
    void kit.speak(strings.notMatchYet);
  }

  return (
    <div className='rpd-maker' data-robot-play='true'>
      <RobotPaperPreview target={target.segments} drawn={current.segments} />
      <div className='rpd-controls'>
        <section className='rpd-arrows' aria-label={t(strings.arrowsLabel)}>
          {MOVE_DIRECTIONS.map((dir) => (
            <button
              key={dir}
              type='button'
              className='dp-btn dp-btn-secondary dp-btn-compact'
              data-play-dir={dir}
              disabled={attempt.length >= MAX_ROBOT_PUZZLE_STEPS}
              aria-label={t(DIR_LABELS[dir])}
              onClick={() => {
                kit.play('tap');
                setAttempt((list) => [...list, dir]);
              }}
            >
              {formatDirLabel(dir)}
            </button>
          ))}
        </section>
        {attempt.length > 0 && (
          <ul className='rpd-steps-strip' aria-label={t(strings.arrowsLabel)}>
            {attempt.map((dir, index) => (
              <li key={`${dir}-${String(index)}`} className='rpd-step-pill'>
                {formatDirLabel(dir)}
              </li>
            ))}
          </ul>
        )}
        <div className='dp-make-actions'>
          <button
            type='button'
            className='dp-btn dp-btn-secondary dp-btn-compact'
            disabled={attempt.length === 0}
            onClick={() => setAttempt((list) => list.slice(0, -1))}
          >
            {t(strings.undoStep)}
          </button>
          <button type='button' className='dp-btn' data-play-check='true' onClick={check}>
            {t(strings.checkAttempt)}
          </button>
        </div>
      </div>
    </div>
  );
}
