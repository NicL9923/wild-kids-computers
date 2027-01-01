import { useEffect, useState, type ReactNode, type CSSProperties } from 'react';
import { Emoji } from '../../components/ui/Emoji.tsx';
import {
  goalOfGridMaze,
  gridCellKey,
  isStartOrGoal,
  startOfGridMaze,
  stepGridMaze,
  toggleGridWall,
  validateGridMaze,
  type CustomGridMaze,
  type GridCell,
  type GridDirection,
  type GridMazeInvalidReason,
  type SavedGridMazesState,
} from '../../core/activityKit/deeper/gridMaze.ts';
import type { EmojiId } from '../../core/strings/shared/emoji.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { useActivityKeys } from '../activityKeys.ts';
import type { ActivityKit } from '../kit.ts';
import { MakeForSomeoneFrame } from './MakeForSomeoneFrame.tsx';
import { strings } from './strings.ts';
import { useMakeForSomeone } from './useMakeForSomeone.ts';
import './deeper.css';

const KEY_TO_DIR: Readonly<Record<string, GridDirection>> = {
  ArrowUp: 'up',
  ArrowRight: 'right',
  ArrowDown: 'down',
  ArrowLeft: 'left',
};

const REASON_STRINGS: Readonly<Record<GridMazeInvalidReason, typeof strings.mazeNeedsWalls>> = {
  'needs-walls': strings.mazeNeedsWalls,
  'no-path': strings.mazeNoPath,
};

export interface CustomMazeMakerProps {
  readonly columns: number;
  readonly rows: number;
  readonly critter: EmojiId;
  readonly snack: EmojiId;
  readonly kit: ActivityKit<SavedGridMazesState>;
  readonly header?: ReactNode;
}

/**
 * Shared "Make one for someone" builder and player for grid mazes (used by Mazes and Arrow key
 * maze). The child toggles hedge walls, the app checks solvability via BFS and saves to this
 * child's device storage, and someone in the room plays it by arrow keys or clicks.
 */
export function CustomMazeMaker({ columns, rows, critter, snack, kit, header }: CustomMazeMakerProps) {
  const [draft, setDraft] = useState<CustomGridMaze>(() => ({
    columns,
    rows,
    walls: [],
    critter,
    snack,
  }));

  const ctrl = useMakeForSomeone(kit, {
    bank: kit.state.value,
    onSaveBank: (next) => kit.state.update(() => next),
    validate: validateGridMaze,
    reasonMessage: (reason) => REASON_STRINGS[reason],
    idPrefix: 'maze',
  });

  useEffect(() => {
    if (ctrl.phase.kind === 'build') kit.setInstruction(strings.mazeBuildPrompt);
    else if (ctrl.phase.kind === 'handoff') kit.setInstruction(strings.readyToShare, { speak: false });
    else if (ctrl.phase.kind === 'play') kit.setInstruction(strings.mazePlayPrompt);
  }, [ctrl.phase.kind, kit]);

  return (
    <MakeForSomeoneFrame
      controller={ctrl}
      header={header}
      renderBuilder={(errorLine) => (
        <div className='dp-maze-builder' style={gridSize(draft)}>
          <div className='dp-maze-area'>
            <section className='dp-maze-grid' aria-label={t(strings.mazeGridLabel)}>
              {Array.from({ length: draft.rows * draft.columns }, (_, index) => {
                const x = index % draft.columns;
                const y = Math.floor(index / draft.columns);
                const key = gridCellKey(x, y);
                const isStart = x === 0 && y === 0;
                const isGoal = x === draft.columns - 1 && y === draft.rows - 1;
                const walled = draft.walls.includes(key);
                const locked = isStartOrGoal(draft, x, y);
                const tileLabel = isStart
                  ? strings.mazeStartTile
                  : isGoal
                    ? strings.mazeGoalTile
                    : walled
                      ? strings.mazeWallTile
                      : strings.mazeOpenTile;
                return (
                  <button
                    key={key}
                    type='button'
                    className='dp-maze-cell'
                    data-maze-cell={key}
                    data-wall={walled}
                    aria-pressed={walled}
                    disabled={locked}
                    aria-label={t(tileLabel)}
                    onClick={() => {
                      kit.play('tap');
                      setDraft((current) => toggleGridWall(current, x, y));
                    }}
                  >
                    {isStart && <Emoji id={draft.critter} className='dp-maze-emoji' decorative />}
                    {isGoal && <Emoji id={draft.snack} className='dp-maze-emoji' decorative />}
                    {walled && <span className='dp-maze-hedge' aria-hidden='true' />}
                  </button>
                );
              })}
            </section>
          </div>
          <div className='dp-maze-side'>
            {errorLine}
            <div className='dp-make-actions'>
              <button
                type='button'
                className='dp-btn'
                data-make-check='true'
                onClick={(event) => ctrl.checkAndSave(draft, event.currentTarget)}
              >
                {t(strings.checkMyPuzzle)}
              </button>
            </div>
          </div>
        </div>
      )}
      renderPlayer={(entry, onSolved) => (
        <CustomMazePlayer key={entry.id} maze={entry.puzzle} kit={kit} onSolved={onSolved} />
      )}
    />
  );
}

