import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { promisify } from 'node:util';
import { beforeAll, describe, expect, it } from 'vitest';
import { AREAS, defineActivity } from '../core/activityKit/defineActivity.ts';
import { isActivityVisible, resolveActivityVisibility, visibleActivitiesFor } from '../core/activityKit/visibility.ts';
import { asContentBand, asLookBand, BANDS, isBandAtLeast } from '../core/bands.ts';
import { defineStrings } from '../core/strings/defineStrings.ts';
import { findFinishLineProblems, FINISH_LINES } from '../activityShell/finishLines.ts';
import { activitiesFor, activityById, allActivityModules, collectActivities } from './activities.ts';
import { activityArtIds } from './activityArt.ts';
import { allStrings, spokenStrings } from './strings.ts';
import {
  checkActivity,
  checkActivityFollows,
  checkActivityLoad,
  checkNotHollow,
  findTaughtPointerHandlers,
  orphanSpecs,
  type SourceText,
} from './testing/activityChecks.ts';
import { collectSpecs, type ListedSpec } from './testing/clickToPlace.ts';

/**
 * The registry test: every activity passes the hard rule checks in testing/activityChecks.ts.
 * activityChecks.test.ts proves each check fails on a bad fixture.
 */

const root = process.cwd();
const specDir = path.join(root, 'e2e', 'activities');

/** A source file by its path from the repository root, or null for anything that is not one. */
function readSource(relative: string): SourceText | null {
  if (!/\.(ts|tsx)$/.test(relative) || /\.test\.tsx?$/.test(relative)) return null;
  const file = path.join(root, relative);
  return existsSync(file) ? { path: relative, text: readFileSync(file, 'utf8') } : null;
}

function readTree(dir: string): SourceText[] {
  return readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => {
      const relative = path.posix.join(dir, file.split(path.sep).join('/'));
      return { path: relative, text: readFileSync(path.join(root, relative), 'utf8') };
    });
}

