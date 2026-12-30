// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFileStore } from '../../../electron/main/fileStore.ts';
import { createManualScheduler } from '../../core/activityKit/scheduler.ts';
import { createScope } from '../../core/activityKit/scope.ts';
import { BridgeError, type PlatformBridge, type SaveWorkInput } from '../../core/platform/bridge.ts';
import { documentNames, type WorkKind } from '../../core/platform/names.ts';
import { appDocument, type Profile } from '../../core/storage/schemas.ts';
import { parseWorkData, type BookWorkData, type MovieWorkData } from '../../core/storage/works.ts';
import { WorkDraftController, type WorkDraftAdapter } from '../../features/paint-studio/works/workDraftController.ts';
import { createBrowserBridge } from '../../platform/browserBridge.ts';
import { createIosBridge } from '../../platform/iosBridge.ts';
import type { IosHost } from '../../platform/iosHost.ts';
import { createFakeIdb, stubFakeKeyRange } from '../../platform/testing/fakeIndexedDb.ts';
import { createSessionStore } from '../session/sessionStore.ts';
import { createQuitFlow, QUIT_DEADLINE_MS } from './closeRequest.ts';
import { createQuitWorkRegistry } from './quitWork.ts';

const KID: Profile = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' };
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = (marker: number) => Uint8Array.from([...PNG_HEAD, marker, 1, 2, 3]);
const THUMB = png(99);
const FRAME = png(7);

