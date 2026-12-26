// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BridgeError, type ExportedPicture, type ExportResult } from '../../core/platform/bridge.ts';
import type { ShellHarness } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';
import { FOX, openCorner, openTab, region } from './testing/openCorner.tsx';

afterEach(cleanup);

const bytes = (seed: number) => new Uint8Array([seed, 2, 3]);

async function savePictures(harness: ShellHarness, ...ids: string[]): Promise<void> {
  for (const [index, id] of ids.entries()) {
    await harness.fake.bridge.pictures.save(FOX.id, { id, png: bytes(index), thumbnail: bytes(index) });
  }
}

/** The corner on the pictures page, with these pictures saved before it was opened. */
async function openPictures(prepare: (harness: ShellHarness) => Promise<void>): Promise<ShellHarness> {
  const harness = await openCorner();
  await prepare(harness);
  openTab('pictures');
  return harness;
}

const saved = () => region(strings.childPictures);
const deleted = () => region(strings.deletedTitle);
const buttonFor = (name: { text: string }) => new RegExp(`^${name.text}:`);

describe('a child’s pictures in the parent corner', () => {
  it('saves and prints one picture, even while its thumbnail is still loading', async () => {
    const exported: string[] = [];
    let printed = 0;
    const thumbnail = Promise.withResolvers<Uint8Array>();
    await openPictures(async (harness) => {
      await savePictures(harness, 'one');
      const read = harness.fake.bridge.pictures.read.bind(harness.fake.bridge.pictures);
      harness.fake.bridge.pictures.read = (profileId, id, file) =>
        file === 'thumbnail' ? thumbnail.promise : read(profileId, id, file);
      harness.fake.bridge.output.exportPicture = async (_png, stem) => {
        exported.push(stem);
        return 'saved';
      };
      harness.fake.bridge.output.printPicture = async () => {
        printed += 1;
        return 'printed';
      };
    });
    fireEvent.click(await saved().findByRole('button', { name: buttonFor(strings.savePicture) }));
    await saved().findByText(strings.pictureSaved.text);
    expect(exported).toHaveLength(1);
    fireEvent.click(saved().getByRole('button', { name: buttonFor(strings.printPicture) }));
    await saved().findByText(strings.picturePrinted.text);
    expect(printed).toBe(1);
    thumbnail.resolve(bytes(0));
  });

  it('hands every picture over at once, and says which way that ended', async () => {
    const batches: (readonly ExportedPicture[])[] = [];
    let answer: ExportResult | BridgeError = 'cancelled';
    await openPictures(async (harness) => {
      await savePictures(harness, 'one', 'two');
      harness.fake.bridge.output.exportPictures = async (pictures) => {
        batches.push(pictures);
        if (answer instanceof BridgeError) throw answer;
        return answer;
      };
    });
    const saveAll = await saved().findByRole('button', { name: strings.saveAllPictures.text });
    const pressAndWait = async (line: { text: string }) => {
      await waitFor(() => expect(saveAll).toHaveProperty('disabled', false));
      fireEvent.click(saveAll);
      await saved().findByText(line.text);
    };

    await pressAndWait(strings.saveCancelled);
    expect(saved().queryByText(strings.picturesAllSaved.text)).toBeNull();
    answer = 'saved';
    await pressAndWait(strings.picturesAllSaved);
    answer = new BridgeError('storage-full', 'full');
    await pressAndWait(strings.picturesSaveFull);
    answer = new BridgeError('too-large', 'large');
    await pressAndWait(strings.picturesTooLarge);

    expect(batches).toHaveLength(4);
    expect(batches[0]).toHaveLength(2);
    expect(new Set(batches[0]?.map((picture) => picture.png[0]))).toEqual(new Set([0, 1]));
  });

  it('shows what was deleted with how long it stays, brings it back, and offers no way to delete', async () => {
    const day = new Date(2026, 10, 2, 12).getTime();
    const harness = await openCorner({ now: () => day });
    await savePictures(harness, 'kept', 'gone', 'undoable');
    await harness.fake.bridge.pictures.trash(FOX.id, 'gone');
    await harness.fake.bridge.pictures.purge(FOX.id, 'gone');
    await harness.fake.bridge.pictures.trash(FOX.id, 'undoable');
    openTab('pictures');

    await waitFor(() => expect(deleted().getAllByRole('listitem')).toHaveLength(2));
    const rows = deleted().getAllByRole('listitem');
    expect(rows[0]?.textContent).toContain(strings.justDeleted.text);
    expect(rows[1]?.textContent).toContain(`${strings.removedOn.text} Nov 2, 2026`);
    expect(rows[1]?.textContent).toContain(`${strings.keptUntil.text} Dec 2, 2026`);
    expect(
      deleted()
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([strings.bringBack.text, strings.bringBack.text]);

    fireEvent.click(deleted().getAllByRole('button', { name: buttonFor(strings.bringBack) })[1] ?? document.body);
    await deleted().findByText(strings.broughtBack.text);
    expect(harness.fake.pictureIds(FOX.id, 'gallery').toSorted()).toEqual(['gone', 'kept']);
    // The gallery above lists it again without leaving the page.
    await waitFor(() => expect(saved().getAllByRole('listitem')).toHaveLength(2));
    expect(deleted().getAllByRole('listitem')).toHaveLength(1);
  });

  it('says so when a picture cannot be brought back, and keeps it listed', async () => {
    const harness = await openPictures(async (opened) => {
      await savePictures(opened, 'gone');
      await opened.fake.bridge.pictures.trash(FOX.id, 'gone');
      opened.fake.bridge.pictures.restore = async () => {
        throw new BridgeError('io', 'no');
      };
    });
    fireEvent.click(await deleted().findByRole('button', { name: buttonFor(strings.bringBack) }));
    await deleted().findByText(strings.bringBackProblem.text);
    expect(deleted().getAllByRole('listitem')).toHaveLength(1);
    expect(harness.fake.pictureIds(FOX.id, 'trash')).toEqual(['gone']);
  });

  it('lists saved moving pictures and restores recently deleted ones', async () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
    const day = new Date(2026, 10, 2, 12).getTime();
    const harness = await openCorner({ now: () => day });
    const data = JSON.stringify({ version: 1, kind: 'movie', speed: 'medium', frames: ['f1'] });
    await harness.fake.bridge.works.save(FOX.id, 'movie', {
      id: 'movie-saved',
      data,
      thumbnail: png,
      putAssets: { f1: png },
    });
    await harness.fake.bridge.works.save(FOX.id, 'movie', {
      id: 'movie-gone',
      data,
      thumbnail: png,
      putAssets: { f1: png },
    });
    await harness.fake.bridge.works.trash(FOX.id, 'movie', 'movie-gone');
    await harness.fake.bridge.works.purge(FOX.id, 'movie', 'movie-gone');
    await harness.fake.bridge.works.save(FOX.id, 'book', {
      id: 'book-saved',
      data: JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Fox tale',
        author: 'Sam',
        pages: [{ id: 'p1', pictureAsset: null, text: 'Hello' }],
      }),
      thumbnail: png,
    });
    await harness.fake.bridge.works.save(FOX.id, 'sticker-scene', {
      id: 'scene-saved',
      data: JSON.stringify({
        version: 1,
        kind: 'sticker-scene',
        background: { kind: 'preset', id: 'meadow' },
        stickers: [],
      }),
      thumbnail: png,
    });
    openTab('pictures');

    await waitFor(() => expect(screen.getByRole('region', { name: strings.savedWorksTitle.text })).toBeTruthy());
    const worksRegion = region(strings.savedWorksTitle);
    await waitFor(() => expect(worksRegion.getAllByRole('listitem')).toHaveLength(3));
    expect(worksRegion.getByText(strings['work-movie'].text)).toBeTruthy();
    expect(worksRegion.getByText(strings['work-book'].text)).toBeTruthy();
    expect(worksRegion.getByText(strings['work-sticker-scene'].text)).toBeTruthy();

    await waitFor(() => expect(deleted().getAllByRole('listitem')).toHaveLength(1));
    fireEvent.click(deleted().getByRole('button', { name: buttonFor(strings.bringBack) }));
    await deleted().findByText(strings.workBroughtBack.text);
    await waitFor(() => expect(worksRegion.getAllByRole('listitem')).toHaveLength(4));
  });

  it('keeps loaded work kinds visible with an error and retry when one kind fails', async () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
    const harness = await openCorner();
    await harness.fake.bridge.works.save(FOX.id, 'book', {
      id: 'book-ok',
      data: JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Fox tale',
        author: 'Sam',
        pages: [{ id: 'p1', pictureAsset: null, text: 'Hello' }],
      }),
      thumbnail: png,
    });
    await harness.fake.bridge.works.save(FOX.id, 'movie', {
      id: 'movie-later',
      data: JSON.stringify({ version: 1, kind: 'movie', speed: 'medium', frames: ['f1'] }),
      thumbnail: png,
      putAssets: { f1: png },
    });
    const realList = harness.fake.bridge.works.list.bind(harness.fake.bridge.works);
    let failMovies = true;
    harness.fake.bridge.works.list = async (profileId, kind, place) => {
      if (kind === 'movie' && place === 'saved' && failMovies) {
        throw new BridgeError('io', 'movie list failed');
      }
      return realList(profileId, kind, place);
    };
    openTab('pictures');

    await waitFor(() => expect(screen.getByRole('region', { name: strings.savedWorksTitle.text })).toBeTruthy());
    const worksRegion = region(strings.savedWorksTitle);
    await waitFor(() => expect(worksRegion.getByText(strings['work-book'].text)).toBeTruthy());
    expect(worksRegion.getByRole('alert').textContent).toContain(strings['work-movie'].text);

    failMovies = false;
    fireEvent.click(worksRegion.getByRole('button', { name: strings.tryAgain.text }));
    await waitFor(() => expect(worksRegion.getAllByRole('listitem')).toHaveLength(2));
    expect(worksRegion.queryByRole('alert')).toBeNull();
  });
});
