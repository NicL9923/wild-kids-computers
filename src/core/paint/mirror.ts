import { unionRect } from './rect.ts';
import type { StrokePainter } from './session.ts';
import type { ToolPoint } from './types.ts';

/**
 * Mirror drawing: everything painted on one half appears on the other, as it is painted. It runs
 * the painter twice on the same stroke, once on the points as they are and once flipped left to
 * right, so both halves are one undo step.
 */
export function mirrored(painter: StrokePainter): StrokePainter {
  return {
    stroke(ctx) {
      const here = painter.stroke(ctx);
      const there = painter.stroke({ ...ctx, settings: { ...ctx.settings, mirrored: true } });
      const flip = (point: ToolPoint): ToolPoint => ({ ...point, x: ctx.doc.width - point.x });
      return {
        begin: (at) => unionRect(here.begin(at), there.begin(flip(at))),
        move: (to) => unionRect(here.move(to), there.move(flip(to))),
        end: () => unionRect(here.end(), there.end()),
        cancel: () => unionRect(here.cancel(), there.cancel()),
      };
    },
  };
}
