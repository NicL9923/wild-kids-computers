import { cp, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import packageJson from '../../package.json' with { type: 'json' };
import { createFileStore } from '../../electron/main/fileStore.ts';
import type { DocumentName } from '../../src/core/platform/names.ts';
import { requireDocumentName } from '../../src/core/platform/validation.ts';
import { loadDocument, saveDocument } from '../../src/core/storage/document.ts';
import { progressDocument, settingsDocument, type Settings } from '../../src/core/storage/schemas.ts';
import { specFor } from '../../src/platform/testing/savedDocuments.ts';

/**
 * Writes the saved data folder of the version in package.json, by letting today's code open the
 * folder of the release before it, save every document again, and add what is new in this version.
 * It refuses to touch a folder that exists. Run it once, after raising the version:
 *
 *   npx vitest run --config tools/tasks/vitest.config.ts tools/tasks/writeSavedData.task.ts
 *
 * For the next release, replace the "new in" part below with what that version adds.
 */
const FIXTURES = path.resolve(import.meta.dirname, '../../src/core/storage/fixtures');
const SAVED_AT = 1_798_300_000_000;

function newestFirst(a: string, b: string): number {
  return b.localeCompare(a, 'en', { numeric: true });
}

const merge =
  (extra: object) =>
  (value: unknown): Record<string, unknown> => ({
    ...(typeof value === 'object' && value !== null ? value : {}),
    ...extra,
  });

it('writes the saved data of this version', async () => {
  const version = process.env.WKC_FIXTURE_VERSION ?? packageJson.version;
  const target = path.join(FIXTURES, version);
  expect(existsSync(target), 'Never edit a released folder.').toBe(false);
  const [before = ''] = (await readdir(FIXTURES, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted(newestFirst);
  await mkdir(target);
  await cp(path.join(FIXTURES, before), target, { recursive: true });

  let ids = 0;
  const store = createFileStore(target, {
    now: () => SAVED_AT,
    newId: () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`,
  });
  const resave = async (name: DocumentName, edit: (value: unknown) => unknown = (value) => value) => {
    const spec = specFor(name);
    const loaded = await loadDocument(store.documents, name, spec);
    expect(['loaded', 'migrated', 'missing'], name).toContain(loaded.status);
    await saveDocument(store.documents, name, spec, spec.schema.parse(edit(loaded.value)));
  };
  const files = (await readdir(target, { recursive: true })).filter(
    (file) => file.endsWith('.json') && !file.includes(`${path.sep}works${path.sep}`) && !file.includes('/works/'),
  );
  for (const file of files) await resave(requireDocumentName(file.split(path.sep).join('/').slice(0, -'.json'.length)));

  // New in settings v5 and progress v3: per-subject reach, module hiding, found games, opened
  // restricted lessons, firstShelf, per-round lookBand, lastStepSolved, grownFrom, and missed
  // questions with miss day and clean days.
  await resave(
    'profile/kid-fox/settings',
    merge({
      reach: { ...settingsDocument.defaults().reach, numbers: 'ahead' },
      hiddenModules: { places: ['paint-studio'], groups: ['our-world'], topics: ['space'] },
      foundActivities: ['sight-words'],
      openedRestricted: ['anatomy-changes-band-9-12'],
      firstShelf: true,
    } satisfies Partial<Settings>),
  );
  await resave('profile/kid-fox/progress', (current) => {
    const progress = progressDocument.schema.parse(current);
    return {
      ...progress,
      activities: {
        ...progress.activities,
        'add-and-subtract': {
          difficulty: 5,
          grownFrom: 'band-3-5',
          hadCleanRound: true,
          recentRounds: [{ mistakes: 0, hintsUsed: 0, at: SAVED_AT, level: 4, choices: 4, lookBand: 'band-3-5' }],
          daysPracticed: ['2026-12-21', '2026-12-22'],
          missed: [{ key: 'add 2 3', missedOn: '2026-12-21', cleanDays: ['2026-12-22'] }],
        },
        'robot-first-steps': {
          recentRounds: [],
          daysPracticed: ['2026-12-22'],
          furthestStep: 9,
          lastStepSolved: ['band-3-5'],
        },
      },
    };
  });
});
