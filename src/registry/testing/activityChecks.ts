import { posix } from 'node:path';
import { parseSync, Visitor } from 'vite';
import type { ActivityDefinition } from '../../core/activityKit/defineActivity.ts';
import { asContentBand, asLookBand, BANDS } from '../../core/bands.ts';
import { hasPlacementTest, type ListedSpec } from './clickToPlace.ts';

/**
 * The hard rule checks the registry test runs over every activity. Each check is a pure function
 * of facts the test reads from disk, so activityChecks.test.ts can prove each one fails on a bad
 * fixture. `defineActivity` already rejects a definition without a goal, bands, spoken strings,
 * valid difficulty ranges, steps, or a level generator; these checks cover what it cannot see.
 */

export interface SourceText {
  /** Path from the repository root, with forward slashes, such as `src/features/x/activity.ts`. */
  readonly path: string;
  readonly text: string;
}

export interface ActivityFacts {
  /** The registry's module path, such as `/src/features/computer-skills/activities/pop-the-seed-pods/activity.ts`. */
  readonly modulePath: string;
  readonly definition: ActivityDefinition;
  /** Every non-test source file in the activity's directory. */
  readonly sources: readonly SourceText[];
  /** Reads shared components imported by the activity, by path from the repository root. */
  readonly readSource: (path: string) => SourceText | null;
  /** One Playwright discovery pass shared by all drag activities. */
  readonly listedSpecs: readonly ListedSpec[];
  /** Whether level.test.ts sits next to level.ts. */
  readonly hasLevelTest: boolean;
  /** The text of `e2e/activities/<id>.spec.ts`, or null when it does not exist. */
  readonly e2eSpec: string | null;
  /** For a sequence with a steps directory: the step module names found there, without `.ts`. */
  readonly stepFiles: readonly string[] | null;
  /** Whether an art reference names a file under assets/art/activities/. */
  readonly artExists: (reference: string) => boolean;
}

/**
 * Activities that teach double-click or right-click, and so may handle them. Every other file in
 * src/ may not. Add an activity here only when its learning goal is that click.
 */
const POINTER_TEACHING_ACTIVITIES = ['knock-knock', 'two-buttons'] as const;

