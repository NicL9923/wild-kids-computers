import { z } from 'zod';
import { defaultReachBySubject, EARLY_LEARNING_GROUPS, MODULE_PLACES, REACH_MODES } from '../activityKit/moduleIds.ts';
import { MAX_MISSED, type MissedQuestion } from '../activityKit/review.ts';
import { BANDS, type Band } from '../bands.ts';
import { TOPIC_IDS } from '../curriculum/topicIds.ts';
import { isSafeId } from '../platform/names.ts';
import { DEFAULT_LOCALE, LOCALES } from '../strings/locale.ts';
import { defineDocument, type DocumentSpec, type JsonObject, type Migration } from './document.ts';

/**
 * The saved documents from "Storage" in docs/architecture.md. Every schema starts at version 1.
 * To change one, add a version 2 schema, set `version: 2`, and add `migrations[1]`. The
 * migration test in document.test.ts shows the chain.
 */

const safeId = z.string().refine(isSafeId, 'must be a lowercase id');

// ---- app ----------------------------------------------------------------------------------

export const PIN_ALGORITHM = 'PBKDF2-SHA256';
export const PIN_SALT_BYTES = 16;
/** PBKDF2-SHA256 derives 32 bytes. */
export const PIN_HASH_BYTES = 32;

/**
 * True when `text` is the exact base64 that btoa writes for `bytes` bytes. atob alone accepts
 * missing padding, spaces, and stray padding bits, so the text must also survive a round trip.
 */
function isBase64Of(text: string, bytes: number): boolean {
  let decoded: string;
  try {
    decoded = atob(text);
  } catch {
    return false;
  }
  return decoded.length === bytes && btoa(decoded) === text;
}

const base64Of = (bytes: number) =>
  z.string().refine((text) => isBase64Of(text, bytes), `must be base64 of ${bytes} bytes`);

/** A record the gate can verify. A record that fails this is set aside with the app document. */
export const parentPinSchema = z.object({
  algorithm: z.literal(PIN_ALGORITHM),
  iterations: z.int().min(100_000).max(10_000_000),
  salt: base64Of(PIN_SALT_BYTES),
  hash: base64Of(PIN_HASH_BYTES),
});

export type ParentPinRecord = z.infer<typeof parentPinSchema>;

const appSchema = z.object({
  version: z.literal(2),
  firstLaunchDone: z.boolean(),
  kioskLock: z.boolean(),
  /** A salted hash. The PIN itself is never stored. Null means the default word gate. */
  parentPin: parentPinSchema.nullable(),
  lastActiveProfileId: safeId.nullable(),
  /** Whole-app display and voice language. Defaults to English for older saves. */
  language: z.enum(LOCALES),
});

export type AppDocument = z.infer<typeof appSchema>;

export const appDocument = defineDocument<AppDocument>({
  version: 2,
  schema: appSchema,
  migrations: {
    // Version 2 added the whole-app language setting, defaulting to English.
    1: (document) => ({ ...document, language: DEFAULT_LOCALE }),
  },
  // The documented way to remove a forgotten PIN is to delete app.json.
  deletable: true,
  defaults: () => ({
    version: 2,
    firstLaunchDone: false,
    kioskLock: false,
    parentPin: null,
    lastActiveProfileId: null,
    language: DEFAULT_LOCALE,
  }),
});

// ---- profiles -----------------------------------------------------------------------------

export const MAX_PROFILES = 24;
export const MAX_PROFILE_NAME_LENGTH = 40;

export const profileSchema = z.object({
  id: safeId,
  avatarId: safeId,
  colorId: safeId,
  band: z.enum(BANDS),
  name: z.string().trim().min(1).max(MAX_PROFILE_NAME_LENGTH).optional(),
});

export type Profile = z.infer<typeof profileSchema>;

const profilesSchema = z.object({
  version: z.literal(1),
  profiles: z
    .array(profileSchema)
    .max(MAX_PROFILES)
    .refine((profiles) => new Set(profiles.map((p) => p.id)).size === profiles.length, 'profile ids must be unique'),
});

export type ProfilesDocument = z.infer<typeof profilesSchema>;

/** Keeps every entry that is still good, so one damaged profile never hides the others. */
function salvageProfiles(saved: JsonObject, lastGood: ProfilesDocument | null): ProfilesDocument | null {
  if (!Array.isArray(saved.profiles)) return null;
  const kept = new Map<string, Profile>();
  for (const entry of saved.profiles as unknown[]) {
    const parsed = profileSchema.safeParse(entry);
    const id: unknown = typeof entry === 'object' && entry !== null ? Reflect.get(entry, 'id') : undefined;
    const profile = parsed.success ? parsed.data : lastGood?.profiles.find((good) => good.id === id);
    if (profile !== undefined && !kept.has(profile.id) && kept.size < MAX_PROFILES) kept.set(profile.id, profile);
  }
  return kept.size === 0 ? null : { version: 1, profiles: [...kept.values()] };
}