/** The grid's shape, which the stylesheet sizes the squares from. */
function gridSize({
  columns,
  rows,
}: {
  readonly columns: number;
  readonly rows: number;
}): CSSProperties & Record<string, number> {
  return { '--dp-maze-columns': columns, '--dp-maze-rows': rows };
}

function CustomMazePlayer({
  maze,
  kit,
  onSolved,
}: {
  maze: CustomGridMaze;
  kit: ActivityKit<SavedGridMazesState>;
  onSolved: () => void;
}) {
  const [at, setAt] = useState<GridCell>(startOfGridMaze);
  const [done, setDone] = useState(false);
  const goal = goalOfGridMaze(maze);

  function move(direction: GridDirection): void {
    if (done) return;
    const next = stepGridMaze(maze, at, direction);
    if (next === null) {
      // Never call kit.feedback.wrong in make mode so bumps in a custom maze do not lower levels.
      kit.play('nudge');
      return;
    }
    setAt(next);
    kit.play('tap');
    if (next.x === goal.x && next.y === goal.y) {
      setDone(true);
      onSolved();
    }
  }

  useActivityKeys(kit, (event) => {
    const dir = KEY_TO_DIR[event.key];
    if (dir === undefined || event.repeat) return;
    event.preventDefault();
    move(dir);
  });

  function clickCell(x: number, y: number): void {
    if (done) return;
    const dx = x - at.x;
    const dy = y - at.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    const dir: GridDirection = dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up';
    move(dir);
  }

  return (
    <div className='dp-maze-area' style={gridSize(maze)}>
      <section className='dp-maze-grid' aria-label={t(strings.mazeGridLabel)} data-player-at={gridCellKey(at.x, at.y)}>
        {Array.from({ length: maze.rows * maze.columns }, (_, index) => {
          const x = index % maze.columns;
          const y = Math.floor(index / maze.columns);
          const key = gridCellKey(x, y);
          const walled = maze.walls.includes(key);
          const here = at.x === x && at.y === y;
          const isGoal = x === goal.x && y === goal.y;
          const tileLabel = here
            ? strings.mazeStartTile
            : isGoal
              ? strings.mazeGoalTile
              : walled
                ? strings.mazeWallTile
                : strings.mazeOpenTile;
          return (
            <button
              key={key}
              type='button'
              className='dp-maze-cell'
              data-play-cell={key}
              data-wall={walled}
              disabled={walled}
              aria-label={t(tileLabel)}
              onClick={() => clickCell(x, y)}
            >
              {here && <Emoji id={maze.critter} className='dp-maze-emoji' decorative />}
              {!here && isGoal && <Emoji id={maze.snack} className='dp-maze-emoji' decorative />}
              {walled && <span className='dp-maze-hedge' aria-hidden='true' />}
            </button>
          );
        })}
      </section>
    </div>
  );
}
