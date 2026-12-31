import { BANDS, isBand, isBandAtLeast, type Band, type ContentBand, type LookBand } from '../bands.ts';
import { isSafeId } from '../platform/names.ts';
import type { DocumentSpec } from '../storage/document.ts';
import { activityStateDocument, type ActivityStateDocument, type ActivityStateOptions } from '../storage/schemas.ts';
import type { SpokenHandle, StringHandle } from '../strings/defineStrings.ts';
import type { EmojiId } from '../strings/shared/emoji.ts';
import { assertDifficultyRange, type DifficultyRange } from './difficulty.ts';
import { EARLY_LEARNING_GROUPS, type EarlyLearningGroup } from './moduleIds.ts';

export { EARLY_LEARNING_GROUPS, type EarlyLearningGroup };

/**
 * The activity definition. One `activity.ts` per activity default-exports `defineActivity(...)`.
 * The registry finds it by file name, the activity shell runs it, and the registry test checks it.
 * See docs/adding-an-activity.md.
 *
 * `activity.ts` imports no React, no assets, no CSS, and no registry, so Playwright tests can
 * import it and compute a level's answer from its `generateLevel`.
 */

/** @public */
export const AREAS = ['computer-skills', 'toy-desktop', 'early-learning', 'robot-painter', 'life-prep'] as const;
export type AreaId = (typeof AREAS)[number];

/**
 * The youngest age band that may ever see or open each area.
 * @public
 */
export const AREA_MIN_BAND: Readonly<Record<AreaId, Band>> = {
  'computer-skills': 'band-3-5',
  'toy-desktop': 'band-3-5',
  'early-learning': 'band-3-5',
  'robot-painter': 'band-3-5',
  'life-prep': 'band-13-17',
};

/** True when `band` is old enough for `area`. */
export function isAreaForBand(area: AreaId, band: Band): boolean {
  return isBandAtLeast(band, AREA_MIN_BAND[area]);
}

export function isArea(value: unknown): value is AreaId {
  return (AREAS as readonly unknown[]).includes(value);
}

export type ActivityGroup = EarlyLearningGroup;

/** Which areas require a `group`, and the allowed values in tab order. */
export const AREA_GROUPS: Readonly<Partial<Record<AreaId, readonly ActivityGroup[]>>> = {
  'early-learning': EARLY_LEARNING_GROUPS,
};

export function isEarlyLearningGroup(value: unknown): value is EarlyLearningGroup {
  return (EARLY_LEARNING_GROUPS as readonly unknown[]).includes(value);
}

/**
 * Reading demand of an activity. Ages 3 to 5 are never offered `'words'` or `'sentences'` games
 * through "something new" until the reading readiness rule is met. Default is `'none'`.
 * @public
 */
export const ACTIVITY_READINGS = ['none', 'words', 'sentences'] as const;
/** @public */
export type ActivityReading = (typeof ACTIVITY_READINGS)[number];

/** @public */
export const ACTIVITY_INPUTS = [
  'pointer-move',
  'click',
  'drag',
  'double-click',
  'right-click',
  'scroll',
  'zoom',
  'keyboard',
  'text-entry',
] as const;
/** @public */
export type ActivityInput = (typeof ACTIVITY_INPUTS)[number];

/**
 * How a rounds activity scales across the bands it serves. Default is `'continuous'`.
 * @public
 */
export const ACTIVITY_SCALES = ['continuous', 'per-band'] as const;
/** @public */
export type ActivityScale = (typeof ACTIVITY_SCALES)[number];

/** The picture on the activity's tile: a bundled emoji, or original art under assets/art/activities/. */
export type ActivityIcon = { readonly emoji: EmojiId } | { readonly art: string };

/**
 * The component's type as the definition sees it. The real props, with the full kit, are
 * `ActivityProps` in src/activityShell/kit.ts. Only `level` is checked here, so a component for
 * another level type does not compile. (The method form keeps parameters bivariant, so a
 * component that wants the full kit still fits.)
 * @public
 */
export type ActivityComponent<L> = {
  render(props: {
    readonly level: L;
    readonly band: LookBand;
    readonly contentBand?: ContentBand;
    readonly kit: unknown;
  }): unknown;
}['render'];