export const profilesDocument = defineDocument<ProfilesDocument>({
  version: 1,
  schema: profilesSchema,
  migrations: {},
  salvage: salvageProfiles,
  defaults: () => ({ version: 1, profiles: [] }),
});

// ---- profile/<id>/settings ----------------------------------------------------------------

const TEXT_SIZES = ['standard', 'large', 'larger'] as const;
const LETTER_SPACINGS = ['standard', 'wide', 'wider'] as const;
const REDUCED_MOTION = ['system', 'on', 'off'] as const;
const POINTER_SIZES = ['normal', 'big', 'biggest'] as const;
export const ONE_BUTTON_SPEEDS = ['slow', 'medium', 'fast'] as const;
const MIN_SESSION_MINUTES = 5;
const MAX_SESSION_MINUTES = 240;
const MAX_ACTIVITY_OVERRIDES = 500;

const volume = z.number().min(0).max(1);
const activityIdList = z
  .array(safeId)
  .max(MAX_ACTIVITY_OVERRIDES)
  .transform((ids) => [...new Set(ids)].toSorted());

const reachModeSchema = z.enum(REACH_MODES);
const reachBySubjectSchema = z.object({
  letters: reachModeSchema,
  numbers: reachModeSchema,
  'puzzles-and-shapes': reachModeSchema,
  'our-world': reachModeSchema,
  computer: reachModeSchema,
  robot: reachModeSchema,
});

/**
 * A list of module ids this release knows. An id from a later release is dropped on read, so it
 * never rejects the file and loses every other choice the parent made.
 */
function knownIds<T extends string>(known: readonly T[]) {
  return z.array(z.string()).transform((ids) => known.filter((id) => ids.includes(id)).toSorted());
}

const hiddenModulesSchema = z.object({
  places: knownIds(MODULE_PLACES),
  groups: knownIds(EARLY_LEARNING_GROUPS),
  topics: knownIds(TOPIC_IDS),
});

export type HiddenModules = z.infer<typeof hiddenModulesSchema>;

const settingsSchema = z.object({
  version: z.literal(5),
  voiceVolume: volume,
  effectsVolume: volume,
  muted: z.boolean(),
  textSize: z.enum(TEXT_SIZES),
  letterSpacing: z.enum(LETTER_SPACINGS),
  /** `system` follows the operating system preference. */
  reducedMotion: z.enum(REDUCED_MOTION),
  /** Null means no session limit, the default. */
  sessionLengthMinutes: z.int().min(MIN_SESSION_MINUTES).max(MAX_SESSION_MINUTES).nullable(),
  /** Whether export and print sit behind the parent gate. */
  outputNeedsParentGate: z.boolean(),
  /** "Show the words": what is being said also appears in a line along the bottom of the screen. */
  captions: z.boolean(),
  /** Strong contrast look: darker outlines, plain backgrounds, and no scenery behind controls. */
  highContrast: z.boolean(),
  /** Larger mouse or trackpad pointer for children who lose track of the small arrow. */
  pointerSize: z.enum(POINTER_SIZES),
  /** Drops a second pointer press within half a second, except where rapid presses are taught. */
  ignoreExtraClicks: z.boolean(),
  /** One-button play: choices light up in turn and one key or tap picks the lit one. */
  oneButtonPlay: z.boolean(),
  /** How fast one-button play moves from one choice to the next. */
  oneButtonSpeed: z.enum(ONE_BUTTON_SPEEDS),
  /** Activities in this child's band that a parent hid. */
  hiddenActivities: activityIdList,
  /** Activities from another band that a parent opened for this child. */
  shownActivities: activityIdList,
  /** How far content may grow past the child's age band, per subject. */
  reach: reachBySubjectSchema,
  /** Whole places, early-learning groups, and Field Guide topics hidden for this child. */
  hiddenModules: hiddenModulesSchema,
  /** Games the child opened from a "something new" tile. */
  foundActivities: activityIdList,
  /** Restricted Field Guide lesson ids a parent has explicitly turned on for this child. */
  openedRestricted: activityIdList,
  /** Smaller starter shelf for new 3 to 5 children. Off for existing children on upgrade. */
  firstShelf: z.boolean(),
});

