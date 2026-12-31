import type { Program } from '../engine/program.ts';
import { EMPTY_PROGRAM, listBlocks, MAIN, type EditRefusal, type EditResult, type ListKey } from './programEdit.ts';

/**
 * The child's program with its undo history and the list a toolbox click adds to. Pure, so
 * the screen's reducer is a thin wrapper and the rules are tested without React.
 */
export interface EditorState {
  readonly program: Program;
  /** Earlier programs, oldest first. Undo takes the last one. */
  readonly past: readonly Program[];
  /** The list a click on a toolbox block adds to, at its end. */
  readonly target: ListKey;
}

/** How many changes undo can take back. Plenty for a child, and the programs are small. */
export const UNDO_STEPS = 50;

/** New blocks go into an empty definition first when one exists, so a child fills it right away. */
function initialTarget(program: Program): ListKey {
  const empty = program.definitions.find((definition) => definition.body.length === 0);
  return empty?.id ?? MAIN;
}

export function startEditor(program: Program): EditorState {
  return { program, past: [], target: initialTarget(program) };
}

/** Keeps the target on a list that still exists, or falls back to the main list. */
function withTarget(program: Program, past: readonly Program[], target: ListKey): EditorState {
  return { program, past, target: listBlocks(program, target) === undefined ? MAIN : target };
}

/**
 * Applies an edit's result. A refused edit leaves the state as it was and says why. A change
 * that leaves the program the same adds no undo step. `target` moves the add point, such as
 * into a repeat the child just added.
 */
export function commit(
  state: EditorState,
  result: EditResult,
  target: ListKey = state.target,
): { readonly state: EditorState; readonly refusal: EditRefusal | null } {
  if (!result.ok) return { state, refusal: result.reason };
  if (result.program === state.program) return { state: withTarget(state.program, state.past, target), refusal: null };
  const past = [...state.past, state.program].slice(-UNDO_STEPS);
  return { state: withTarget(result.program, past, target), refusal: null };
}

/** Takes back the last change. With nothing to take back, nothing happens. */
export function undo(state: EditorState): EditorState {
  const previous = state.past.at(-1);
  if (previous === undefined) return state;
  return withTarget(previous, state.past.slice(0, -1), state.target);
}

/** Resets the program to `resetTo` (empty by default), definitions too. Undo brings it all back. */
export function clearProgram(state: EditorState, resetTo: Program = EMPTY_PROGRAM): EditorState {
  if (state.program === resetTo) return state;
  if (
    state.program.blocks.length === 0 &&
    state.program.definitions.length === 0 &&
    state.program.onEvent === undefined &&
    resetTo.blocks.length === 0 &&
    resetTo.definitions.length === 0 &&
    resetTo.onEvent === undefined
  ) {
    return state;
  }
  return commit(state, { ok: true, program: resetTo }, initialTarget(resetTo)).state;
}

/** Makes a list the place toolbox clicks add to. An unknown list leaves the target as it was. */
export function chooseTarget(state: EditorState, target: ListKey): EditorState {
  return listBlocks(state.program, target) === undefined ? state : { ...state, target };
}