const settle = async (turns = 10) => {
  for (let i = 0; i < turns; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function fakeWindow(): Window {
  const storage = new Map<string, string>();
  const fake = {
    navigator: { platform: 'Linux', userAgent: 'test' },
    location: { search: '' },
    screen: { width: 1280, height: 800 },
    document: { fullscreenElement: null },
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
    },
    addEventListener: () => undefined,
    crypto: globalThis.crypto,
    setTimeout: globalThis.setTimeout,
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test fake implements only the Window members browserBridge touches
  return fake as unknown as Window;
}

function fakeIosHost(): IosHost {
  return {
    savePictures: async () => 'saved',
    printPicture: async () => 'printed',
    saveBackup: async () => 'cancelled',
    openBackup: async () => png(9),
    pinResetAsked: async () => false,
    finishPinReset: async () => undefined,
  };
}

interface BridgeHarness {
  readonly name: string;
  readonly bridge: PlatformBridge;
  readonly canQuit: boolean;
  readonly cleanup: () => Promise<void>;
}

async function openFileStoreBridge(): Promise<BridgeHarness> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-quit-drain-'));
  let clock = 1_700_000_000_000;
  const store = createFileStore(root, { now: () => (clock += 10) });
  const bridge: PlatformBridge = {
    info: async () => ({
      host: 'electron',
      os: 'linux',
      device: 'desktop',
      hardwareKeyboard: true,
      precisePointer: true,
      appVersion: '0.5.0-test',
      isElectron: true,
      kioskLock: false,
      fullscreen: false,
      quit: true,
    }),
    window: {
      getState: async () => ({ fullscreen: false, kioskLock: false }),
      setFullscreen: async () => ({ fullscreen: false, kioskLock: false }),
      setKioskLock: async () => ({ fullscreen: false, kioskLock: false }),
      acknowledgeCloseRequest: async () => undefined,
      quit: async () => undefined,
      onCloseRequest: () => () => undefined,
      onMenuCommand: () => () => undefined,
    },
    documents: store.documents,
    pictures: store.pictures,
    works: store.works,
    output: {
      exportPicture: async () => 'saved',
      exportPictures: async () => 'saved',
      printPicture: async () => 'printed',
    },
    backup: {
      save: async () => 'saved',
      open: async () => png(1),
    },
    support: {
      details: async () => '',
      copyDetails: async () => 'copied',
    },
  };
  return {
    name: 'desktop fileStore',
    bridge,
    canQuit: true,
    cleanup: () => rm(root, { recursive: true, force: true }),
  };
}

async function openBrowserBridge(): Promise<BridgeHarness> {
  stubFakeKeyRange();
  let clock = 1_700_000_000_000;
  const fakeDb = createFakeIdb();
  const bridge = createBrowserBridge({
    indexedDB: fakeDb.factory,
    window: fakeWindow(),
    appVersion: '0.5.0-test',
    now: () => (clock += 10),
  });
  return {
    name: 'browser bridge',
    bridge,
    canQuit: false,
    cleanup: async () => undefined,
  };
}

async function openIosBridge(): Promise<BridgeHarness> {
  stubFakeKeyRange();
  let clock = 1_700_000_000_000;
  const fakeDb = createFakeIdb();
  const bridge = createIosBridge({
    host: fakeIosHost(),
    indexedDB: fakeDb.factory,
    window: fakeWindow(),
    appVersion: '0.5.0-test',
    now: () => (clock += 10),
  });
  return {
    name: 'iPhone bridge',
    bridge,
    canQuit: false,
    cleanup: async () => undefined,
  };
}

function makeBookAdapter(): WorkDraftAdapter<'book', BookWorkData> {
  return {
    kind: 'book',
    createEmpty: () => ({
      version: 1,
      kind: 'book',
      title: '',
      author: '',
      pages: [{ id: 'p1', pictureAsset: null, text: '' }],
    }),
    hasContent: (data) =>
      data.title.trim().length > 0 ||
      data.author.trim().length > 0 ||
      data.pages.some((p) => p.pictureAsset !== null || p.text.trim().length > 0),
    liveAssets: (data) => data.pages.flatMap((p) => (p.pictureAsset === null ? [] : [p.pictureAsset])),
    fromLoaded: (parsed, assets) => ({ data: parsed, assets }),
    prepareSave: async ({ data, assets, putAssetIds }) => {
      const putAssets: Record<string, Uint8Array> = {};
      for (const id of putAssetIds) {
        const bytes = assets.get(id);
        if (bytes === undefined) throw new Error(`Missing bytes for ${id}`);
        putAssets[id] = bytes;
      }
      return { data: JSON.stringify(data), thumbnail: THUMB, putAssets };
    },
  };
}

function makeMovieAdapter(): WorkDraftAdapter<'movie', MovieWorkData> {
  return {
    kind: 'movie',
    createEmpty: () => ({
      version: 1,
      kind: 'movie',
      speed: 'medium',
      frames: ['f1'],
    }),
    hasContent: (data) => data.speed !== 'medium' || data.frames.length !== 1 || data.frames[0] !== 'f1',
    liveAssets: (data) => data.frames,
    fromLoaded: (parsed, assets) => ({ data: parsed, assets }),
    prepareSave: async ({ data, assets, putAssetIds }) => {
      const putAssets: Record<string, Uint8Array> = {};
      for (const id of putAssetIds) {
        const bytes = assets.get(id);
        if (bytes === undefined) {
          putAssets[id] = FRAME;
          continue;
        }
        putAssets[id] = bytes;
      }
      return { data: JSON.stringify(data), thumbnail: THUMB, putAssets };
    },
  };
}

type WorkScenario = {
  readonly kind: WorkKind;
  readonly seed: (bridge: PlatformBridge) => Promise<void>;
  readonly makeController: (
    session: ReturnType<typeof createSessionStore>,
    scope: ReturnType<typeof createScope>,
    initialId: string,
    idSeq: () => string,
  ) => {
    readonly editKeepMe: () => void;
    readonly editAgain: () => void;
    readonly newWork: () => Promise<boolean>;
    readonly trashWork: (id: string) => Promise<unknown>;
    readonly hasPendingChanges: () => boolean;
    readonly flush: () => Promise<boolean>;
    readonly getSaveFailed: () => boolean;
    readonly isReady: () => boolean;
  };
  readonly verifyKept: (bridge: PlatformBridge, id: string) => Promise<void>;
  readonly verifyEditedAgain: (bridge: PlatformBridge, id: string) => Promise<void>;
};

const bookScenario: WorkScenario = {
  kind: 'book',
  async seed(bridge) {
    await bridge.works.save(KID.id, 'book', {
      id: 'orig-book',
      data: JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Trash me',
        author: 'Sam',
        pages: [{ id: 'p1', pictureAsset: null, text: '' }],
      }),
      thumbnail: THUMB,
    });
  },
  makeController(session, scope, initialId, idSeq) {
    const ctrl = new WorkDraftController({
      works: session.works(KID.id),
      adapter: makeBookAdapter(),
      scope,
      initialId,
      autosaveDelayMs: 60_000,
      newId: idSeq,
    });
    ctrl.activate();
    return {
      editKeepMe: () => {
        expect(ctrl.edit((d) => ({ ...d, title: 'Keep me' }))).toBe(true);
      },
      editAgain: () => {
        expect(ctrl.edit((d) => ({ ...d, title: 'Keep me 2' }))).toBe(true);
      },
      newWork: () => ctrl.newWork(),
      trashWork: (id) => ctrl.trashWork(id),
      hasPendingChanges: () => ctrl.hasPendingChanges(),
      flush: () => ctrl.flush(),
      getSaveFailed: () => ctrl.snapshot.status === 'ready' && ctrl.snapshot.saveFailed,
      isReady: () => ctrl.snapshot.status === 'ready',
    };
  },
  async verifyKept(bridge, id) {
    const raw = await bridge.works.readData(KID.id, 'book', id);
    const parsed = parseWorkData('book', raw);
    expect(parsed.ok && parsed.value.title).toBe('Keep me');
  },
  async verifyEditedAgain(bridge, id) {
    const raw = await bridge.works.readData(KID.id, 'book', id);
    const parsed = parseWorkData('book', raw);
    expect(parsed.ok && parsed.value.title).toBe('Keep me 2');
  },
};