export type Settings = z.infer<typeof settingsSchema>;

export const settingsDocument = defineDocument<Settings>({
  version: 5,
  schema: settingsSchema,
  migrations: {
    // Version 2 added "Show the words", off until a parent turns it on.
    1: (document) => ({ ...document, captions: false }),
    // Version 3 added strong contrast, steady hands, and per-child activity visibility.
    2: (document) => ({
      ...document,
      highContrast: false,
      pointerSize: 'normal',
      ignoreExtraClicks: false,
      hiddenActivities: [],
      shownActivities: [],
    }),
    // Version 4 added one-button play, off until a parent turns it on.
    3: (document) => ({
      ...document,
      oneButtonPlay: false,
      oneButtonSpeed: 'medium',
    }),
    // Version 5 added per-subject reach (default grow), module hiding, found games, opened
    // restricted lessons, and firstShelf (off for existing children so an upgrade hides nothing).
    4: (document) => ({
      ...document,
      reach: defaultReachBySubject(),
      hiddenModules: { places: [], groups: [], topics: [] },
      foundActivities: [],
      openedRestricted: [],
      firstShelf: false,
    }),
  },
  defaults: () => ({
    version: 5,
    voiceVolume: 1,
    effectsVolume: 0.6,
    muted: false,
    textSize: 'standard',
    letterSpacing: 'standard',
    reducedMotion: 'system',
    sessionLengthMinutes: null,
    outputNeedsParentGate: true,
    captions: false,
    highContrast: false,
    pointerSize: 'normal',
    ignoreExtraClicks: false,
    oneButtonPlay: false,
    oneButtonSpeed: 'medium',
    hiddenActivities: [],
    shownActivities: [],
    reach: defaultReachBySubject(),
    hiddenModules: { places: [], groups: [], topics: [] },
    foundActivities: [],
    openedRestricted: [],
    firstShelf: false,
  }),
});

// ---- profile/<id>/progress ----------------------------------------------------------------

/** How many recent rounds the difficulty model sees. Older rounds drop off on save. */
export const RECENT_ROUNDS = 10;
/** How many practice dates each activity keeps, a little over a year of daily play. */
export const MAX_DAYS_PRACTICED = 400;
/**
 * The difficulty scale. The difficulty model works within it.
 * @public
 */
export const MIN_DIFFICULTY = 1;
/** @public */
export const MAX_DIFFICULTY = 20;

/** A local calendar date, YYYY-MM-DD, that exists. A day past the end of a month rolls over and fails. */
export const localDateSchema = z
  .string()
  // abort stops the refinement below from seeing a malformed value.
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'must be YYYY-MM-DD', abort: true })
  .refine((value) => {
    const [year = 0, month = 0, day = 0] = value.split('-').map(Number);
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    return date.toISOString().slice(0, 10) === value;
  }, 'must be a date that exists');

const roundOutcomeSchema = z.object({
  mistakes: z.int().min(0),
  hintsUsed: z.int().min(0),
  /** Milliseconds since the epoch when the round finished. */
  at: z.int().min(0),
  /**
   * The difficulty the round was played at, so the difficulty model counts only rounds at the
   * current level. Optional: rounds saved before it existed have none. A bad value is dropped
   * instead of resetting the whole document.
   */
  level: z.int().min(MIN_DIFFICULTY).max(MAX_DIFFICULTY).optional().catch(undefined),
  /**
   * How many answers a pick-one round offered, so the difficulty model knows how much a guess
   * could win. Absent for other rounds and for rounds saved before it existed.
   */
  choices: z.int().min(2).optional().catch(undefined),
  /**
   * The child's look band when the round was played. Rounds saved before v3 have none and never
   * count toward readiness, so moving a child down a band never grows them back up from old play.
   */
  lookBand: z.enum(BANDS).optional().catch(undefined),
});

/**
 * One finished round, as the difficulty model reads it.
 * @public
 */
export type RoundOutcome = z.infer<typeof roundOutcomeSchema>;

const securedLevelSchema = z.object({
  lookBand: z.enum(BANDS),
  level: z.int().min(MIN_DIFFICULTY).max(MAX_DIFFICULTY),
});

export type SecuredLevel = z.infer<typeof securedLevelSchema>;

const missedQuestionSchema: z.ZodType<MissedQuestion> = z.object({
  key: z.string().min(1).max(100),
  missedOn: localDateSchema.nullable(),
  cleanDays: z.array(localDateSchema).transform((days) => [...new Set(days)].toSorted().slice(-4)),
});

