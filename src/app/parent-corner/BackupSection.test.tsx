// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BridgeError, type ExportResult } from '../../core/platform/bridge.ts';
import { documentNames } from '../../core/platform/names.ts';
import { inspectBackup } from '../../core/storage/backup.ts';
import { MAX_PROFILES, settingsDocument, type Profile } from '../../core/storage/schemas.ts';
import { readZip, writeZip } from '../../core/storage/zip.ts';
import { renderShell, savedProfiles, type ShellHarness } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';
import { FOX, openCorner, openTab, OWL, region } from './testing/openCorner.tsx';

afterEach(cleanup);

const backup = () => region(strings.backup);
const press = (name: { text: string }) => fireEvent.click(backup().getByRole('button', { name: name.text }));
const dialog = () => within(screen.getByRole('dialog', { name: strings.restoreTitle.text }));
const alerts = () =>
  backup()
    .getAllByRole('alert')
    .map((alert) => alert.textContent)
    .join();

async function openFamily(options: Parameters<typeof openCorner>[0] = {}): Promise<ShellHarness> {
  const harness = await openCorner(options);
  openTab('family');
  return harness;
}

/** A real backup of a family of FOX and OWL, with one picture of FOX's. */
async function familyBackup(): Promise<Uint8Array> {
  const harness = await renderShell('/', { documents: savedProfiles([FOX, OWL], FOX.id) });
  await harness.fake.bridge.pictures.save(FOX.id, { id: 'p1', png: png(1), thumbnail: png(2) });
  const made = await harness.store.createBackup('1.0.0');
  harness.unmount();
  if (!made.ok) throw made.error;
  return made.value.bytes;
}

const VALID_PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4tYUBAARaAa+SVtFdAAAAAElFTkSuQmCC'),
  (ch) => ch.charCodeAt(0),
);
const png = (_tag: number) => VALID_PNG.slice();

/** The same file with its manifest rewritten. */
function rewritten(bytes: Uint8Array, change: (manifest: string) => string): Uint8Array {
  const files = readZip(bytes) ?? new Map<string, Uint8Array>();
  const manifest = files.get('manifest.json');
  if (manifest === undefined) throw new Error('No manifest.');
  files.set('manifest.json', new TextEncoder().encode(change(new TextDecoder().decode(manifest))));
  return writeZip(
    [...files].map(([name, data]) => ({ name, bytes: data })),
    0,
  );
}

describe('making a backup', () => {
  it('writes what is still queued first, and saves one file with every child', async () => {
    const saved: { bytes: Uint8Array; stem: string }[] = [];
    const harness = await openFamily();
    harness.fake.bridge.backup.save = async (bytes, stem) => {
      saved.push({ bytes, stem });
      return 'saved';
    };
    openTab('settings');
    harness.fake.holdWrites();
    fireEvent.click(screen.getByRole('radio', { name: strings['session-45'].text }));
    openTab('family');
    press(strings.makeBackup);
    await harness.fake.heldWritesReach(1);
    expect(saved).toEqual([]);
    harness.fake.resumeWrites();
    await backup().findByText(strings.backupSaved.text);

    const [file] = saved;
    expect(file?.stem).toMatch(/^Wild Kids backup \d{4}-\d{2}-\d{2}$/);
    expect((await inspectBackup(file?.bytes ?? new Uint8Array())).children.map((child) => child.profile.id)).toEqual([
      FOX.id,
      OWL.id,
    ]);
    const settings = readZip(file?.bytes ?? new Uint8Array())?.get(`children/${FOX.id}/settings.json`);
    expect(settingsDocument.schema.parse(JSON.parse(new TextDecoder().decode(settings))).sessionLengthMinutes).toBe(45);
  });

  it('says the file is not locked, and says plainly when saving was cancelled or could not happen', async () => {
    let answer: ExportResult | BridgeError = 'cancelled';
    const harness = await openFamily();
    harness.fake.bridge.backup.save = async () => {
      if (answer instanceof BridgeError) throw answer;
      return answer;
    };
    expect(backup().getByText(strings.backupPrivate.text)).toBeTruthy();

    press(strings.makeBackup);
    await backup().findByText(strings.saveCancelled.text);
    expect(backup().queryByText(strings.backupSaved.text)).toBeNull();

    for (const [error, line] of [
      [new BridgeError('storage-full', 'full'), strings.backupFull],
      [new BridgeError('too-large', 'large'), strings.backupTooLarge],
      [new BridgeError('io', 'no'), strings.backupProblem],
    ] as const) {
      answer = error;
      await waitFor(() =>
        expect(backup().getByRole('button', { name: strings.makeBackup.text })).toHaveProperty('disabled', false),
      );
      press(strings.makeBackup);
      await waitFor(() => expect(alerts()).toContain(line.text));
    }
  });
});

