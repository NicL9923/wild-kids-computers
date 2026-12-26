/** What the parent corner asks of the session: another child's things, and the family's backup. */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import { BridgeError } from '../../core/platform/bridge.ts';
import { documentNames, type DocumentName } from '../../core/platform/names.ts';
import { inspectBackup } from '../../core/storage/backup.ts';
import {
  activityStateDocument,
  appDocument,
  profilesDocument,
  settingsDocument,
  type Profile,
} from '../../core/storage/schemas.ts';
import { readZip } from '../../core/storage/zip.ts';
import { createSessionStore } from './sessionStore.ts';
import { createFakeBridge, type FakeBridgeOptions } from './testing/fakeBridge.ts';

const FOX: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' };
const OWL: Profile = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-9-12', name: 'Ada' };
const notes = activityStateDocument({ schema: z.object({ page: z.int() }), defaults: () => ({ page: 0 }) });
const json = (value: unknown) => JSON.stringify(value);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);

function family(): Partial<Record<DocumentName, string>> {
  return {
    app: json({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: FOX.id }),
    profiles: json({ ...profilesDocument.defaults(), profiles: [FOX, OWL] }),
    [documentNames.settings(FOX.id)]: json({ ...settingsDocument.defaults(), voiceVolume: 0.8 }),
    [documentNames.settings(OWL.id)]: json({ ...settingsDocument.defaults(), voiceVolume: 0.3 }),
    [documentNames.activity(OWL.id, 'notes')]: json({ version: 1, state: { page: 4 } }),
  };
}

async function start(options: FakeBridgeOptions = {}) {
  const fake = createFakeBridge({ documents: family(), ...options });
  const audio = createAudioEngine({
    environment: {
      createContext: () => null,
      clipUrl: () => undefined,
      fetchClip: () => Promise.reject(new Error('no clips in unit tests')),
      now: () => 0,
    },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: false,
  });
  const store = createSessionStore({ bridge: fake.bridge, audio });
  await store.start();
  const settled = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await store.flush();
  };
  const stored = (name: DocumentName): unknown => JSON.parse(fake.documents.get(name) ?? 'null');
  return { fake, store, audio, settled, stored };
}

describe('viewing a child', () => {
  it('shows their settings without changing who is playing', async () => {
    const { store, settled, stored } = await start();

    store.viewProfile(OWL.id);
    await settled();

    const snapshot = store.getSnapshot();
    expect(snapshot.inView).toMatchObject({ profileId: OWL.id, loaded: true, settings: { voiceVolume: 0.3 } });
    expect(snapshot.activeProfile?.id).toBe(FOX.id);
    expect(snapshot.settings.voiceVolume).toBe(0.8);
    expect(snapshot.theme.band).toBe('band-6-8');
    expect(stored('app')).toMatchObject({ lastActiveProfileId: FOX.id });
  });

  it('saves a change to the child in view only', async () => {
    const { store, settled, stored } = await start();
    store.viewProfile(OWL.id);
    await settled();

    store.updateViewedSettings({ textSize: 'large' });
    await settled();

    expect(stored(documentNames.settings(OWL.id))).toMatchObject({ textSize: 'large' });
    expect(stored(documentNames.settings(FOX.id))).toMatchObject({ textSize: 'standard' });
  });

  it('plays at the volume of the child in view, then goes back to the player', async () => {
    const { store, audio, settled, stored } = await start();
    store.viewProfile(OWL.id);
    await settled();
    expect(audio.volume.voice).toBe(0.3);

    audio.setVolume({ muted: true });
    await settled();
    expect(stored(documentNames.settings(OWL.id))).toMatchObject({ muted: true });
    expect(stored(documentNames.settings(FOX.id))).toMatchObject({ muted: false });

    store.viewProfile(null);
    expect(audio.volume).toMatchObject({ voice: 0.8, muted: false });
  });

  it('keeps a change still being saved when the child in view starts playing', async () => {
    const { fake, store, settled, stored } = await start();
    store.viewProfile(OWL.id);
    await settled();

    fake.holdWrites();
    store.updateViewedSettings({ textSize: 'larger' });
    store.chooseProfile(OWL.id);
    expect(store.getSnapshot().settings.textSize).toBe('larger');
    fake.resumeWrites();
    await settled();

    expect(stored(documentNames.settings(OWL.id))).toMatchObject({ textSize: 'larger' });
    expect(store.getSnapshot().inView?.profileId).toBe(OWL.id);
  });

  it('keeps showing the child in view when someone else starts playing', async () => {
    const { store, settled } = await start();
    store.viewProfile(FOX.id);
    store.chooseProfile(OWL.id);
    await settled();

    expect(store.getSnapshot().inView).toMatchObject({ profileId: FOX.id, loaded: true });
    store.updateViewedSettings({ textSize: 'large' });
    await settled();
    expect(store.getSnapshot().settings.textSize).toBe('standard');
  });

  it('stops viewing a child who was deleted', async () => {
    const { store } = await start();
    store.viewProfile(OWL.id);

    await store.deleteProfile(OWL.id);

    expect(store.getSnapshot().inView).toBeNull();
  });

  it('says when their saved things cannot be opened, and reads them again when asked', async () => {
    const { fake, store, settled } = await start();
    fake.failNext('read', documentNames.settings(OWL.id), new BridgeError('io', 'disk'));
    store.viewProfile(OWL.id);
    await settled();
    expect(store.getSnapshot().inView).toMatchObject({ loaded: false, unreadable: true });
    expect(() => store.updateViewedSettings({ textSize: 'large' })).not.toThrow();

    store.viewProfile(OWL.id);
    await settled();

    expect(store.getSnapshot().inView).toMatchObject({ loaded: true, unreadable: false });
    expect(store.getSnapshot().inView?.settings.voiceVolume).toBe(0.3);
    expect(store.getSnapshot().inView?.settings.textSize).toBe('standard');
  });

  it('opens their activity state', async () => {
    const { store, settled } = await start();
    store.viewProfile(OWL.id);
    store.openViewedActivityState('notes', notes);
    await settled();

    expect(store.getSnapshot().inView?.activityStates['notes']?.state).toEqual({ page: 4 });
    expect(store.getSnapshot().activityStates['notes']).toBeUndefined();
  });

  it('lists their pictures', async () => {
    const { store, fake } = await start();
    await fake.bridge.pictures.save(OWL.id, { png: PNG, thumbnail: PNG });

    const listed = await store.pictures(OWL.id).list('gallery');

    expect(listed.ok && listed.value).toHaveLength(1);
  });
});