function dedupeMissed(entries: readonly MissedQuestion[]): MissedQuestion[] {
  const byKey = new Map<string, MissedQuestion>();
  for (const entry of entries) {
    byKey.delete(entry.key);
    byKey.set(entry.key, entry);
  }
  return [...byKey.values()].slice(-MAX_MISSED);
}

// Long lists are trimmed, not rejected, so one busy year never resets every activity's progress.
export const activityProgressSchema = z.object({
  /** Rounds activities only. */
  difficulty: z.int().min(MIN_DIFFICULTY).max(MAX_DIFFICULTY).optional(),
  /** Oldest first. */
  recentRounds: z.array(roundOutcomeSchema).transform((rounds) => rounds.slice(-RECENT_ROUNDS)),
  /** Ascending and unique. */
  daysPracticed: z.array(localDateSchema).transform((days) => [...new Set(days)].toSorted().slice(-MAX_DAYS_PRACTICED)),
  /** Sequence activities only: the furthest step index the child reached. */
  furthestStep: z.int().min(0).optional(),
  /**
   * Sequence activities only: the content bands in which the child actually solved the final step.
   * Never guessed from `furthestStep`, which already equals the last index after solving the
   * second-to-last step.
   */
  lastStepSolved: z
    .array(z.enum(BANDS))
    .transform((bands) => [...new Set(bands)].toSorted())
    .optional()
    .catch(undefined),
  /**
   * The highest level the child has proved secure, and the look band it was proved in. Saved because
   * the recent rounds that prove it soon drop off, or stop spanning two days. See reach.ts.
   */
  secured: securedLevelSchema.optional().catch(undefined),
  /**
   * Questions the child missed, to bring back, oldest first, with their miss day and clean days.
   * See review.ts. A bad list is dropped instead of resetting the whole document.
   */
  missed: z.array(missedQuestionSchema).transform(dedupeMissed).optional().catch(undefined),
  /** True once the child has finished at least one round with no mistakes and no hints. */
  hadCleanRound: z.boolean().optional(),
});

export type ActivityProgress = z.infer<typeof activityProgressSchema>;

/** Historical difficulty cap from schema v1, kept inside the v1-to-v2 migration. */
const V1_MAX_DIFFICULTY = 10;

const OLD_SENTENCE_BUILDER_9_12_MIN = 5;
const OLD_SENTENCE_BUILDER_9_12_MAX = 9;
const NEW_SENTENCE_BUILDER_9_12_MAX = 4;

/** Maps 0.4.0 band-9-12 Sentence builder levels (5..9) onto the 0.5.0 bank (1..4). */
export function mapOldSentenceBuilderLevel(level: number): number {
  const clamped = Math.min(OLD_SENTENCE_BUILDER_9_12_MAX, Math.max(OLD_SENTENCE_BUILDER_9_12_MIN, level));
  return (
    1 +
    Math.round(
      ((clamped - OLD_SENTENCE_BUILDER_9_12_MIN) * (NEW_SENTENCE_BUILDER_9_12_MAX - 1)) /
        (OLD_SENTENCE_BUILDER_9_12_MAX - OLD_SENTENCE_BUILDER_9_12_MIN),
    )
  );
}

/**
 * Maps 0.4.0 Typing course lesson indices after 5 lessons were inserted before Park and Picnic.
 * Indices 0..17 did not move; Park (18) moved to 23 and Picnic (19) moved to 24.
 */
export function mapOldTypingCourseStep(step: number): number {
  if (step === 18) return 23;
  if (step === 19) return 24;
  return step;
}

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasCleanRound(rounds: unknown): boolean {
  if (!Array.isArray(rounds)) return false;
  return rounds.some((entry) => isPlainObject(entry) && entry.mistakes === 0 && entry.hintsUsed === 0);
}