/** Files activity.ts, level.ts, and strings.ts may not import, so Playwright can import them. */
const FORBIDDEN_IN_PLAIN_FILES: readonly { pattern: RegExp; what: string }[] = [
  { pattern: /(^|\/)registry\//, what: 'a registry' },
  { pattern: /(^|\/)assets\//, what: 'an asset' },
  { pattern: /\.css($|\?)/, what: 'CSS' },
  { pattern: /^react(-dom)?($|\/)/, what: 'React' },
  { pattern: /\.tsx$/, what: 'a component' },
];

function importSpecifiers(file: SourceText, runtimeOnly = false): string[] {
  const { staticImports, staticExports } = parseSync(file.path, file.text).module;
  return [
    ...staticImports
      .filter(({ entries }) => !runtimeOnly || entries.length === 0 || entries.some((entry) => !entry.isType))
      .map(({ moduleRequest }) => moduleRequest.value),
    ...staticExports.flatMap(({ entries }) =>
      entries.flatMap(({ isType, moduleRequest }) =>
        moduleRequest && !(runtimeOnly && isType) ? [moduleRequest.value] : [],
      ),
    ),
  ];
}

function callsUseCarry(file: SourceText): boolean {
  const parsed = parseSync(file.path, file.text);
  const names = parsed.module.staticImports
    .filter(
      ({ moduleRequest }) =>
        posix.join(posix.dirname(file.path), moduleRequest.value) === 'src/activityShell/carry/useCarry.ts',
    )
    .flatMap(({ entries }) =>
      entries
        .filter((entry) => !entry.isType && entry.importName.name === 'useCarry')
        .map((entry) => entry.localName.value),
    );
  if (names.length === 0) return false;
  let called = false;
  new Visitor({
    CallExpression({ callee }) {
      if (callee.type === 'Identifier' && names.includes(callee.name)) called = true;
    },
  }).visit(parsed.program);
  return called;
}

/**
 * The source files that `start` imports by relative path, at any depth, leaving out `start`
 * itself. `read` returns a file by its path from the repository root, or null when there is
 * none, such as a package or an asset.
 */
export function importedSources(start: readonly SourceText[], read: (path: string) => SourceText | null): SourceText[] {
  const seen = new Set(start.map((file) => file.path));
  const found: SourceText[] = [];
  const queue = [...start];
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    const from = posix.dirname(file.path);
    for (const specifier of importSpecifiers(file, true)) {
      if (!specifier.startsWith('.')) continue;
      const target = posix.join(from, specifier);
      if (seen.has(target)) continue;
      seen.add(target);
      const next = read(target);
      if (next === null) continue;
      found.push(next);
      queue.push(next);
    }
  }
  return found;
}

function hasDefaultExport(file: SourceText): boolean {
  const parsed = parseSync(file.path, file.text);
  return parsed.module.staticExports.some(({ entries }) =>
    entries.some((entry) => !entry.isType && entry.exportName.kind === 'Default'),
  );
}

function isLoadProperty(key: { readonly type: string; readonly name?: unknown; readonly value?: unknown }): boolean {
  return (key.type === 'Identifier' && key.name === 'load') || (key.type === 'Literal' && key.value === 'load');
}

function loadSpecifiers(file: SourceText): string[] {
  const parsed = parseSync(file.path, file.text);
  const found: string[] = [];
  let inLoad = 0;
  new Visitor({
    Property(node) {
      if (isLoadProperty(node.key)) inLoad += 1;
    },
    'Property:exit'(node) {
      if (isLoadProperty(node.key)) inLoad -= 1;
    },
    ImportExpression(expr) {
      if (inLoad > 0 && expr.source.type === 'Literal' && typeof expr.source.value === 'string') {
        found.push(expr.source.value);
      }
    },
  }).visit(parsed.program);
  return found;
}

/** Verifies every dynamic import inside activity.ts's load() resolves to a file with a default export. */
export function checkActivityLoad(
  id: string,
  activityFile: SourceText,
  readSource: (path: string) => SourceText | null,
): string[] {
  const specifiers = loadSpecifiers(activityFile);
  if (specifiers.length === 0) return [`${id}: activity.ts load() must dynamically import its component.`];
  const from = posix.dirname(activityFile.path);
  const problems: string[] = [];
  for (const specifier of specifiers) {
    const base = posix.join(from, specifier);
    const candidates = /\.[a-z]+$/i.test(base) ? [base] : [`${base}.tsx`, `${base}.ts`];
    const target = candidates.map(readSource).find((file) => file !== null) ?? null;
    if (target === null) {
      problems.push(`${id}: activity.ts load() target "${specifier}" does not exist.`);
    } else if (!hasDefaultExport(target)) {
      problems.push(`${id}: activity.ts load() target "${specifier}" has no default export.`);
    }
  }
  return problems;
}

/** Compares a sequence's explicit step ids with the step files on disk. */
export function stepFilesMismatch(
  stepIds: readonly string[],
  fileNames: readonly string[],
): { missingFromList: string[]; missingFile: string[] } {
  return {
    missingFromList: fileNames.filter((name) => !stepIds.includes(name)).toSorted(),
    missingFile: stepIds.filter((id) => !fileNames.includes(id)).toSorted(),
  };
}

/** Same inputs, same level: a generator that reads the clock or Math.random fails this. */
function levelIsPure(definition: ActivityDefinition): boolean {
  const seeds = [0, 1, 4_294_967_295];
  const calls: (() => unknown)[] = [];
  for (const band of definition.bands) {
    for (const seed of seeds) {
      if (definition.kind === 'rounds') {
        const range = definition.difficulty[band];
        if (range === undefined) continue;
        const contentBand = asContentBand(band);
        const lookBand = asLookBand(band);
        calls.push(() => definition.generateLevel(seed, range.min, contentBand, lookBand));
        calls.push(() => definition.generateLevel(seed, range.max, contentBand, lookBand));
        if (range.past !== undefined) {
          for (let level = range.max + 1; level <= range.past; level += 1) {
            calls.push(() => definition.generateLevel(seed, level, contentBand, lookBand));
          }
        }
      } else if (definition.kind === 'sequence') {
        const contentBand = asContentBand(band);
        const lookBand = asLookBand(band);
        calls.push(() => definition.generateLevel(seed, 0, contentBand, lookBand));
        calls.push(() => definition.generateLevel(seed, definition.steps.length - 1, contentBand, lookBand));
      } else {
        calls.push(() => definition.generateLevel(seed, asContentBand(band), asLookBand(band)));
      }
    }
  }
  return calls.every((call) => JSON.stringify(call()) === JSON.stringify(call()));
}

/** Every problem with one activity, each naming the rule it breaks. An empty list passes. */
export function checkActivity(facts: ActivityFacts): string[] {
  const { definition } = facts;
  const id = definition.id;
  const problems: string[] = [];
  const directory = posix.dirname(facts.modulePath);

  if (posix.basename(directory) !== id) {
    problems.push(`${id}: the id must match its directory name, ${directory}.`);
  }
  if (!facts.modulePath.includes(`/src/features/${definition.area}/`)) {
    problems.push(`${id}: an activity of area ${definition.area} lives under src/features/${definition.area}/.`);
  }
  if (facts.e2eSpec === null) problems.push(`${id}: e2e/activities/${id}.spec.ts is missing.`);
  const components = facts.sources.filter((file) => file.path.endsWith('Activity.tsx'));
  if (components.length === 0) {
    problems.push(`${id}: the component file <Name>Activity.tsx is missing.`);
  }
  if (!facts.hasLevelTest) problems.push(`${id}: level.test.ts is missing.`);
  if (definition.inputs.includes('drag')) {
    if (
      components.length > 0 &&
      !components.some(callsUseCarry) &&
      !importedSources(components, facts.readSource).some(callsUseCarry)
    ) {
      problems.push(`${id}: an activity with drag in inputs must move things with useCarry.`);
    }
    if (facts.e2eSpec !== null && !hasPlacementTest(id, facts.e2eSpec, facts.listedSpecs)) {
      problems.push(
        `${id}: an activity with drag in inputs needs a runnable "click to place" test tagged @click-to-place with an assertion.`,
      );
    }
  }
  const plainFiles = facts.sources.filter((file) =>
    ['activity.ts', 'level.ts', 'strings.ts'].includes(posix.basename(file.path)),
  );
  const plainFilePaths = new Set(plainFiles.map((file) => file.path));
  const readPlainDependency = (target: string): SourceText | null =>
    facts.sources.find((source) => source.path === target) ?? facts.readSource(target);
  for (const file of [...plainFiles, ...importedSources(plainFiles, readPlainDependency)]) {
    const label = plainFilePaths.has(file.path) ? posix.basename(file.path) : file.path;
    for (const specifier of importSpecifiers(file)) {
      const forbidden = FORBIDDEN_IN_PLAIN_FILES.find((rule) => rule.pattern.test(specifier));
      if (forbidden !== undefined) problems.push(`${id}: ${label} imports ${forbidden.what} ("${specifier}").`);
    }
  }
  if ('art' in definition.icon && !facts.artExists(definition.icon.art)) {
    problems.push(`${id}: icon art "${definition.icon.art}" is not in assets/art/activities/.`);
  }
  if (definition.kind === 'sequence' && definition.stepsDirectory !== null) {
    const { missingFromList, missingFile } = stepFilesMismatch(
      definition.steps.map((step) => step.id),
      facts.stepFiles ?? [],
    );
    if (missingFromList.length > 0) {
      problems.push(
        `${id}: step files not in steps: ${missingFromList.join(', ')}. Import and list them in activity.ts.`,
      );
    }
    if (missingFile.length > 0)
      problems.push(`${id}: steps with no file in ${definition.stepsDirectory}: ${missingFile.join(', ')}.`);
  }
  if (!levelIsPure(definition))
    problems.push(`${id}: generateLevel gave two levels for the same seed. It must be pure.`);
  return problems;
}

/** What every activity's spec calls, whatever else it tests. */
const SPEC_CALLS: readonly { readonly what: string; readonly names: readonly string[] }[] = [
  { what: 'checks accessibility with expectAccessible', names: ['expectAccessible'] },
  { what: 'saves a review screenshot', names: ['saveBandScreenshot', 'saveReviewScreenshot', 'saveScreen'] },
  {
    what: 'checks what was spoken with expectInstructionSpoken or spokenIds',
    names: ['expectInstructionSpoken', 'spokenIds'],
  },
];

/** Ways a spec proves a round finished: what the shell, the voice, or the next round shows. */
const ROUND_DONE =
  /'data-resting', 'true'|'data-answer', 'true'|data-choice="next"|feedback\.(youDidIt|allDone|thatsIt)\b|\b(secondLevel|expectRoundShows|savedFurthestStep)\(|roundSeed\(\w+, 1\)/;

/** A file's text without its comments, and the name of every function it calls. */
function codeAndCalls(file: SourceText): { code: string; calls: Set<string> } {
  const parsed = parseSync(file.path, file.text);
  let code = file.text;
  for (const comment of parsed.comments.toSorted((a, b) => b.start - a.start)) {
    code = code.slice(0, comment.start) + code.slice(comment.end);
  }
  const calls = new Set<string>();
  new Visitor({
    CallExpression({ callee }) {
      if (callee.type === 'Identifier') calls.add(callee.name);
      else if (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
        calls.add(callee.property.name);
      }
    },
  }).visit(parsed.program);
  return { code, calls };
}

export interface HollowFacts {
  readonly definition: ActivityDefinition;
  /** The activity's own component files. */
  readonly components: readonly SourceText[];
  readonly readSource: (path: string) => SourceText | null;
  readonly e2eSpec: string;
}

/**
 * Catches an activity that looks complete and is not: a spec that skips the accessibility,
 * screenshot, or speech check, or never finishes a round, and a component no child can finish.
 */
export function checkNotHollow({ definition, components, readSource, e2eSpec }: HollowFacts): string[] {
  const { id } = definition;
  const spec = codeAndCalls({ path: `e2e/activities/${id}.spec.ts`, text: e2eSpec });
  const problems = SPEC_CALLS.filter(({ names }) => !names.some((name) => spec.calls.has(name))).map(
    ({ what }) => `${id}: its end-to-end spec never ${what}.`,
  );
  // Free play has no rounds to finish.
  if (definition.kind === 'free') return problems;
  if (!ROUND_DONE.test(spec.code)) problems.push(`${id}: its end-to-end spec never finishes a round and checks it.`);
  const sources = [...components, ...importedSources(components, readSource)];
  if (!sources.some((file) => codeAndCalls(file).calls.has('roundComplete'))) {
    problems.push(`${id}: nothing in its component calls kit.roundComplete, so a child can never finish a round.`);
  }
  return problems;
}

/** Handlers for double-click and right-click. */
const TAUGHT_POINTER = [/\bonDoubleClick\b/, /\bonContextMenu\b/, /['"`]dblclick['"`]/, /['"`]contextmenu['"`]/];
/** Guard files that suppress accidental double-clicks instead of teaching them. */
const POINTER_GUARD_FILES = ['src/app/theme/extraClicks.ts'];

/**
 * Files outside the allowed activities that handle double-click or right-click. Tests are
 * skipped: they may fire those events to prove something does not react.
 */
export function findTaughtPointerHandlers(files: readonly SourceText[]): string[] {
  return files
    .filter((file) => !/\.test\.tsx?$/.test(file.path))
    .filter((file) => !POINTER_GUARD_FILES.includes(file.path))
    .filter((file) => !POINTER_TEACHING_ACTIVITIES.some((id) => file.path.includes(`/activities/${id}/`)))
    .filter((file) => TAUGHT_POINTER.some((pattern) => pattern.test(file.text)))
    .map((file) => file.path);
}

/**
 * Checks every activity's `follows` list:
 * - every referenced activity id exists
 * - the `follows` graph has no cycles
 * - no activity follows one separated by more than one age band
 */
export function checkActivityFollows(
  activities: readonly Pick<ActivityDefinition, 'id' | 'bands' | 'follows'>[],
): string[] {
  const byId = new Map(activities.map((activity) => [activity.id, activity]));
  const problems: string[] = [];

  for (const activity of activities) {
    if (activity.follows === undefined) continue;
    const minIndex = BANDS.indexOf(activity.bands[0] ?? BANDS[0]);
    const maxIndex = BANDS.indexOf(activity.bands.at(-1) ?? BANDS[0]);
    for (const targetId of activity.follows) {
      const target = byId.get(targetId);
      if (target === undefined) {
        problems.push(`${activity.id}: follows unknown activity "${targetId}".`);
        continue;
      }
      const targetMin = BANDS.indexOf(target.bands[0] ?? BANDS[0]);
      const targetMax = BANDS.indexOf(target.bands.at(-1) ?? BANDS[0]);
      if (minIndex - targetMax > 1 || targetMin - maxIndex > 1) {
        problems.push(
          `${activity.id}: follows "${targetId}", which is more than one band away (${activity.bands.join(', ')} vs ${target.bands.join(', ')}).`,
        );
      }
    }
  }

  const state = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];
  const reportedCycles = new Set<string>();

  function visit(id: string): void {
    const current = state.get(id);
    if (current === 'visited') return;
    if (current === 'visiting') {
      const start = stack.indexOf(id);
      const cycle = [...stack.slice(start), id];
      const key = cycle.slice(0, -1).toSorted().join(',');
      if (!reportedCycles.has(key)) {
        reportedCycles.add(key);
        problems.push(`follows cycle: ${cycle.join(' -> ')}.`);
      }
      return;
    }
    state.set(id, 'visiting');
    stack.push(id);
    const activity = byId.get(id);
    for (const targetId of activity?.follows ?? []) {
      if (byId.has(targetId)) visit(targetId);
    }
    stack.pop();
    state.set(id, 'visited');
  }

  for (const activity of activities) visit(activity.id);
  return problems;
}

/** Spec files in e2e/activities/ whose name matches no activity id. */
export function orphanSpecs(specNames: readonly string[], activityIds: readonly string[]): string[] {
  return specNames.filter((name) => !activityIds.includes(name.replace(/\.spec\.ts$/, ''))).toSorted();
}
