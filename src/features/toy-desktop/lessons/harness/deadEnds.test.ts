/**
 * No toy desktop lesson can get stuck. A curious child clicks, types, closes, deletes, and
 * presses keys at random on each lesson's starting desktop. After every few actions a search over
 * what the child could do next, using only what is on screen and what the instruction said, must
 * still find a way to finish the round, or the lesson must have put back what the step needs.
 */
import { asLookBand } from '../../../../core/bands.ts';
import { describe, expect, it } from 'vitest';
import { createToyClipboard } from '../../../../app/inputGuards.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { withDefaults } from '../../desktop/parts.ts';
import { desktopEnv } from '../../desktop/useDesktop.ts';
import { reduce, type DesktopAction, type DesktopEnv } from '../../model/desktop.ts';
import type { Rect } from '../../model/geometry.ts';
import { topVisibleWindow, type DesktopState } from '../../model/state.ts';
import { childActions, type Screen } from './childActions.ts';
import type { LessonLevel, LessonStep } from './lesson.ts';
import { LESSONS, NOT_A_DESKTOP, rounds } from './lessonCases.ts';
import { putsBack, startSteps, stepAfter, type StepProgress } from './stepWalk.ts';

const SEEDS = [1, 2, 3, 4];
/** Actions a child takes in one round before the test stops watching. */
const WALK = 36;
/** How often the test searches for a way to finish. */
const CHECK_EVERY = 4;
/**
 * The search looks this many actions ahead for each next step, with a cap on the desktops it
 * visits. Putting back a folder the child deleted, then finding and opening a file in it, is the
 * longest way to finish anything here, at seven actions.
 */
const SEARCH_DEPTH = 8;
const SEARCH_LIMIT = 400_000;

function isRect(value: unknown): value is Rect {
  if (typeof value !== 'object' || value === null) return false;
  return ['x', 'y', 'width', 'height'].every((field) => typeof Reflect.get(value, field) === 'number');
}

/** Every box a lesson draws for the child to move or size a window into. */
function marksOf(level: LessonLevel): Rect[] {
  return Object.entries(level).flatMap(([key, value]) =>
    key !== 'desktop' && key !== 'parts' && isRect(value) ? [value] : [],
  );
}