interface DefinitionBase<L, S> {
  /** Kebab-case, unique, and the same as the activity's directory name. */
  readonly id: string;
  readonly area: AreaId;
  /** Position within the area, smallest first. */
  readonly order: number;
  /** Sub-group within the area, shown as a picture tab. Required for early-learning. */
  readonly group?: ActivityGroup;
  /** The bands it serves, youngest first. */
  readonly bands: readonly Band[];
  /** Optional youngest band that may ever see or open this activity. Every band in `bands` must be at least this band. */
  readonly restrictedTo?: Band;
  /** The one learning goal, in plain words a parent can read. Usually `silent: 'parent'`. */
  readonly goal: StringHandle;
  /** The spoken title on the activity's tile. */
  readonly title: SpokenHandle;
  /** Optional spoken line for the finish screen. Wins over `src/features/<area>/finish/strings.ts`. */
  readonly finishLine?: SpokenHandle;
  /** Optional spoken "try together" suggestion. Wins over `src/features/<area>/together/strings.ts`. */
  readonly togetherLine?: SpokenHandle;
  /** Optional activity ids this activity builds on, used to offer a new game one band up at most. */
  readonly follows?: readonly string[];
  /**
   * True for safety games that only a grown-up may open for a younger band (never offered through
   * "something new" and cannot declare `follows`).
   */
  readonly safety?: boolean;
  /** Reading level required to play without relying on replay alone. Defaults to `'none'`. */
  readonly reading?: ActivityReading;
  readonly icon: ActivityIcon;
  readonly inputs: readonly ActivityInput[];
  /**
   * Optional override for "Ignore extra clicks". When omitted, activities with `double-click`,
   * `text-entry`, or keyboard-only inputs stay exempt so rapid presses go through.
   */
  readonly allowQuickClicks?: boolean;
  /**
   * Optional override for one-button play scanning. When omitted, non-free activities whose inputs
   * include `click` and exclude dragging, pointer-move, double-click, right-click, scroll, zoom,
   * and text-entry are included.
   */
  readonly oneButtonPlay?: boolean;
  /** The main instruction, said when a round starts until the activity calls `kit.setInstruction`. */
  readonly instruction: SpokenHandle;
  /** State the activity saves per profile, read and written through `kit.state`. */
  readonly state?: ActivityStateOptions<S>;
  readonly load: () => Promise<{ default: ActivityComponent<L> }>;
}

export interface RoundsActivityInput<L, S> extends DefinitionBase<L, S> {
  readonly kind: 'rounds';
  /** For each band in `bands`, the lowest and highest level on the 1 to 20 scale (and optional `past` on the oldest band). */
  readonly difficulty: Readonly<Partial<Record<Band, DifficultyRange>>>;
  /** Whether levels continue across bands (`'continuous'`, default) or differ by band (`'per-band'`). */
  readonly scales?: ActivityScale;
  /** Rounds before the finish screen. */
  readonly roundsPerSession: number;
  /** Pure: no clock, no Math.random. Everything random comes from `createRandom(seed)`. */
  readonly generateLevel: (seed: number, difficulty: number, contentBand: ContentBand, lookBand: LookBand) => L;
  /**
   * What a level asks, such as "7x8" or the letter to find. Two levels with one key are the same
   * question to a child, whatever else differs, so the shell never asks it twice running. The
   * whole level is the key when left out. (The method form keeps a level type assignable to
   * `ActivityDefinition<unknown>`.)
   */
  questionKey?(level: L): string;
  /** Brings missed questions back, by their `questionKey`. See review.ts. */
  readonly review?: boolean;
  /**
   * Optional rule saying whether `next` may come straight after `previous`, such as preventing a
   * multi-ask round from opening with the item just asked.
   */
  canFollow?(previous: L, next: L): boolean;
}

export interface ActivityStep {
  /** Unique within the activity. For steps in their own files, the file name without `.ts`. */
  readonly id: string;
}

/**
 * Optional picture component rendered inside a sequence step picker tile. Method form keeps
 * parameters bivariant, matching `ActivityComponent`.
 * @public
 */
export type StepPictureComponent<P extends ActivityStep = ActivityStep> = {
  render(props: { readonly step: P; readonly index: number; readonly band: LookBand }): unknown;
}['render'];

export interface SequenceActivityInput<L, S, P extends ActivityStep> extends DefinitionBase<L, S> {
  readonly kind: 'sequence';
  /** The authored steps in order. Import step modules explicitly; activity.ts cannot use a registry. */
  readonly steps: readonly P[];
  /**
   * Where the step modules live, relative to the activity's directory, such as
   * `'../../puzzles/tier-1'`. The registry test fails when the files there differ from `steps`,
   * so a new step file cannot be forgotten. `null` means the steps are written inline.
   */
  readonly stepsDirectory: string | null;
  /** Pure. The second argument is the step index. */
  readonly generateLevel: (seed: number, stepIndex: number, contentBand: ContentBand, lookBand: LookBand) => L;
  /**
   * Optional short label shown with a step in the step picker (and read aloud to screen readers),
   * such as the keys taught or shortcut names. Pure, so `activity.ts` stays React-free.
   */
  stepLabel?(step: P, index: number): string;
  /**
   * Optional lazily loaded component that draws each step's picture in the step picker, such as a
   * robot puzzle's drawing or a typing lesson's key row. Keeps `activity.ts` free of React.
   */
  readonly loadStepPicture?: () => Promise<{ default: StepPictureComponent<P> }>;
}

