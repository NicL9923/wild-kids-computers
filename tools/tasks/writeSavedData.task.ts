import { cp, mkdir, readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import packageJson from '../../package.json' with { type: 'json' };
import { createFileStore } from '../../electron/main/fileStore.ts';
import type { DocumentName, WorkKind } from '../../src/core/platform/names.ts';
import { requireDocumentName } from '../../src/core/platform/validation.ts';
import { loadDocument, saveDocument } from '../../src/core/storage/document.ts';
import { activityStateDocument, type Settings } from '../../src/core/storage/schemas.ts';
import type { WorkDataByKind } from '../../src/core/storage/works.ts';
import choicePuzzle from '../../src/features/robot-painter/activities/robot-choices/puzzles/rockAndRed.ts';
import eventPuzzle from '../../src/features/robot-painter/activities/robot-events/puzzles/upAndAcross.ts';
import {
  emptyRobotWork,
  eventKeys,
  packEventTrigger,
  robotWorkSchema,
  type RobotWork,
} from '../../src/features/robot-painter/savedWork.ts';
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
  const target = path.join(FIXTURES, packageJson.version);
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
  const files = (await readdir(target, { recursive: true })).filter((file) => file.endsWith('.json'));
  for (const file of files) await resave(requireDocumentName(file.split(path.sep).join('/').slice(0, -'.json'.length)));

  // New in 0.5.0: Spanish, comfort settings, games a parent hid or opened, three robot games, and
  // movies, books, and sticker scenes.
  await resave('app', merge({ language: 'es' }));
  await resave(
    'profile/kid-fox/settings',
    merge({
      highContrast: true,
      pointerSize: 'biggest',
      ignoreExtraClicks: true,
      oneButtonPlay: true,
      oneButtonSpeed: 'slow',
      hiddenActivities: ['color-match'],
      shownActivities: ['big-sums'],
    } satisfies Partial<Settings>),
  );
  const robot = async (activityId: string, programs: RobotWork['programs']) => {
    const spec = activityStateDocument({ schema: robotWorkSchema, defaults: emptyRobotWork });
    const name = requireDocumentName(`profile/kid-owl/activity/${activityId}`);
    await saveDocument(store.documents, name, spec, { version: 1, state: { ...emptyRobotWork(), programs } });
  };
  const keys = eventKeys(eventPuzzle.id);
  await robot('robot-choices', { [choicePuzzle.id]: choicePuzzle.solution });
  await robot('robot-events', {
    [keys.robot]: packEventTrigger(eventPuzzle.solution.robot),
    [keys.second]: packEventTrigger(eventPuzzle.solution.second),
  });
  await robot('robot-new-pictures', { 'round:1:7': choicePuzzle.solution });

  const png = await readFile(path.join(target, 'profile/kid-fox/pictures/pic-sun.png'));
  const saveWork = async <K extends WorkKind>(kind: K, id: string, data: WorkDataByKind[K], assets: string[]) =>
    store.works.save('kid-fox', kind, {
      id,
      data: JSON.stringify(data),
      thumbnail: png,
      putAssets: Object.fromEntries(assets.map((asset) => [asset, png])),
      updatedAt: SAVED_AT,
    });
  for (const place of ['kept', 'trashed', 'deleted'] as const) {
    await saveWork('movie', `movie-${place}`, { version: 1, kind: 'movie', speed: 'fast', frames: ['f1', 'f2'] }, [
      'f1',
      'f2',
    ]);
    await saveWork(
      'book',
      `book-${place}`,
      {
        version: 1,
        kind: 'book',
        title: 'The big puddle',
        author: 'Robin',
        pages: [
          { id: 'p1', pictureAsset: 'a1', text: 'It rained.' },
          { id: 'p2', pictureAsset: null, text: 'We jumped!' },
        ],
      },
      ['a1'],
    );
    await saveWork(
      'sticker-scene',
      `scene-${place}`,
      {
        version: 1,
        kind: 'sticker-scene',
        background: { kind: 'picture', assetId: 'bg' },
        stickers: [{ id: 's1', emoji: 'fox', x: 0.25, y: 0.75, size: 1.5, rotation: -45 }],
      },
      ['bg'],
    );
    if (place === 'kept') continue;
    for (const [kind, id] of [
      ['movie', `movie-${place}`],
      ['book', `book-${place}`],
      ['sticker-scene', `scene-${place}`],
    ] as const) {
      await store.works.trash('kid-fox', kind, id);
      if (place === 'deleted') await store.works.purge('kid-fox', kind, id);
    }
  }
});