/** The files and folders a level names by id, such as the file to move and its folder. */
function namedNodes(level: LessonLevel): Set<string> {
  const named = new Set<string>();
  const visit = (value: unknown): void => {
    if (typeof value === 'string' && value in level.desktop.fs.nodes) named.add(value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (typeof value === 'object' && value !== null) Object.values(value).forEach(visit);
  };
  for (const [key, value] of Object.entries(level)) if (key !== 'desktop' && key !== 'parts') visit(value);
  return named;
}

interface Node {
  readonly state: DesktopState;
  readonly progress: StepProgress;
  /** What the toy clipboard holds, which copy and paste read and write as part of the world. */
  readonly clip: string | null;
  /** What closing an unsaved note does for this round's band. */
  readonly unsavedNotes: DesktopEnv['unsavedNotes'];
}

function clipboardWith(clip: string | null) {
  const clipboard = createToyClipboard();
  if (clip !== null) clipboard.write({ kind: 'text', text: clip });
  return clipboard;
}

/** One action from a node, walked through the steps as the harness walks them. */
function advance(steps: readonly LessonStep[], node: Node, action: DesktopAction): Node {
  const clipboard = clipboardWith(node.clip);
  const { unsavedNotes } = node;
  const transition = reduce(node.state, action, { clipboard, unsavedNotes });
  const result = stepAfter(steps, node.progress, transition, action, clipboard);
  const state = putsBack(result) ? result.progress.start : transition.state;
  return { state, progress: result.progress, clip: clipboard.read()?.text ?? null, unsavedNotes };
}

/**
 * A short key for a part of the desktop. The reducer keeps a part that did not change as the same
 * object, so each object is written out once, and equal parts reached two ways share a key.
 */
const partKeys = new WeakMap<object, string>();
const partIds = new Map<string, string>();
function partKey(part: object): string {
  const known = partKeys.get(part);
  if (known !== undefined) return known;
  const text = JSON.stringify(part);
  const id = partIds.get(text) ?? String(partIds.size);
  partIds.set(text, id);
  partKeys.set(part, id);
  return id;
}

/** A key for a whole search node, built from the keys of its parts. */
function nodeKey(node: Node): string {
  const { fs, windows, settings, ...rest } = node.state;
  return [
    String(node.progress.step),
    node.clip ?? '',
    JSON.stringify(node.progress.memory ?? {}),
    partKey(fs),
    partKey(settings),
    windows.map(partKey).join(','),
    JSON.stringify(rest),
  ].join('|');
}

/** The shortest run of actions that finishes the current step, or null when none is in reach. */
function nextStep(steps: readonly LessonStep[], screen: Screen, from: Node): Node | null {
  const seen = new Set([nodeKey(from)]);
  let frontier = [from];
  for (let depth = 0; depth < SEARCH_DEPTH && frontier.length > 0; depth += 1) {
    const next: Node[] = [];
    for (const node of frontier) {
      for (const action of childActions(node.state, screen, clipboardWith(node.clip))) {
        const after = advance(steps, node, action);
        if (after.progress.step > from.progress.step) return after;
        const id = nodeKey(after);
        if (seen.has(id)) continue;
        seen.add(id);
        next.push(after);
        if (seen.size > SEARCH_LIMIT) return null;
      }
    }
    frontier = next;
  }
  return null;
}

/** True when the child can still finish every step from here. */
function finishable(steps: readonly LessonStep[], screen: Screen, start: Node): boolean {
  let node: Node | null = start;
  while (node !== null && node.progress.step < steps.length) node = nextStep(steps, screen, node);
  return node !== null;
}

describe('toy desktop lessons have no dead ends', () => {
  it('covers every lesson that draws a toy desktop', () => {
    const ids = Object.keys(import.meta.glob('../*/activity.ts')).map((path) => path.split('/')[1]);
    const covered = new Set(LESSONS.map((each) => each.definition.id));
    expect(ids.filter((id) => id !== undefined && !covered.has(id) && !NOT_A_DESKTOP.has(id))).toEqual([]);
  });

  it.each(LESSONS.map((each) => [each.definition.id, each] as const))(
    '%s can always be finished, whatever the child does',
    (_id, lessonCase) => {
      const stuck: string[] = [];
      for (const { band, difficulty, seed } of rounds(lessonCase.definition, SEEDS)) {
        const { level, steps, told } = lessonCase.round(seed, difficulty, band);
        const base = {
          parts: withDefaults(level.parts),
          firstOpened: level.desktop.nextWindowId,
          told,
          marks: marksOf(level),
          named: namedNodes(level),
          startParents: Object.fromEntries(
            Object.values(level.desktop.fs.nodes).map((node) => [node.id, node.parentId]),
          ),
        };
        const play: Screen = { ...base, mode: 'play' };
        const search: Screen = { ...base, mode: 'search' };
        const random = createRandom(seed * 7_919 + difficulty);
        const pick = (low: number, high: number) => random.int(low, high);
        const { unsavedNotes } = desktopEnv(asLookBand(band));
        let node: Node = { state: level.desktop, progress: startSteps(level.desktop), clip: null, unsavedNotes };
        const trail: string[] = [];
        for (let count = 1; count <= WALK && node.progress.step < steps.length; count += 1) {
          const action = random.pick(childActions(node.state, play, clipboardWith(node.clip), pick));
          trail.push(JSON.stringify(action));
          node = advance(steps, node, action);
          // Focus is always on the front window the child can see.
          expect(node.state.focusedWindowId).toBe(topVisibleWindow(node.state)?.id ?? null);
          if (count % CHECK_EVERY !== 0 && count !== WALK) continue;
          if (finishable(steps, search, node)) continue;
          stuck.push(
            `${band} difficulty ${String(difficulty)} seed ${String(seed)}, on step ${String(node.progress.step)} after:\n  ${trail.join('\n  ')}`,
          );
          break;
        }
      }
      expect(stuck).toEqual([]);
    },
    // Searching a full file explorer takes a while, find it most of all.
    120_000,
  );
});