const movieScenario: WorkScenario = {
  kind: 'movie',
  async seed(bridge) {
    await bridge.works.save(KID.id, 'movie', {
      id: 'orig-movie',
      data: JSON.stringify({
        version: 1,
        kind: 'movie',
        speed: 'slow',
        frames: ['f0'],
      }),
      thumbnail: THUMB,
      putAssets: { f0: FRAME },
    });
  },
  makeController(session, scope, initialId, idSeq) {
    const ctrl = new WorkDraftController({
      works: session.works(KID.id),
      adapter: makeMovieAdapter(),
      scope,
      initialId,
      autosaveDelayMs: 60_000,
      newId: idSeq,
    });
    ctrl.activate();
    return {
      editKeepMe: () => {
        expect(
          ctrl.edit((d) => ({ ...d, speed: 'fast', frames: ['f-keep'] }), { putAssets: { 'f-keep': FRAME } }),
        ).toBe(true);
      },
      editAgain: () => {
        expect(
          ctrl.edit((d) => ({ ...d, speed: 'slow', frames: ['f-keep', 'f-keep-2'] }), {
            putAssets: { 'f-keep-2': FRAME },
          }),
        ).toBe(true);
      },
      newWork: () => ctrl.newWork(),
      trashWork: (id) => ctrl.trashWork(id),
      hasPendingChanges: () => ctrl.hasPendingChanges(),
      flush: () => ctrl.flush(),
      getSaveFailed: () => ctrl.snapshot.status === 'ready' && ctrl.snapshot.saveFailed,
      isReady: () => ctrl.snapshot.status === 'ready',
    };
  },
  async verifyKept(bridge, id) {
    const raw = await bridge.works.readData(KID.id, 'movie', id);
    const parsed = parseWorkData('movie', raw);
    expect(parsed.ok && parsed.value.speed).toBe('fast');
    expect(parsed.ok && parsed.value.frames).toEqual(['f-keep']);
  },
  async verifyEditedAgain(bridge, id) {
    const raw = await bridge.works.readData(KID.id, 'movie', id);
    const parsed = parseWorkData('movie', raw);
    expect(parsed.ok && parsed.value.speed).toBe('slow');
    expect(parsed.ok && parsed.value.frames).toEqual(['f-keep', 'f-keep-2']);
  },
};

const cleanups: Array<() => Promise<void>> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  while (cleanups.length > 0) {
    const fn = cleanups.pop();
    if (fn !== undefined) await fn();
  }
});