/** @public */
export interface FreeActivityInput<L, S> extends DefinitionBase<L, S> {
  readonly kind: 'free';
  /** Pure. Builds the starting state of open play. */
  readonly generateLevel: (seed: number, contentBand: ContentBand, lookBand: LookBand) => L;
}

export type ActivityInputDefinition<L, S, P extends ActivityStep> =
  | RoundsActivityInput<L, S>
  | SequenceActivityInput<L, S, P>
  | FreeActivityInput<L, S>;

/** What `defineActivity` returns: the input, frozen, plus the state document built once. */
export type ActivityDefinition<
  L = unknown,
  S = unknown,
  P extends ActivityStep = ActivityStep,
> = ActivityInputDefinition<L, S, P> & {
  /** The document spec for `state`, made once so the session accepts it on every visit. */
  readonly stateDocument: DocumentSpec<ActivityStateDocument<S>> | null;
};

/** The most rounds a session can ask for before the finish screen. */
const MAX_ROUNDS_PER_SESSION = 20;

function fail(id: unknown, message: string): never {
  throw new Error(`Activity ${String(id)}: ${message}`);
}

function isHandle(value: unknown): value is StringHandle {
  return typeof value === 'object' && value !== null && 'id' in value && 'kind' in value;
}

function isSpoken(value: unknown): value is SpokenHandle {
  return isHandle(value) && value.kind === 'spoken';
}

function isIcon(icon: unknown): boolean {
  if (typeof icon !== 'object' || icon === null) return false;
  const reference: unknown = 'emoji' in icon ? icon.emoji : 'art' in icon ? icon.art : undefined;
  return typeof reference === 'string' && reference !== '';
}

function checkList(id: string, field: string, values: readonly unknown[], valid: (value: unknown) => boolean) {
  if (!Array.isArray(values) || values.length === 0) fail(id, `${field} needs at least one entry.`);
  const bad: unknown = values.find((value) => !valid(value));
  if (bad !== undefined) fail(id, `${field} has an unknown entry ${JSON.stringify(bad)}.`);
  if (new Set(values).size !== values.length) fail(id, `${field} lists an entry twice.`);
}

function checkRounds(id: string, bands: readonly Band[], input: RoundsActivityInput<unknown, unknown>): void {
  if (input.scales !== undefined && !(ACTIVITY_SCALES as readonly unknown[]).includes(input.scales)) {
    fail(id, `scales must be one of ${ACTIVITY_SCALES.join(', ')}, not ${JSON.stringify(input.scales)}.`);
  }
  const ranges = input.difficulty as Readonly<Record<string, DifficultyRange | undefined>>;
  const oldestBand = bands.at(-1);
  for (const band of bands) {
    const range = ranges[band];
    if (range === undefined) fail(id, `difficulty has no range for ${band}, which it serves.`);
    assertDifficultyRange(range, `Activity ${id}: difficulty for ${band}`);
    if (range.past !== undefined && band !== oldestBand) {
      fail(id, `difficulty.past is valid only on the oldest band (${String(oldestBand)}), not ${band}.`);
    }
  }
  const extra = Object.keys(ranges).find((band) => !isBand(band) || !bands.includes(band));
  if (extra !== undefined) fail(id, `difficulty has a range for ${extra}, which it does not serve.`);
  const rounds = input.roundsPerSession;
  if (input.review === true && input.questionKey === undefined) fail(id, 'review needs a questionKey.');
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > MAX_ROUNDS_PER_SESSION) {
    fail(
      id,
      `roundsPerSession must be a whole number from 1 to ${String(MAX_ROUNDS_PER_SESSION)}, not ${String(rounds)}.`,
    );
  }
}

function checkSequence(id: string, input: SequenceActivityInput<unknown, unknown, ActivityStep>): void {
  const rawSteps: unknown = input.steps;
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) fail(id, 'a sequence needs at least one step.');
  const ids = input.steps.map((step) => step.id);
  const blank = ids.find((stepId) => typeof stepId !== 'string' || stepId.trim() === '');
  if (blank !== undefined) fail(id, 'every step needs an id.');
  const repeated = ids.find((stepId, index) => ids.indexOf(stepId) !== index);
  if (repeated !== undefined) fail(id, `step id "${repeated}" appears twice.`);
  if (input.stepsDirectory !== null && (typeof input.stepsDirectory !== 'string' || input.stepsDirectory === '')) {
    fail(id, 'stepsDirectory must be a path, or null for inline steps.');
  }
}