describe('restoring a backup', () => {
  it('opens the file chooser straight from the tap, says what is in the file, and only adds', async () => {
    const bytes = await familyBackup();
    const harness = await openFamily({ documents: savedProfiles([FOX], FOX.id) });
    let opened = 0;
    harness.fake.bridge.backup.open = () => {
      opened += 1;
      return Promise.resolve(bytes);
    };
    press(strings.restore);
    // A browser shows the chooser only while the tap is being handled.
    expect(opened).toBe(1);

    await screen.findByRole('dialog', { name: strings.restoreTitle.text });
    const children = dialog().getAllByRole('listitem');
    expect(children).toHaveLength(2);
    expect(children[0]?.textContent).toContain(`${strings.orphanCount.text} 1`);
    expect(children[1]?.textContent).toContain(OWL.name);
    // FOX is here already, so restoring makes a second one, and it says so first.
    expect(dialog().getByText(strings.restoreTwin.text)).toBeTruthy();
    expect(harness.store.getSnapshot().profiles).toHaveLength(1);

    fireEvent.click(dialog().getByRole('button', { name: strings.restoreAdd.text }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(backup().getByText(strings.restoreDone.text)).toBeTruthy();
    const profiles = harness.store.getSnapshot().profiles;
    expect(profiles).toHaveLength(3);
    expect(profiles[0]).toEqual(FOX);
    expect(new Set(profiles.map((profile) => profile.id)).size).toBe(3);
    expect(harness.store.getSnapshot().activeProfile?.id).toBe(FOX.id);
  });

  it('writes nothing when the adult cancels, either at the chooser or at the question', async () => {
    const bytes = await familyBackup();
    const harness = await openFamily({ documents: savedProfiles([FOX], FOX.id) });
    const chosen: (Uint8Array | null)[] = [null, bytes];
    harness.fake.bridge.backup.open = async () => chosen.shift() ?? null;

    press(strings.restore);
    await backup().findByText(strings.restoreCancelled.text);

    press(strings.restore);
    await screen.findByRole('dialog', { name: strings.restoreTitle.text });
    fireEvent.click(dialog().getByRole('button', { name: strings.cancel.text }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(harness.store.getSnapshot().profiles).toEqual([FOX]);
  });

  it('says why a wrong, damaged, newer, too large or unreadable file cannot be restored', async () => {
    const good = await familyBackup();
    const harness = await openFamily({ documents: savedProfiles([FOX], FOX.id) });
    const cases: readonly (readonly [() => Promise<Uint8Array>, { text: string }])[] = [
      [async () => new Uint8Array([1, 2, 3]), strings.restoreNotBackup],
      [async () => rewritten(good, (text) => text.replace(FOX.id, 'nobody')), strings.restoreDamaged],
      [async () => rewritten(good, (text) => text.replace('"version":2', '"version":99')), strings.restoreNewer],
      [async () => Promise.reject(new BridgeError('too-large', 'large')), strings.restoreTooLarge],
      [async () => Promise.reject(new BridgeError('io', 'no')), strings.restoreUnreadable],
    ];
    for (const [file, line] of cases) {
      harness.fake.bridge.backup.open = file;
      await waitFor(() =>
        expect(backup().getByRole('button', { name: strings.restore.text })).toHaveProperty('disabled', false),
      );
      press(strings.restore);
      await waitFor(() => expect(alerts()).toContain(line.text));
      expect(screen.queryByRole('dialog')).toBeNull();
    }
    expect(harness.store.getSnapshot().profiles).toEqual([FOX]);
  });

  it('will not offer to add children when there is no room, and says why', async () => {
    const bytes = await familyBackup();
    const full = Array.from({ length: MAX_PROFILES }, (_, index): Profile => ({ ...FOX, id: `kid-${String(index)}` }));
    const harness = await openFamily({ documents: savedProfiles(full, 'kid-0') });
    harness.fake.bridge.backup.open = async () => bytes;
    press(strings.restore);
    await screen.findByRole('dialog', { name: strings.restoreTitle.text });
    expect(dialog().getByText(strings.restoreNoRoom.text)).toBeTruthy();
    expect(dialog().getByRole('button', { name: strings.restoreAdd.text })).toHaveProperty('disabled', true);
  });

  it('keeps the children already added when storage fills part way, and says what happened', async () => {
    const bytes = await familyBackup();
    const harness = await openFamily({ documents: savedProfiles([FOX], FOX.id) });
    harness.fake.bridge.backup.open = async () => bytes;
    // FOX's copy is written; storage fills at OWL's settings, the second child's first document.
    const write = harness.fake.bridge.documents.write.bind(harness.fake.bridge.documents);
    let childSettings = 0;
    harness.fake.bridge.documents.write = async (name, text) => {
      if (name.endsWith('/settings') && !name.includes(FOX.id)) {
        childSettings += 1;
        if (childSettings === 2) throw new BridgeError('storage-full', 'full');
      }
      await write(name, text);
    };
    press(strings.restore);
    await screen.findByRole('dialog', { name: strings.restoreTitle.text });
    fireEvent.click(dialog().getByRole('button', { name: strings.restoreAdd.text }));
    await waitFor(() => expect(alerts()).toContain(strings.restoreStorageFull.text));
    expect(alerts()).toContain(strings.restorePartial.text);
    expect(harness.store.getSnapshot().profiles).toHaveLength(2);
    // The half-written second child is gone.
    const listed = new Set(harness.store.getSnapshot().profiles.map((profile) => profile.id));
    const orphaned = [...harness.fake.documents.keys()].filter(
      (name) => name.startsWith('profile/') && !listed.has(name.split('/')[1] ?? ''),
    );
    expect(orphaned).not.toContain(documentNames.settings(OWL.id));
    expect(orphaned).toEqual([]);
  });

  it('shows the exact count of items left out of a backup (finding 5)', async () => {
    const harness = await openFamily();
    harness.fake.bridge.backup.save = async () => 'saved';
    const realList = harness.fake.bridge.works.list.bind(harness.fake.bridge.works);
    harness.fake.bridge.works.list = async (profileId, kind, place) => {
      const res = await realList(profileId, kind, place);
      return kind === 'movie' && place === 'saved' ? { items: res.items, unreadable: 3 } : res;
    };
    // Finding 5: mock returns 3 unreadable movies per child across 2 children (FOX + OWL) = 6 total.
    press(strings.makeBackup);
    await waitFor(() => expect(alerts()).toContain(strings.backupLeftOut.text));
    expect(alerts()).toContain('6');
  });

  it('drops the first backup check when another file is chosen or cancelled (finding 7)', async () => {
    const first = Promise.withResolvers<Uint8Array | null>();
    const second = Promise.withResolvers<Uint8Array | null>();
    const good = await familyBackup();
    const harness = await openFamily({ documents: savedProfiles([FOX], FOX.id) });
    const queue = [first.promise, second.promise];
    harness.fake.bridge.backup.open = () => queue.shift() ?? Promise.resolve(null);

    press(strings.restore);
    await backup().findByText(strings.restoreReading.text);
    expect(backup().getByRole('button', { name: strings.cancel.text })).toBeTruthy();

    // Choosing a second file supersedes the first.
    press(strings.restore);
    first.resolve(new Uint8Array([1, 2, 3])); // invalid file that would show an alert if not dropped
    second.resolve(good);
    await screen.findByRole('dialog', { name: strings.restoreTitle.text });
    expect(screen.queryByRole('alert')).toBeNull();

    // Cancelling while checking clears the working state.
    fireEvent.click(dialog().getByRole('button', { name: strings.cancel.text }));
    const third = Promise.withResolvers<Uint8Array | null>();
    harness.fake.bridge.backup.open = () => third.promise;
    press(strings.restore);
    await backup().findByText(strings.restoreReading.text);
    fireEvent.click(backup().getByRole('button', { name: strings.cancel.text }));
    third.resolve(good);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
