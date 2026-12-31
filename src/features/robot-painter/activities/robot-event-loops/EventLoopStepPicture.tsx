import type { Band } from '../../../../core/bands.ts';
import { penColorCss } from '../../blocks/BlockPicture.tsx';
import type { EventLoopPuzzle } from '../../engine/events.ts';

/** Preview of an event-loop puzzle's target drawing for the step picker. */
export default function EventLoopStepPicture({
  step,
}: {
  readonly step: EventLoopPuzzle;
  readonly index: number;
  readonly band: Band;
}) {
  const { canvas, target } = step;
  const pad = Math.max(0.6, canvas.width / 8);
  const stroke = Math.max(0.24, canvas.width / 20);
  const viewBox = `${String(-pad)} ${String(-pad)} ${String(canvas.width + pad * 2)} ${String(canvas.height + pad * 2)}`;
  return (
    <svg className='rp-step-thumb' viewBox={viewBox} preserveAspectRatio='xMidYMid meet' focusable='false'>
      <rect className='rp-next-thumb-sheet' x={0} y={0} width={canvas.width} height={canvas.height} rx={pad * 0.4} />
      {target.map((segment, index) => (
        <line
          key={index}
          x1={segment.from.x}
          y1={segment.from.y}
          x2={segment.to.x}
          y2={segment.to.y}
          stroke={penColorCss(segment.color)}
          strokeWidth={stroke}
          strokeLinecap='round'
        />
      ))}
    </svg>
  );
}