describe('the family backup', () => {
  it('holds a change that was still waiting to be written', async () => {
    const { fake, store } = await start();
    fake.holdWrites();
    store.updateSettings({ textSize: 'larger' });

    const made = store.createBackup('1.2.3');
    await fake.heldWritesReach(1);
    fake.resumeWrites();
    const backup = await made;

    if (!backup.ok) throw backup.error;
    expect(backup.value.unsavedChanges).toBe(false);
    const files = readZip(backup.value.bytes);
    const settings = new TextDecoder().decode(files?.get(`children/${FOX.id}/settings.json`));
    expect(JSON.parse(settings)).toMatchObject({ textSize: 'larger' });
  });

  it('says when a change could not be saved, so the backup may not have it', async () => {
    const { fake, store } = await start();
    fake.failNext('write', documentNames.settings(FOX.id), new BridgeError('storage-full', 'full'));
    store.updateSettings({ textSize: 'larger' });

    const backup = await store.createBackup('1.2.3');

    expect(backup.ok && backup.value.unsavedChanges).toBe(true);
  });

  it('adds the children in a backup and keeps the ones here', async () => {
    const { store } = await start();
    const backup = await store.createBackup('1.2.3');
    if (!backup.ok) throw backup.error;
    expect((await inspectBackup(backup.value.bytes)).children.map((child) => child.profile.avatarId)).toEqual([
      'fox',
      'owl',
    ]);

    const restoring = store.restoreBackup(backup.value.bytes);
    expect(store.hasPendingWork()).toBe(true);
    const restored = await restoring;

    expect(restored.added).toHaveLength(2);
    expect(store.getSnapshot().profiles.map((profile) => profile.avatarId)).toEqual(['fox', 'owl', 'fox', 'owl']);
    expect(store.getSnapshot().profiles[0]).toEqual(FOX);
  });
});

describe('pictures that belong to no child', () => {
  it('finds them, but not those of a child deleted just now', async () => {
    const { fake, store } = await start();
    await fake.bridge.pictures.save('lost-kid', { png: PNG, thumbnail: PNG });
    // Deleting a child deletes their pictures; this one stays, as when that deletion fails.
    await fake.bridge.pictures.save(OWL.id, { png: PNG, thumbnail: PNG });
    fake.failNext('removeProfile', OWL.id, new BridgeError('io', 'busy'));
    await store.deleteProfile(OWL.id);

    const found = await store.findOrphanedFolders();

    expect(found.ok && found.value.map((folder) => folder.profileId)).toEqual(['lost-kid']);
  });
});
