/** What the parent corner asks of the session: another child's things, and the family's backup. */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import { createManualScheduler } from '../../core/activityKit/scheduler.ts';
import { visibleActivitiesFor } from '../../core/activityKit/visibility.ts';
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
import { allActivityModules } from '../../registry/activities.ts';
import { resolvedVisibilityFor } from '../../registry/activityVisibility.ts';
import { createSessionStore, SESSION_CALL_DEADLINE_MS, type SessionStore } from './sessionStore.ts';
import { createFakeBridge, type FakeBridgeOptions } from './testing/fakeBridge.ts';

const FOX: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' };
const OWL: Profile = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-9-12', name: 'Ada' };
const notes = activityStateDocument({ schema: z.object({ page: z.int() }), defaults: () => ({ page: 0 }) });
const json = (value: unknown) => JSON.stringify(value);
const settingsWithOpened = (...openedRestricted: string[]) =>
  json({ ...settingsDocument.defaults(), openedRestricted });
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

describe('band updates and visibility invariants', () => {
  const allDefinitions = allActivityModules.map((module) => module.definition);
  const youngRobotAndToy = allDefinitions
    .filter((d) => (d.area === 'robot-painter' || d.area === 'toy-desktop') && d.bands.includes('band-3-5'))
    .map((d) => d.id)
    .toSorted();

  it('keeps an open game in every area after failing settings writes and a restart (finding 1)', async () => {
    const settingsName = documentNames.settings(FOX.id);
    const { fake, store, settled } = await start({
      documents: {
        ...family(),
        [settingsName]: json({
          ...settingsDocument.defaults(),
          hiddenActivities: youngRobotAndToy,
          shownActivities: [],
        }),
      },
    });
    let settingsWriteAttempts = 0;
    const originalWrite = fake.bridge.documents.write.bind(fake.bridge.documents);
    fake.bridge.documents.write = async (name, text) => {
      if (name === settingsName) {
        settingsWriteAttempts += 1;
        throw new BridgeError('io', 'settings write failed');
      }
      return originalWrite(name, text);
    };

    // Queue a visibility edit first and verify the settings write was tried and failed.
    const unhiddenOneInEach = youngRobotAndToy.filter(
      (id) => id !== 'robot-first-steps' && id !== 'toy-desktop-free-play',
    );
    store.updateSettings({ hiddenActivities: unhiddenOneInEach });
    await settled();
    expect(settingsWriteAttempts).toBeGreaterThan(0);
    expect(store.getSnapshot().saveProblem).toMatchObject({ target: settingsName, code: 'io' });

    // Switch band while the settings write is still failing.
    store.updateProfile(FOX.id, { band: 'band-3-5' });
    await settled();

    // Restart from disk without clearing saved hiddenActivities.
    fake.bridge.documents.write = originalWrite;
    const restarted = createSessionStore({ bridge: fake.bridge });
    await restarted.start();
    const snap = restarted.getSnapshot();
    expect(snap.activeProfile?.band).toBe('band-3-5');
    expect(snap.settings.hiddenActivities).toEqual(youngRobotAndToy);

    const resolvedYoung = resolvedVisibilityFor('band-3-5', snap.settings);
    expect(visibleActivitiesFor(allDefinitions, 'robot-painter', resolvedYoung)).toHaveLength(1);
    expect(visibleActivitiesFor(allDefinitions, 'toy-desktop', resolvedYoung)).toHaveLength(1);

    // Switching back to 6-8 restores the parent's saved hidden choices.
    const resolvedMid = resolvedVisibilityFor('band-6-8', snap.settings);
    for (const id of youngRobotAndToy) {
      expect(resolvedMid.hiddenActivities).toContain(id);
    }
  });

  it('turns off lessons a grown-up opened for another age when the age changes, even for a child who is away', async () => {
    const { store, settled, stored } = await start();
    store.updateSettings({ openedRestricted: ['male-anatomy-band-13-17', 'private-parts-and-privacy-band-6-8'] });
    store.updateSettingsFor(OWL.id, { openedRestricted: ['female-anatomy-band-13-17'] });
    await settled();

    store.updateProfile(FOX.id, { name: 'Ada' });
    await settled();
    expect(stored(documentNames.settings(FOX.id))).toMatchObject({
      openedRestricted: ['male-anatomy-band-13-17', 'private-parts-and-privacy-band-6-8'],
    });

    store.updateProfile(FOX.id, { band: 'band-9-12' });
    store.updateProfile(OWL.id, { band: OWL.band === 'band-3-5' ? 'band-6-8' : 'band-3-5' });
    await settled();
    expect(stored(documentNames.settings(FOX.id))).toMatchObject({ openedRestricted: [] });
    expect(stored(documentNames.settings(OWL.id))).toMatchObject({ openedRestricted: [] });
  });

  it('turns off lessons saved for another age when it opens a child, and saves that', async () => {
    const documents = family();
    for (const id of [FOX.id, OWL.id]) {
      documents[documentNames.settings(id)] = json({
        ...settingsDocument.defaults(),
        voiceVolume: 0.3,
        openedRestricted: ['private-parts-band-3-5', 'private-parts-and-privacy-band-6-8', 'male-anatomy-band-13-17'],
      });
    }
    const { store, settled, stored } = await start({ documents });
    await settled();
    const fox = { voiceVolume: 0.3, openedRestricted: ['private-parts-and-privacy-band-6-8'] };
    expect(store.getSnapshot().settings).toMatchObject(fox);
    expect(stored(documentNames.settings(FOX.id))).toMatchObject(fox);

    expect(await store.readSettingsFor(OWL.id)).toMatchObject({ openedRestricted: [] });
    await settled();
    expect(stored(documentNames.settings(OWL.id))).toMatchObject({ voiceVolume: 0.3, openedRestricted: [] });
  });

  it('turns off lessons saved for another age in an adopted folder, before the child is ever opened', async () => {
    const documents = family();
    documents[documentNames.settings('lost-kid')] = json({
      ...settingsDocument.defaults(),
      voiceVolume: 0.3,
      openedRestricted: ['body-privacy-band-9-12', 'private-parts-band-3-5'],
    });
    const { store, settled, stored } = await start({ documents });
    await store.adoptProfile('lost-kid', { avatarId: 'bee', colorId: 'sun', band: 'band-3-5' });
    await settled();
    expect(stored(documentNames.settings('lost-kid'))).toMatchObject({
      voiceVolume: 0.3,
      openedRestricted: ['private-parts-band-3-5'],
    });
  });

  it('never opens a lesson left over from another age when the age changes before the settings are read', async () => {
    const documents = family();
    documents[documentNames.settings(OWL.id)] = settingsWithOpened('male-anatomy-band-13-17', 'body-privacy-band-9-12');
    documents[documentNames.settings('lost-kid')] = settingsWithOpened('private-parts-and-privacy-band-6-8');
    const { store, settled, stored } = await start({ documents });

    // A lesson for ages 9 to 12 also serves ages 13 to 17, so only the leftover one turns off.
    store.updateProfile(OWL.id, { band: 'band-13-17' });
    await store.adoptProfile('lost-kid', { avatarId: 'bee', colorId: 'sun', band: 'band-3-5' });
    store.updateProfile('lost-kid', { band: 'band-6-8' });
    await settled();
    expect(stored(documentNames.settings(OWL.id))).toMatchObject({ openedRestricted: ['body-privacy-band-9-12'] });
    expect(stored(documentNames.settings('lost-kid'))).toMatchObject({ openedRestricted: [] });
  });

  it('turns a lesson off when the age changes and changes back before the settings are read', async () => {
    const documents = family();
    documents[documentNames.settings(OWL.id)] = settingsWithOpened('body-privacy-band-9-12');
    const { store, settled, stored } = await start({ documents });
    store.updateProfile(OWL.id, { band: 'band-6-8' });
    store.updateProfile(OWL.id, { band: 'band-9-12' });
    await settled();
    expect(stored(documentNames.settings(OWL.id))).toMatchObject({ openedRestricted: [] });
  });

  it('preserves mute when switching children while a band update is held (finding 2)', async () => {
    const { fake, store, settled, stored } = await start();
    fake.holdWrites();

    store.updateProfile(FOX.id, { band: 'band-3-5' });
    await fake.heldWritesReach(1);

    store.updateSettings({ muted: true });
    store.chooseProfile(OWL.id);
    await fake.heldWritesReach(2);
    fake.resumeWrites();
    await settled();

    expect(store.getSnapshot().profiles.find((p) => p.id === FOX.id)?.band).toBe('band-3-5');
    expect(stored(documentNames.settings(FOX.id))).toMatchObject({ muted: true });

    const restarted = createSessionStore({ bridge: fake.bridge });
    await restarted.start();
    restarted.chooseProfile(FOX.id);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await restarted.flush();
    expect(restarted.getSnapshot().settings.muted).toBe(true);
  });

  it('preserves concurrent rename on the same child and a sibling while a band write is held (finding 2)', async () => {
    const { fake, store, settled } = await start();
    fake.holdWrites();

    store.updateProfile(FOX.id, { band: 'band-3-5' });
    await fake.heldWritesReach(1);

    store.updateProfile(FOX.id, { name: 'Ada' });
    store.updateProfile(OWL.id, { name: 'Ben' });
    fake.resumeWrites();
    await settled();

    const restarted = createSessionStore({ bridge: fake.bridge });
    await restarted.start();
    expect(restarted.getSnapshot().profiles.find((p) => p.id === FOX.id)).toMatchObject({
      band: 'band-3-5',
      name: 'Ada',
    });
    expect(restarted.getSnapshot().profiles.find((p) => p.id === OWL.id)).toMatchObject({
      name: 'Ben',
    });
  });

  it('reports a deadline when a profile write is held for 60 seconds while preserving write order (finding 4)', async () => {
    const fake = createFakeBridge({ documents: family() });
    const timers = createManualScheduler({ wall: 0 });
    const store: SessionStore = createSessionStore({ bridge: fake.bridge, timers });
    await store.start();
    fake.holdWrites();

    store.updateProfile(FOX.id, { band: 'band-3-5' });
    await fake.heldWritesReach(1);
    store.updateProfile(FOX.id, { name: 'Second' });

    timers.advance(60_000);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(SESSION_CALL_DEADLINE_MS).toBeLessThan(60_000);
    expect(store.getSnapshot().saveProblem).toMatchObject({ target: documentNames.profiles, code: 'io' });
    // Only the first write has been issued; the second waits behind it.
    expect(fake.heldWrites).toHaveLength(1);

    fake.heldWrites[0]?.release();
    await fake.heldWritesReach(2);
    expect(JSON.parse(fake.heldWrites[1]?.text ?? 'null')).toMatchObject({
      profiles: [
        expect.objectContaining({ id: FOX.id, band: 'band-3-5', name: 'Second' }),
        expect.objectContaining({ id: OWL.id }),
      ],
    });
    fake.resumeWrites();
    await store.flush();
    expect(store.getSnapshot().saveProblem).toBeNull();
  });

  it('drops late settings errors for a child deleted during a save (finding 5)', async () => {
    const { fake, store, settled } = await start();
    fake.holdWrites();

    store.updateSettingsFor(FOX.id, { muted: true });
    await fake.heldWritesReach(1);
    const heldSettings = fake.heldWrites[0];
    if (heldSettings?.name !== documentNames.settings(FOX.id)) throw new Error('Expected FOX settings write.');

    const deleting = store.deleteProfile(FOX.id);
    await fake.heldWritesReach(2);
    const heldProfiles = fake.heldWrites[1];
    heldProfiles?.release();
    await deleting;

    heldSettings.fail(new BridgeError('io', 'late settings failure'));
    store.chooseProfile(OWL.id);
    fake.resumeWrites();
    await settled();

    expect(store.getSnapshot().profiles.map((p) => p.id)).toEqual([OWL.id]);
    expect(store.getSnapshot().saveProblem).toBeNull();
  });
});