function migrateProgressV1ToV2(document: JsonObject, band?: Band): JsonObject {
  if (!isPlainObject(document.activities)) return document;
  const migrated: Record<string, unknown> = {};
  for (const [id, raw] of Object.entries(document.activities)) {
    if (!isPlainObject(raw)) {
      migrated[id] = raw;
      continue;
    }
    let next: JsonObject = { ...raw };
    if (next.hadCleanRound === undefined && hasCleanRound(next.recentRounds)) {
      next = { ...next, hadCleanRound: true };
    }
    if (id === 'typing-course' && typeof next.furthestStep === 'number' && Number.isInteger(next.furthestStep)) {
      next = { ...next, furthestStep: mapOldTypingCourseStep(next.furthestStep) };
    }
    if (id === 'sentence-builder') {
      // Map each saved value on its own: 7+ only existed in the 0.4.0 9-12 bank, while 5-6 also
      // existed in the 6-8 bank and only maps when the child is in band-9-12.
      const shouldMap = (value: unknown): value is number =>
        typeof value === 'number' &&
        Number.isInteger(value) &&
        ((value >= 7 && value <= V1_MAX_DIFFICULTY) || (band === 'band-9-12' && value >= 5 && value <= 6));
      if (shouldMap(next.difficulty)) {
        next = { ...next, difficulty: mapOldSentenceBuilderLevel(next.difficulty) };
      }
      if (Array.isArray(next.recentRounds)) {
        next = {
          ...next,
          recentRounds: next.recentRounds.map((entry: unknown) =>
            isPlainObject(entry) && shouldMap(entry.level)
              ? { ...entry, level: mapOldSentenceBuilderLevel(entry.level) }
              : entry,
          ),
        };
      }
    }
    migrated[id] = next;
  }
  return { ...document, activities: migrated };
}

function migrateProgressV2ToV3(document: JsonObject): JsonObject {
  if (!isPlainObject(document.activities)) return document;
  const migrated: Record<string, unknown> = {};
  for (const [id, raw] of Object.entries(document.activities)) {
    if (!isPlainObject(raw)) {
      migrated[id] = raw;
      continue;
    }
    let next: JsonObject = { ...raw };
    if (Array.isArray(next.missed)) {
      next = {
        ...next,
        missed: next.missed
          .filter((entry): entry is string => typeof entry === 'string' && entry.length >= 1 && entry.length <= 100)
          .map((key) => ({ key, missedOn: null, cleanDays: [] })),
      };
    }
    migrated[id] = next;
  }
  return { ...document, activities: migrated };
}

const progressSchema = z.object({
  version: z.literal(3),
  activities: z.record(safeId, activityProgressSchema),
});

export type ProgressDocument = z.infer<typeof progressSchema>;

/** Progress spec that knows the child's band when migrating 0.4.0 Sentence builder levels. */
export function progressDocumentForBand(band?: Band): DocumentSpec<ProgressDocument> {
  return defineDocument<ProgressDocument>({
    version: 3,
    schema: progressSchema,
    migrations: {
      1: (document) => migrateProgressV1ToV2(document, band),
      2: (document) => migrateProgressV2ToV3(document),
    },
    defaults: () => ({ version: 3, activities: {} }),
  });
}

export const progressDocument = progressDocumentForBand();

// ---- profile/<id>/play --------------------------------------------------------------------

const playSchema = z.object({
  version: z.literal(1),
  /** The local day the two totals belong to. On another day they start again from zero. */
  day: localDateSchema,
  /** Active play that day, counted while the child has a session length. */
  playedMs: z.int().min(0),
  /** Extra time a grown-up gave that day, added to the session length. */
  grantedMs: z.int().min(0),
});

export type PlayDocument = z.infer<typeof playSchema>;

export const playDocument = defineDocument<PlayDocument>({
  version: 1,
  schema: playSchema,
  migrations: {},
  defaults: () => ({ version: 1, day: '1970-01-01', playedMs: 0, grantedMs: 0 }),
});

// ---- profile/<id>/activity/<activity-id> --------------------------------------------------

export interface ActivityStateDocument<S> {
  version: number;
  state: S;
}

export interface ActivityStateOptions<S> {
  schema: z.ZodType<S>;
  defaults: () => S;
  /** Starts at 1. Raise it when the state's shape changes. */
  version?: number;
  /** `migrations[n]` turns the state of version n into version n + 1. */
  migrations?: Readonly<Partial<Record<number, (state: unknown) => unknown>>>;
}

/**
 * The document for state one activity owns. The activity supplies the schema, defaults, and
 * migrations of its state. The stored file wraps the state with a version, so an activity's
 * schema does not need a version field of its own.
 */
export function activityStateDocument<S>(options: ActivityStateOptions<S>): DocumentSpec<ActivityStateDocument<S>> {
  const version = options.version ?? 1;
  const migrations: Record<number, Migration> = {};
  for (const [from, migrate] of Object.entries(options.migrations ?? {})) {
    if (migrate === undefined) continue;
    migrations[Number(from)] = (document) => ({ ...document, state: migrate(document.state) });
  }
  return defineDocument<ActivityStateDocument<S>>({
    version,
    schema: z.object({ version: z.literal(version), state: options.schema }) as z.ZodType<ActivityStateDocument<S>>,
    migrations,
    defaults: () => ({ version, state: options.defaults() }),
  });
}
