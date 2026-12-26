import type { Band } from '../../../core/bands.ts';
import type { Puzzle } from '../engine/puzzle.ts';
import { PuzzleThumb } from './parts.tsx';

/**
 * Step picker preview for a robot painter puzzle: shows the target drawing (and finish flower
 * when the goal includes reaching a spot) so young children can recognize each puzzle by sight.
 */
export default function PuzzleStepPicture({
  step,
}: {
  readonly step: Puzzle;
  readonly index: number;
  readonly band: Band;
}) {
  return <PuzzleThumb puzzle={step} className='rp-step-thumb' />;
}
