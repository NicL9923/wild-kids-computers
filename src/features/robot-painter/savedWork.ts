import { z } from 'zod';
import type { Band } from '../../core/bands.ts';
import type { EventProgramDraft, EventPuzzle } from './engine/events.ts';
import type { Segment } from './engine/geometry.ts';
import { canonicalDrawing } from './engine/drawing.ts';
import type { RobotState } from './engine/interpreter.ts';
import { PEN_COLORS, toDraft, type BlockDraft, type PenColor, type Program } from './engine/program.ts';
import { arrows, checkFit, colors, type ToolboxItem } from './engine/toolbox.ts';
import { savedRobotPuzzlesSchema } from './engine/customRobotPuzzle.ts';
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

export const robotWorkSchema = z.object({
  programs: keepGood(program),
  walks: keepGood(walk),
  customPuzzles: savedRobotPuzzlesSchema.optional(),
});

export type RobotWork = z.output<typeof robotWorkSchema>;

export const emptyRobotWork = (): RobotWork => ({
  programs: {},
  walks: {},
});

/** Free play keeps a program for each band, since each band has its own blocks and paper. */
export const freeKey = (band: Band): string => `free:${band}`;

/** Prefix used for saved generated-round programs. Only the active round is kept. */
export const ROUND_KEY_PREFIX = 'round:';

/** Keys storing the two event trigger lists for one event puzzle. */
export const eventKeys = (puzzleId: string): { readonly robot: string; readonly second: string } => ({
  robot: `event:${puzzleId}:robot`,
  second: `event:${puzzleId}:second`,
});

const EVENT_COLORS: readonly PenColor[] = ['red', 'blue', 'green', 'orange'];

function eventToolbox(puzzle: EventPuzzle): ToolboxItem[] {
  return puzzle.allowColor === true ? [...arrows(), ...colors(...EVENT_COLORS)] : arrows();
}

/**
 * The saved program of `key` when every block is still on offer, or null. By default a program
 * that is over a lowered block limit is kept so the child can still load, run, edit, or shorten
 * it; pass `enforceLimit: true` for generated rounds so an unrelated oversized save is dropped.
 */
export function savedProgram(
  work: RobotWork,
  key: string,
  toolbox: readonly ToolboxItem[],
  blockLimit: number,
  enforceLimit = false,
): Program | null {
  const saved = work.programs[key];
  if (saved === undefined) return null;
  const max = enforceLimit ? blockLimit : Number.POSITIVE_INFINITY;
  return checkFit(saved, toolbox, max).length === 0 ? saved : null;
}

/** Stores `entry` under `key`, dropping any other generated-round keys so only the active round remains. */
export function withOnlyRoundProgram(work: RobotWork, key: string, entry: Program): RobotWork {
  const nextPrograms: Record<string, Program> = {};
  for (const [entryKey, entryValue] of Object.entries(work.programs)) {
    if (entryKey.startsWith(ROUND_KEY_PREFIX) && entryKey !== key) continue;
    nextPrograms[entryKey] = entryValue;
  }
  nextPrograms[key] = entry;
  return { ...work, programs: nextPrograms };
}

/** Packs one event trigger's block list into a validated `Program` for storage in `RobotWork`. */
export function packEventTrigger(blocks: readonly BlockDraft[]): Program {
  const checked = validateProgram({
    blocks: blocks.map((block, index) => ({ ...block, id: `e${String(index)}` })),
    definitions: [],
  });
  return checked.ok ? checked.program : { blocks: [], definitions: [] };
}

/** Loads and validates both trigger lists of an event puzzle, falling back to `puzzle.starting` per trigger. */
export function savedEventProgram(work: RobotWork, puzzle: EventPuzzle): EventProgramDraft {
  const keys = eventKeys(puzzle.id);
  const toolbox = eventToolbox(puzzle);
  const loadTrigger = (trigger: 'robot' | 'second'): readonly BlockDraft[] => {
    const saved = savedProgram(work, keys[trigger], toolbox, puzzle.slotLimit, true);
    if (saved === null || saved.definitions.length > 0) return [...puzzle.starting[trigger]];
    return toDraft(saved).blocks;
  };
  return { robot: loadTrigger('robot'), second: loadTrigger('second') };
}

export interface Walk {
  readonly robot: RobotState;
  readonly drawing: readonly Segment[];
}

/** The walk as it is stored: the picture in its smallest form, so it never grows without end. */
export function packWalk({ robot, drawing }: Walk): z.output<typeof walk> {
  return { robot, drawing: canonicalDrawing(drawing).slice(-MAX_WALK_LINES) };
}