/**
 * Checks a definition and freezes it. Throws on a mistake an author can fix in `activity.ts`:
 * a bad id or area, no bands or inputs, a goal or instruction missing, a title or
 * instruction that is not spoken, a difficulty range missing or outside 1 to 10, a sequence without steps, or state
 * defaults its own schema rejects. The registry test imports every definition, so a mistake
 * fails `npm test` before a child sees it.
 */
export function defineActivity<L, S = never, P extends ActivityStep = ActivityStep>(
  input: ActivityInputDefinition<L, S, P>,
): ActivityDefinition<L, S, P> {
  const { id } = input;
  if (!isSafeId(id)) fail(id, 'the id must be kebab-case, such as "pop-the-seed-pods".');
  if (!isArea(input.area)) fail(id, `area must be one of ${AREAS.join(', ')}.`);
  const allowedGroups = AREA_GROUPS[input.area];
  if (allowedGroups !== undefined) {
    if (input.group === undefined || !allowedGroups.includes(input.group)) {
      fail(id, `group for ${input.area} must be one of ${allowedGroups.join(', ')}.`);
    }
  } else if (input.group !== undefined) {
    fail(id, `area ${input.area} does not use groups.`);
  }
  if (!Number.isInteger(input.order) || input.order < 0) fail(id, 'order must be a whole number from 0.');
  checkList(id, 'bands', input.bands, isBand);
  const bands = [...input.bands].toSorted((a, b) => BANDS.indexOf(a) - BANDS.indexOf(b));
  if (bands.some((band, index) => band !== input.bands[index])) fail(id, 'bands must be listed youngest first.');
  if (input.restrictedTo !== undefined) {
    const { restrictedTo } = input;
    if (!isBand(restrictedTo)) fail(id, `restrictedTo must be a known band, not ${JSON.stringify(restrictedTo)}.`);
    const tooYoung = input.bands.find((band) => !isBandAtLeast(band, restrictedTo));
    if (tooYoung !== undefined) {
      fail(id, `restrictedTo is ${restrictedTo}, so bands cannot include ${tooYoung}.`);
    }
  }
  checkList(id, 'inputs', input.inputs, (value) => (ACTIVITY_INPUTS as readonly unknown[]).includes(value));
  if (!isHandle(input.goal)) fail(id, 'goal must be a string handle from strings.ts.');
  if (!isSpoken(input.title)) fail(id, 'title must be a spoken string handle, because a young child cannot read it.');
  if (!isSpoken(input.instruction)) fail(id, 'instruction must be a spoken string handle.');
  if (input.finishLine !== undefined && !isSpoken(input.finishLine)) {
    fail(id, 'finishLine must be a spoken string handle.');
  }
  if (input.togetherLine !== undefined && !isSpoken(input.togetherLine)) {
    fail(id, 'togetherLine must be a spoken string handle.');
  }
  if (input.reading !== undefined && !(ACTIVITY_READINGS as readonly unknown[]).includes(input.reading)) {
    fail(id, `reading must be one of ${ACTIVITY_READINGS.join(', ')}, not ${JSON.stringify(input.reading)}.`);
  }
  if (input.follows !== undefined) {
    if (input.safety === true) fail(id, 'a safety game cannot declare follows; only a grown-up opens it.');
    if (!Array.isArray(input.follows)) fail(id, 'follows must be a list of activity ids.');
    const follows: readonly unknown[] = input.follows;
    const bad = follows.find((entry) => !isSafeId(entry));
    if (bad !== undefined) fail(id, `follows has an invalid activity id ${JSON.stringify(bad)}.`);
    if (new Set(follows).size !== follows.length) fail(id, 'follows lists an activity id twice.');
    if (follows.includes(id)) fail(id, 'follows cannot include the activity itself.');
  }
  if (!isIcon(input.icon)) fail(id, 'icon must be { emoji } or { art }.');
  if (typeof input.load !== 'function') fail(id, 'load must be () => import("./<Name>Activity.tsx").');
  if (typeof input.generateLevel !== 'function') fail(id, 'generateLevel must be a function.');

  if (input.kind === 'rounds') checkRounds(id, input.bands, input);
  else if (input.kind === 'sequence') checkSequence(id, input);
  else if (input.kind !== 'free') fail(id, 'kind must be rounds, sequence, or free.');

  let stateDocument: DocumentSpec<ActivityStateDocument<S>> | null = null;
  if (input.state !== undefined) {
    const parsed = input.state.schema.safeParse(input.state.defaults());
    if (!parsed.success) fail(id, `state defaults do not match the state schema: ${parsed.error.message}`);
    stateDocument = activityStateDocument(input.state);
  }
  return Object.freeze({ ...input, stateDocument });
}