async function setupStack(factory: () => Promise<BridgeHarness>, scenario: WorkScenario) {
  const harness = await factory();
  cleanups.push(harness.cleanup);
  await harness.bridge.documents.write(
    'app',
    JSON.stringify({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: KID.id }),
  );
  await harness.bridge.documents.write('profiles', JSON.stringify({ version: 1, profiles: [KID] }));
  await scenario.seed(harness.bridge);

  const timers = createManualScheduler({ wall: 0 });
  const session = createSessionStore({ bridge: harness.bridge, timers });
  await session.start();
  const scope = createScope(timers);
  const work = createQuitWorkRegistry();

  const quitCalls: string[] = [];
  const flow = createQuitFlow({
    window: {
      acknowledgeCloseRequest: async () => {
        quitCalls.push('ack');
      },
      quit: async () => {
        quitCalls.push('quit');
      },
    },
    canQuit: harness.canQuit,
    askParent: async () => true,
    work,
    session,
    setTimeout: (cb, ms) => timers.setTimeout(cb, ms),
  });

  let counter = 0;
  const initialId = scenario.kind === 'book' ? 'orig-book' : 'orig-movie';
  const ctrl = scenario.makeController(session, scope, initialId, () => `new-${++counter}`);
  work.hold({ pending: () => ctrl.hasPendingChanges(), finish: () => ctrl.flush() });
  await vi.waitFor(() => expect(ctrl.isReady()).toBe(true));
  await settle();

  return { harness, session, timers, scope, work, flow, quitCalls, ctrl, initialId };
}

const stores: ReadonlyArray<readonly [string, () => Promise<BridgeHarness>]> = [
  ['desktop fileStore', openFileStoreBridge],
  ['browser bridge', openBrowserBridge],
  ['iPhone bridge', openIosBridge],
];

const scenarios: ReadonlyArray<readonly [string, WorkScenario]> = [
  ['book', bookScenario],
  ['movie', movieScenario],
];

describe.each(stores)('quit drains works on %s', (_storeName, factory) => {
  describe.each(scenarios)('for a %s', (_kind, scenario) => {
    it('saves an edit typed while Quit waits on a slow delete after New', async () => {
      const { harness, flow, quitCalls, ctrl, initialId } = await setupStack(factory, scenario);

      // Delay the deletion in storage so session.flush() waits for it.
      const trashGate = deferred<void>();
      const trashStarted = deferred<void>();
      const realTrash = harness.bridge.works.trash.bind(harness.bridge.works);
      vi.spyOn(harness.bridge.works, 'trash').mockImplementation(async (...args) => {
        trashStarted.resolve();
        await trashGate.promise;
        return realTrash(...args);
      });

      const trashing = ctrl.trashWork(initialId);
      await trashStarted.promise;

      // Switch to a brand-new blank draft while the deletion is still in flight.
      expect(await ctrl.newWork()).toBe(true);

      // Request close while the deletion is still pending in session.
      const closing = harness.canQuit
        ? flow.closeRequested({ kioskLock: false })
        : Promise.resolve(flow.unloadRequested());
      await settle();
      expect(quitCalls).not.toContain('quit');

      // Type "Keep me" (or edit movie) while Quit is waiting for the slow delete.
      ctrl.editKeepMe();
      expect(ctrl.hasPendingChanges()).toBe(true);

      // Release the slow delete before autosave ever fires.
      trashGate.resolve();
      await trashing;
      expect(await closing).toBe(true);
      await vi.waitFor(() => expect(ctrl.hasPendingChanges()).toBe(false));
      expect(quitCalls).toEqual(harness.canQuit ? ['ack', 'quit'] : []);
      expect(flow.unloadRequested()).toBe(false);

      const saved = await harness.bridge.works.list(KID.id, scenario.kind, 'saved');
      expect(saved.items.map((item) => item.id)).toEqual(['new-2']);
      await scenario.verifyKept(harness.bridge, 'new-2');
    });

    it('saves a second edit made while Quit waits on a slow save', async () => {
      const { harness, flow, quitCalls, ctrl, initialId } = await setupStack(factory, scenario);

      const firstSaveGate = deferred<void>();
      const firstSaveStarted = deferred<void>();
      let saveCount = 0;
      const realSave = harness.bridge.works.save.bind(harness.bridge.works);
      vi.spyOn(harness.bridge.works, 'save').mockImplementation(async (profileId, kind, input: SaveWorkInput) => {
        saveCount += 1;
        if (saveCount === 1) {
          firstSaveStarted.resolve();
          await firstSaveGate.promise;
        }
        return realSave(profileId, kind, input);
      });

      ctrl.editKeepMe();
      const closing = harness.canQuit
        ? flow.closeRequested({ kioskLock: false })
        : Promise.resolve(flow.unloadRequested());
      await firstSaveStarted.promise;

      // Edit again while the first save is still in flight.
      ctrl.editAgain();
      firstSaveGate.resolve();

      expect(await closing).toBe(true);
      await vi.waitFor(() => expect(ctrl.hasPendingChanges()).toBe(false));
      expect(quitCalls).toEqual(harness.canQuit ? ['ack', 'quit'] : []);
      await scenario.verifyEditedAgain(harness.bridge, initialId);
    });

    it('stops Quit once when saving an edit made while Quit waits on a slow delete fails', async () => {
      const { harness, flow, quitCalls, ctrl, initialId } = await setupStack(factory, scenario);

      const trashGate = deferred<void>();
      const trashStarted = deferred<void>();
      const realTrash = harness.bridge.works.trash.bind(harness.bridge.works);
      vi.spyOn(harness.bridge.works, 'trash').mockImplementation(async (...args) => {
        trashStarted.resolve();
        await trashGate.promise;
        return realTrash(...args);
      });
      vi.spyOn(harness.bridge.works, 'save').mockRejectedValue(new BridgeError('io', 'disk full'));

      const trashing = ctrl.trashWork(initialId);
      await trashStarted.promise;
      expect(await ctrl.newWork()).toBe(true);

      const closing = harness.canQuit
        ? flow.closeRequested({ kioskLock: false })
        : Promise.resolve(!flow.unloadRequested());
      await settle();

      ctrl.editKeepMe();
      trashGate.resolve();
      await trashing;

      expect(await closing).toBe(false);
      await vi.waitFor(() => expect(ctrl.getSaveFailed()).toBe(true));
      expect(quitCalls).toEqual(harness.canQuit ? ['ack'] : []);
      expect(flow.unloadRequested()).toBe(true);

      // Second attempt lets a desktop adult leave even if the save fails again; browser/iPhone hold unload.
      expect(await flow.quit()).toBe(harness.canQuit);
      expect(quitCalls).toEqual(harness.canQuit ? ['ack', 'quit'] : []);
    });

    it('never waits past the quit deadline when a save hangs', async () => {
      const { harness, timers, flow, quitCalls, ctrl } = await setupStack(factory, scenario);

      vi.spyOn(harness.bridge.works, 'save').mockImplementation(() => new Promise(() => undefined));
      ctrl.editKeepMe();

      let done: boolean | null = null;
      const closing = harness.canQuit ? flow.closeRequested({ kioskLock: false }) : flow.quit();
      void closing.then((result) => (done = result));
      await settle();
      expect(done).toBeNull();

      timers.advance(QUIT_DEADLINE_MS - 1);
      await settle();
      expect(done).toBeNull();

      timers.advance(1);
      await settle();
      expect(done).toBe(harness.canQuit);
      expect(quitCalls).toEqual(harness.canQuit ? ['ack', 'quit'] : []);
    });
  });
});

