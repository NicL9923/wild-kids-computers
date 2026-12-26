import { z } from 'zod';
import type { Band } from '../../core/bands.ts';
import type { Segment } from './engine/geometry.ts';
import { canonicalDrawing } from './engine/drawing.ts';
import type { RobotState } from './engine/interpreter.ts';
import { PEN_COLORS, type Program } from './engine/program.ts';
import { checkFit, type ToolboxItem } from './engine/toolbox.ts';
import { validateProgram } from './engine/validate.ts';

/**
 * What a child made with the robot, kept per child through the activity's saved state: the last
 * program of each puzzle and of free play, and the youngest band's arrow-by-arrow drawing. An
 * entry that can no longer run is dropped on its own, so one bad entry never loses the rest.
 */

/** The most lines a saved walk may hold. A drawing on the small paper has far fewer. */
const MAX_WALK_LINES = 500;

const point = z.object({ x: z.number(), y: z.number() });
const color = z.enum(PEN_COLORS);

const program = z.unknown().transform((input, context): Program => {
  const result = validateProgram(input);
  if (result.ok) return result.program;
  context.addIssue({ code: 'custom', message: 'The program cannot run.' });
  return z.NEVER;
});

const walk = z.object({
  robot: z.object({
    x: z.number(),
    y: z.number(),
    heading: z.int().min(0).max(359),
    penDown: z.boolean(),
    color,
  }),
  drawing: z.array(z.object({ from: point, to: point, color })).max(MAX_WALK_LINES),
});

/** A record that keeps the entries the schema accepts. */
function keepGood<T>(entry: z.ZodType<T>) {
  return z.record(z.string(), z.unknown()).transform((entries): Record<string, T> =>
    Object.fromEntries(
      Object.entries(entries).flatMap(([key, value]) => {
        const read = entry.safeParse(value);
        return read.success ? [[key, read.data] as const] : [];
      }),
    ),
  );
}

export const robotWorkSchema = z.object({ programs: keepGood(program), walks: keepGood(walk) });

export type RobotWork = z.output<typeof robotWorkSchema>;

export const emptyRobotWork = (): RobotWork => ({ programs: {}, walks: {} });

/** Free play keeps a program for each band, since each band has its own blocks and paper. */
export const freeKey = (band: Band): string => `free:${band}`;

/**
 * The saved program of `key` when every block is still on offer, or null. A program that is over
 * a lowered block limit is kept so the child can still load, run, edit, or shorten it; the editor
 * refuses only adding more blocks.
 */
export function savedProgram(
  work: RobotWork,
  key: string,
  toolbox: readonly ToolboxItem[],
  _blockLimit: number,
): Program | null {
  const saved = work.programs[key];
  return saved !== undefined && checkFit(saved, toolbox, Number.POSITIVE_INFINITY).length === 0 ? saved : null;
}

export interface Walk {
  readonly robot: RobotState;
  readonly drawing: readonly Segment[];
}

/** The walk as it is stored: the picture in its smallest form, so it never grows without end. */
export function packWalk({ robot, drawing }: Walk): z.output<typeof walk> {
  return { robot, drawing: canonicalDrawing(drawing).slice(-MAX_WALK_LINES) };
}
