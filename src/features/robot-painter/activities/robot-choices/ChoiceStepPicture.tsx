import type { Band } from '../../../../core/bands.ts';
import { emojiUrl } from '../../../../registry/emoji.ts';
import type { ChoicePuzzle } from '../../engine/choices.ts';

/** Miniature preview of a choice puzzle's first board for the step picker. */
export default function ChoiceStepPicture({
  step,
}: {
  readonly step: ChoicePuzzle;
  readonly index: number;
  readonly band: Band;
}) {
  const board = step.boards.at(-1) ?? step.boards[0];
  if (board === undefined) return null;
  const pad = 0.7;
  const viewBox = `${String(-pad)} ${String(-pad)} ${String(board.canvas.width + pad * 2)} ${String(board.canvas.height + pad * 2)}`;
  return (
    <svg className='rp-step-thumb' viewBox={viewBox} preserveAspectRatio='xMidYMid meet' focusable='false'>
      <rect
        className='rp-next-thumb-sheet'
        x={0}
        y={0}
        width={board.canvas.width}
        height={board.canvas.height}
        rx={0.25}
      />
      {board.redTiles.map((tile) => (
        <rect
          key={`t-${String(tile.x)}-${String(tile.y)}`}
          className='rp-red-tile'
          x={tile.x - 0.4}
          y={tile.y - 0.4}
          width={0.8}
          height={0.8}
          rx={0.1}
        />
      ))}
      {board.rocks.map((rock) => (
        <image
          key={`r-${String(rock.x)}-${String(rock.y)}`}
          href={emojiUrl('rock')}
          x={rock.x - 0.45}
          y={rock.y - 0.45}
          width={0.9}
          height={0.9}
        />
      ))}
      <image
        href={emojiUrl('sunflower')}
        x={board.finish.x - 0.45}
        y={board.finish.y - 0.45}
        width={0.9}
        height={0.9}
      />
    </svg>
  );
}