async function setupSessionStack(factoryFn: () => Promise<BridgeHarness>, gatePasses = true) {
  const harness = await factoryFn();
  await harness.bridge.documents.write(
    documentNames.app,
    JSON.stringify({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: KID.id }),
  );
  await harness.bridge.documents.write(
    documentNames.profiles,
    JSON.stringify({ version: 1, profiles: [{ ...KID, name: 'Ada' }] }),
  );
  const timers = createManualScheduler({ wall: 0 });
  const session = createSessionStore({ bridge: harness.bridge, timers: createManualScheduler({ wall: 0 }) });
  await session.start();
  await vi.waitFor(() => expect(session.getSnapshot().status).toBe('ready'));

  const quitCalls: string[] = [];
  const flow = createQuitFlow({
    window: {
      acknowledgeCloseRequest: async () => {
        quitCalls.push('ack');
      },
      quit: async () => {
        quitCalls.push('quit');
      },
    },
    canQuit: harness.canQuit,
    askParent: async () => {
      quitCalls.push('gate');
      return gatePasses;
    },
    work: createQuitWorkRegistry(),
    session,
    setTimeout: (cb, ms) => timers.setTimeout(cb, ms),
  });

  return { harness, session, flow, quitCalls };
}

describe.each(stores)('quit drains failed session writes on %s', (_storeName, factory) => {
  it.each([
    { label: 'kiosk lock off', kioskLock: false },
    { label: 'kiosk lock on', kioskLock: true },
  ])('retries a once-failing profile write and persists June (3-5) with $label', async ({ kioskLock }) => {
    const { harness, session, flow, quitCalls } = await setupSessionStack(factory);
    const writeGate = deferred<void>();
    const writeStarted = deferred<void>();
    let profileWrites = 0;
    const realWrite = harness.bridge.documents.write.bind(harness.bridge.documents);
    vi.spyOn(harness.bridge.documents, 'write').mockImplementation(async (name, text) => {
      if (name === documentNames.profiles) {
        profileWrites += 1;
        if (profileWrites === 1) {
          writeStarted.resolve();
          await writeGate.promise;
          throw new BridgeError('io', 'temporary failure');
        }
      }
      return realWrite(name, text);
    });

    session.updateProfile(KID.id, { name: 'June', band: 'band-3-5' });
    await writeStarted.promise;

    const closing = flow.closeRequested({ kioskLock });
    await settle();
    expect(quitCalls).not.toContain('quit');

    writeGate.resolve();
    expect(await closing).toBe(harness.canQuit);
    expect(profileWrites).toBe(2);
    expect(session.getSnapshot().saveProblem).toBeNull();
    expect(quitCalls).toEqual(['ack', ...(kioskLock ? ['gate'] : []), ...(harness.canQuit ? ['quit'] : [])]);

    const restarted = createSessionStore({ bridge: harness.bridge });
    await restarted.start();
    expect(restarted.getSnapshot().profiles.find((p) => p.id === KID.id)).toMatchObject({
      name: 'June',
      band: 'band-3-5',
    });
  });

  it('retries a once-failing profile write on the unload path and persists June (3-5)', async () => {
    const { harness, session, flow, quitCalls } = await setupSessionStack(factory);
    const writeGate = deferred<void>();
    const writeStarted = deferred<void>();
    let profileWrites = 0;
    const realWrite = harness.bridge.documents.write.bind(harness.bridge.documents);
    vi.spyOn(harness.bridge.documents, 'write').mockImplementation(async (name, text) => {
      if (name === documentNames.profiles) {
        profileWrites += 1;
        if (profileWrites === 1) {
          writeStarted.resolve();
          await writeGate.promise;
          throw new BridgeError('io', 'temporary failure');
        }
      }
      return realWrite(name, text);
    });

    session.updateProfile(KID.id, { name: 'June', band: 'band-3-5' });
    await writeStarted.promise;

    expect(flow.unloadRequested()).toBe(true);
    await settle();
    expect(quitCalls).not.toContain('quit');

    writeGate.resolve();
    await vi.waitFor(() => expect(profileWrites).toBe(2));
    await vi.waitFor(() => expect(session.hasPendingWork()).toBe(false));
    await vi.waitFor(() => expect(quitCalls).toEqual(harness.canQuit ? ['quit'] : []));
    expect(flow.unloadRequested()).toBe(false);

    const restarted = createSessionStore({ bridge: harness.bridge });
    await restarted.start();
    expect(restarted.getSnapshot().profiles.find((p) => p.id === KID.id)).toMatchObject({
      name: 'June',
      band: 'band-3-5',
    });
  });

  it('stays open once with saveProblem when a profile write keeps failing, then quits on the next close', async () => {
    const { harness, session, flow, quitCalls } = await setupSessionStack(factory);
    let profileWrites = 0;
    const realWrite = harness.bridge.documents.write.bind(harness.bridge.documents);
    vi.spyOn(harness.bridge.documents, 'write').mockImplementation(async (name, text) => {
      if (name === documentNames.profiles) {
        profileWrites += 1;
        throw new BridgeError('io', 'disk full');
      }
      return realWrite(name, text);
    });

    session.updateProfile(KID.id, { name: 'June', band: 'band-3-5' });
    expect(await flow.closeRequested({ kioskLock: false })).toBe(false);
    expect(profileWrites).toBeGreaterThanOrEqual(2);
    expect(session.getSnapshot().saveProblem).toMatchObject({ target: documentNames.profiles, code: 'io' });
    expect(quitCalls).toEqual(['ack']);

    // Second close quits on desktop even though the write keeps failing.
    expect(await flow.closeRequested({ kioskLock: false })).toBe(harness.canQuit);
    expect(quitCalls).toEqual(harness.canQuit ? ['ack', 'ack', 'quit'] : ['ack', 'ack']);
  });
});