describe('every activity', () => {
  let listedSpecs: ListedSpec[];
  beforeAll(async () => {
    const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
    const { stdout } = await promisify(execFile)(process.execPath, [
      cli,
      'test',
      '--list',
      '--project=electron',
      ...allActivityModules
        .filter(({ definition }) => definition.inputs.includes('drag'))
        .map(({ definition }) => `e2e/activities/${definition.id}.spec.ts`),
      '--pass-with-no-tests',
      '--grep=@click-to-place',
      '--reporter=json',
    ]);
    listedSpecs = collectSpecs(JSON.parse(stdout));
  });

  it('is found', () => {
    expect(allActivityModules.map((module) => module.definition.id)).toEqual(
      expect.arrayContaining(['pop-the-seed-pods', 'count-the-flowers']),
    );
  });

  it.each(allActivityModules.map((module) => [module.definition.id, module] as const))(
    '%s passes the hard rule checks',
    (_id, module) => {
      const directory = path.posix.dirname(module.path).slice(1);
      const files = readTree(directory);
      const { definition } = module;
      const specPath = path.join(specDir, `${definition.id}.spec.ts`);
      const stepsDirectory =
        definition.kind === 'sequence' && definition.stepsDirectory !== null
          ? path.join(root, directory, definition.stepsDirectory)
          : null;
      const sources = files.filter((file) => !/\.test\.tsx?$/.test(file.path));
      const problems = checkActivity({
        modulePath: module.path,
        definition,
        sources,
        readSource,
        listedSpecs,
        hasLevelTest: files.some((file) => file.path === `${directory}/level.test.ts`),
        e2eSpec: existsSync(specPath) ? readFileSync(specPath, 'utf8') : null,
        stepFiles:
          stepsDirectory === null
            ? null
            : readdirSync(stepsDirectory)
                .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
                .map((name) => name.slice(0, -'.ts'.length)),
        artExists: (reference) => activityArtIds.includes(reference),
      });
      expect(problems).toEqual([]);
    },
  );

  it('is not hollow: its spec checks what matters, and a round can be finished', () => {
    const problems = allActivityModules.flatMap(({ path: modulePath, definition }) => {
      const directory = path.posix.dirname(modulePath).slice(1);
      const specPath = path.join(specDir, `${definition.id}.spec.ts`);
      return checkNotHollow({
        definition,
        components: readTree(directory).filter((file) => file.path.endsWith('Activity.tsx')),
        readSource,
        e2eSpec: existsSync(specPath) ? readFileSync(specPath, 'utf8') : '',
      });
    });
    expect(problems).toEqual([]);
  });

  it('has an end-to-end spec for every spec file, and no spec without an activity', () => {
    const specs = readdirSync(specDir).filter((name) => name.endsWith('.spec.ts'));
    expect(
      orphanSpecs(
        specs,
        allActivityModules.map((module) => module.definition.id),
      ),
    ).toEqual([]);
  });

  it('registers its title, goal, and instruction in the string registry', () => {
    const allById = new Map(allStrings.map((handle) => [handle.id, handle]));
    const spokenById = new Map(spokenStrings.map((handle) => [handle.id, handle]));
    const missing: string[] = [];
    for (const { definition } of allActivityModules) {
      for (const [label, handle] of [
        ['title', definition.title],
        ['goal', definition.goal],
      ] as const) {
        const registered = allById.get(handle.id);
        if (registered === undefined || registered.text !== handle.text) {
          missing.push(`${definition.id}: ${label} (${handle.id}) is not in allStrings`);
        }
      }
      for (const [label, handle] of [
        ['instruction', definition.instruction],
        ...(definition.finishLine === undefined ? [] : ([['finishLine', definition.finishLine]] as const)),
        ...(definition.togetherLine === undefined ? [] : ([['togetherLine', definition.togetherLine]] as const)),
      ] as const) {
        if (allById.get(handle.id)?.text !== handle.text) {
          missing.push(`${definition.id}: ${label} (${handle.id}) is not in allStrings`);
        }
        if (!spokenById.has(handle.id)) {
          missing.push(`${definition.id}: ${label} (${handle.id}) is not in spokenStrings`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('has a spoken finish line on its definition or in src/features/<area>/finish/strings.ts', () => {
    const problems = findFinishLineProblems(
      allActivityModules.map((module) => module.definition),
      FINISH_LINES,
    );
    expect(problems).toEqual([]);
  });

  it('has valid follows links with no cycles or multi-band jumps', () => {
    const problems = checkActivityFollows(allActivityModules.map((module) => module.definition));
    expect(problems).toEqual([]);
  });

  it('declares scales: "per-band" on every multi-band rounds activity whose shared levels differ by content band', () => {
    const seeds = Array.from({ length: 12 }, (_, index) => index * 97 + 1);
    const undeclared: string[] = [];
    for (const { definition } of allActivityModules) {
      if (definition.kind !== 'rounds' || definition.scales === 'per-band' || definition.bands.length < 2) continue;
      for (let i = 0; i < definition.bands.length - 1; i += 1) {
        const lower = definition.bands[i];
        const higher = definition.bands[i + 1];
        if (lower === undefined || higher === undefined) continue;
        const lowRange = definition.difficulty[lower];
        const highRange = definition.difficulty[higher];
        if (lowRange === undefined || highRange === undefined) continue;
        const sharedMin = Math.max(lowRange.min, highRange.min);
        const sharedMax = Math.min(lowRange.max, highRange.max);
        for (let level = sharedMin; level <= sharedMax; level += 1) {
          for (const seed of seeds) {
            const a = JSON.stringify(definition.generateLevel(seed, level, asContentBand(lower), asLookBand(lower)));
            const b = JSON.stringify(definition.generateLevel(seed, level, asContentBand(higher), asLookBand(lower)));
            if (a !== b) {
              undeclared.push(
                `${definition.id} (${lower} vs ${higher} at level ${String(level)}, seed ${String(seed)})`,
              );
              break;
            }
          }
        }
      }
    }
    expect(undeclared).toEqual([]);
  });

  it('keeps every restricted activity unreachable from younger bands even if shown, found, or forced open', () => {
    const all = allActivityModules.map((module) => module.definition);
    const syntheticRestricted = defineActivity({
      id: 'restricted-fixture-check',
      area: 'early-learning',
      group: 'our-world',
      order: 9999,
      bands: ['band-9-12'],
      restrictedTo: 'band-9-12',
      goal: defineStrings('restricted-check', {
        title: { text: 'Restricted fixture' },
        goal: { text: 'Verifies age restriction.', silent: 'parent' },
        say: { text: 'Say it.' },
      }).goal,
      title: defineStrings('restricted-check-2', {
        title: { text: 'Restricted fixture' },
        goal: { text: 'Verifies age restriction.', silent: 'parent' },
        say: { text: 'Say it.' },
      }).title,
      icon: { emoji: 'owl' },
      inputs: ['click'],
      instruction: defineStrings('restricted-check-3', {
        title: { text: 'Restricted fixture' },
        goal: { text: 'Verifies age restriction.', silent: 'parent' },
        say: { text: 'Say it.' },
      }).say,
      kind: 'free',
      generateLevel: () => null,
      load: () => Promise.resolve({ default: () => null }),
    });
    const catalog = [...all, syntheticRestricted];
    for (const activity of catalog) {
      if (activity.restrictedTo === undefined) continue;
      for (const band of BANDS) {
        if (isBandAtLeast(band, activity.restrictedTo)) continue;
        const resolved = resolveActivityVisibility(catalog, band, {
          hiddenActivities: [],
          shownActivities: [activity.id],
          foundActivities: [activity.id],
        });
        expect(isActivityVisible(activity, resolved), `${activity.id} in ${band}`).toBe(false);
        expect(
          visibleActivitiesFor(catalog, activity.area, resolved).map((item) => item.id),
          `${activity.id} area in ${band}`,
        ).not.toContain(activity.id);
      }
    }
  });

  it('points every activity load() at an existing module with a default export', () => {
    const problems = allActivityModules.flatMap((module) => {
      const activityPath = module.path.replace(/^\//, '');
      const activityFile = readSource(activityPath);
      if (activityFile === null) return [`${module.definition.id}: activity.ts could not be read.`];
      return checkActivityLoad(module.definition.id, activityFile, readSource);
    });
    expect(problems).toEqual([]);
  });
});

describe('area screens', () => {
  // A child who cannot read finds a game by its picture, so no two games anywhere may share one.
  it('give every activity its own picture', () => {
    const byPicture = Map.groupBy(
      allActivityModules.map((module) => module.definition),
      (definition) => JSON.stringify(definition.icon),
    );
    const shared = [...byPicture]
      .filter(([, sharing]) => sharing.length > 1)
      .map(([picture, sharing]) => `${picture}: ${sharing.map((definition) => definition.id).join(', ')}`);
    expect(shared).toEqual([]);
  });

  it('give every activity in an area its own order number', () => {
    const shared: string[] = [];
    for (const area of AREAS) {
      const inArea = allActivityModules
        .map((module) => module.definition)
        .filter((definition) => definition.area === area);
      const byOrder = Map.groupBy(inArea, (definition) => definition.order);
      for (const [order, sharing] of byOrder) {
        if (sharing.length > 1) shared.push(`${area} order ${String(order)}: ${sharing.map((d) => d.id).join(', ')}`);
      }
    }
    expect(shared).toEqual([]);
  });
});

describe('double-click and right-click', () => {
  it('are handled only in the activities that teach them', () => {
    expect(findTaughtPointerHandlers(readTree('src'))).toEqual([]);
  });
});

describe('collectActivities', () => {
  const strings = defineStrings('registry-fixture', {
    title: { text: 'Fixture' },
    goal: { text: 'Goal.', silent: 'parent' },
    say: { text: 'Say it.' },
  });
  const fixture = defineActivity({
    id: 'fixture-game',
    area: 'early-learning',
    group: 'puzzles',
    order: 1,
    bands: ['band-3-5'],
    goal: strings.goal,
    title: strings.title,
    icon: { emoji: 'flower' },
    inputs: ['click'],
    instruction: strings.say,
    load: () => Promise.resolve({ default: () => null }),
    kind: 'free',
    generateLevel: () => null,
  });

  it('rejects two activities with one id, naming both files', () => {
    expect(() =>
      collectActivities({ '/a/activity.ts': { default: fixture }, '/b/activity.ts': { default: fixture } }),
    ).toThrow('Activity id "fixture-game" is used by /a/activity.ts and /b/activity.ts. Give one another id.');
  });

  it.each([
    ['no default export', {}],
    ['a plain object', { default: { id: 'x' } }],
  ])('rejects a module with %s', (_label, module) => {
    expect(() => collectActivities({ '/c/activity.ts': module })).toThrow(
      '/c/activity.ts must default-export the result of defineActivity(...).',
    );
  });
});

describe('lookups', () => {
  it('finds an activity by id and lists an area for a band in order', () => {
    expect(activityById('pop-the-seed-pods')?.area).toBe('computer-skills');
    expect(activityById('no-such-game')).toBeUndefined();
    expect(activitiesFor('early-learning', 'band-6-8').map((definition) => definition.id)).toContain(
      'count-the-flowers',
    );
    // Pop the seed pods serves only the youngest band.
    expect(activitiesFor('computer-skills', 'band-9-12').map((definition) => definition.id)).not.toContain(
      'pop-the-seed-pods',
    );
  });
});
