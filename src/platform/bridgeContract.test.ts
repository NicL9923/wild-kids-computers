import { mkdtemp, rm, utimes } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleBridgeCall, type BridgeImplementation } from '../../electron/main/bridgeHandlers.ts';
import { createFileStore } from '../../electron/main/fileStore.ts';
import { DESKTOP_APP_TRAITS } from '../core/platform/device.ts';
import { createFakeBridge } from '../app/session/testing/fakeBridge.ts';
import { BridgeError, type CloseRequest, type MenuCommand, type PlatformBridge } from '../core/platform/bridge.ts';
import { BRIDGE_METHODS, type WkBridgeIpc } from '../core/platform/ipc.ts';
import { MAX_DOCUMENT_BYTES, MAX_THUMBNAIL_BYTES } from '../core/platform/limits.ts';
import { RECENTLY_DELETED_MS } from '../core/platform/retention.ts';
import { createBrowserBridge } from './browserBridge.ts';
import { createElectronBridge } from './electronBridge.ts';
import { createFakeIdb, stubFakeKeyRange } from './testing/fakeIndexedDb.ts';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const png = (marker: number) => Uint8Array.from([...SIGNATURE, marker]);

async function rejection(pending: Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await pending;
  } catch (error) {
    if (error instanceof BridgeError) return { code: error.code, message: error.message };
    throw error;
  }
  throw new Error('Expected BridgeError, but call succeeded.');
}

/** Invokes a bridge method with untyped runtime arguments to exercise runtime guards. */
function callRaw(target: object, method: string, ...args: unknown[]): Promise<unknown> {
  const fn: unknown = Reflect.get(target, method);
  if (typeof fn !== 'function') throw new Error(`Missing method ${method}`);
  return Promise.resolve().then((): unknown => Reflect.apply(fn, target, args));
}

function buildIpc(
  impl: BridgeImplementation,
  events: {
    onCloseRequest?: WkBridgeIpc['onCloseRequest'];
    onMenuCommand?: WkBridgeIpc['onMenuCommand'];
  } = {},
): WkBridgeIpc {
  const ipc: Record<string, unknown> = {
    onCloseRequest: events.onCloseRequest ?? (() => () => undefined),
    onMenuCommand: events.onMenuCommand ?? (() => () => undefined),
  };
  for (const method of BRIDGE_METHODS) ipc[method] = (...args: unknown[]) => handleBridgeCall(impl, method, args);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- built dynamically from BRIDGE_METHODS so every IPC channel is covered
  return ipc as unknown as WkBridgeIpc;
}

/** Whether the call went through. A picture that is not where the call needs it is expected. */
async function attempt(call: () => Promise<unknown>): Promise<boolean> {
  try {
    await call();
    return true;
  } catch (error) {
    if (error instanceof BridgeError && error.code === 'not-found') return false;
    throw error;
  }
}

/** Where a test starts its clock, so ages are easy to reason about. */
const START = Date.UTC(2026, 10, 13, 12);
const DAY_MS = 24 * 60 * 60 * 1000;

/** A picture with something on it: far larger than blank paper. */
const painting = (marker: number) => Uint8Array.from([...SIGNATURE, ...Array.from({ length: 4_000 }, () => marker)]);

interface ContractHarness {
  bridge: PlatformBridge;
  /** The clock the store reads when it records a deletion. */
  setNow: (timestampMs: number) => void;
  /** Pin the timestamps of two gallery pictures to the exact same ms so tie-breaking runs. */
  pinPictureTimes: (profileId: string, ids: readonly string[], timestampMs: number) => Promise<void>;
  cleanup: () => Promise<void>;
}

/** Wires createElectronBridge -> handleBridgeCall -> createFileStore over a real temp directory. */
async function openElectronStack(options: { maxDeletedBytes?: number } = {}): Promise<ContractHarness> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-bridge-contract-'));
  let clock = START;
  const store = createFileStore(root, { now: () => clock, ...options });
  const impl: BridgeImplementation = {
    info: async () => ({ ...DESKTOP_APP_TRAITS, os: 'linux', appVersion: '0.1.0-test', isElectron: true }),
    documents: store.documents,
    pictures: store.pictures,
    works: store.works,
    window: {
      getState: async () => ({ fullscreen: false, kioskLock: false }),
      setFullscreen: async (on) => ({ fullscreen: on, kioskLock: false }),
      setKioskLock: async (on) => ({ fullscreen: on, kioskLock: on }),
      acknowledgeCloseRequest: async () => undefined,
      quit: async () => undefined,
    },
    output: {
      exportPicture: async () => 'saved',
      exportPictures: async () => 'saved',
      printPicture: async () => 'printed',
    },
    backup: { save: async () => 'saved', open: async () => null },
    support: { details: async () => '', copyDetails: async () => 'copied' },
  };

  return {
    bridge: createElectronBridge(buildIpc(impl)),
    setNow: (timestampMs) => {
      clock = timestampMs;
    },
    pinPictureTimes: async (profileId, ids, timestampMs) => {
      const date = new Date(timestampMs);
      for (const id of ids) {
        await utimes(path.join(root, 'profile', profileId, 'pictures', `${id}.png`), date, date);
      }
    },
    cleanup: () => rm(root, { recursive: true, force: true }),
  };
}

async function openFakeBridge(options: { maxDeletedBytes?: number } = {}): Promise<ContractHarness> {
  let clock = START;
  const fake = createFakeBridge({ strictPng: true, now: () => clock, ...options });
  return {
    bridge: fake.bridge,
    setNow: (timestampMs) => {
      clock = timestampMs;
    },
    pinPictureTimes: async () => undefined,
    cleanup: async () => undefined,
  };
}

async function openBrowserStack(options: { maxDeletedBytes?: number } = {}): Promise<ContractHarness> {
  stubFakeKeyRange();
  const idb = createFakeIdb();
  let clock = START;
  const fake = {
    navigator: { platform: 'Linux x86_64' },
    crypto: globalThis.crypto,
    addEventListener: () => undefined,
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test fake implements only the Window members browserBridge touches
  const window = fake as unknown as Window;
  return {
    bridge: createBrowserBridge({
      indexedDB: idb.factory,
      window,
      appVersion: '0.1.0-test',
      now: () => clock,
      ...options,
    }),
    setNow: (timestampMs) => {
      clock = timestampMs;
    },
    pinPictureTimes: async () => undefined,
    cleanup: async () => void vi.unstubAllGlobals(),
  };
}

const STACKS = [
  ['electron IPC + fileStore', openElectronStack],
  ['browser bridge', openBrowserStack],
  ['fakeBridge (strictPng)', openFakeBridge],
] as const;

describe.each(STACKS)('PlatformBridge shared contract (%s)', (_name, open) => {
  let harness: ContractHarness;

  beforeEach(async () => {
    harness = await open();
  });

  afterEach(async () => {
    await harness.cleanup();
  });

  it('rejects bad document names, non-string text, and oversized writes with the same codes', async () => {
    const { documents } = harness.bridge;
    expect(await rejection(callRaw(documents, 'read', '../app'))).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(callRaw(documents, 'write', 'profile/A/settings', '{}'))).toMatchObject({
      code: 'invalid-argument',
    });
    expect(await rejection(callRaw(documents, 'setAside', 'profile/p1/secrets'))).toMatchObject({
      code: 'invalid-argument',
    });
    expect(await rejection(callRaw(documents, 'write', 'app', 42))).toMatchObject({
      code: 'invalid-argument',
    });
    expect(await rejection(documents.write('app', 'x'.repeat(MAX_DOCUMENT_BYTES + 1)))).toMatchObject({
      code: 'too-large',
    });
    expect(await rejection(documents.removeProfile('../p1'))).toMatchObject({ code: 'invalid-argument' });
  });

  it('names an activity whose document is gone while its last good copy remains', async () => {
    const { documents } = harness.bridge;
    await documents.write('profile/p1/activity/maze', '{"version":1,"state":1}');
    await documents.write('profile/p1/activity/typing-course', '{"version":1,"state":2}');
    await documents.setAside('profile/p1/activity/maze');
    expect(await documents.read('profile/p1/activity/maze')).toBeNull();
    expect(await documents.activities('p1')).toEqual(['maze', 'typing-course']);
  });

  it('enforces strict picture save validation, caps, and buffer isolation', async () => {
    const { pictures } = harness.bridge;
    expect(await rejection(callRaw(pictures, 'save', 'p1', null))).toMatchObject({ code: 'invalid-argument' });
    expect(
      await rejection(callRaw(pictures, 'save', 'p1', { png: png(1), thumbnail: png(2), path: '/etc/x' })),
    ).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(pictures.save('p1', { png: png(1), thumbnail: Uint8Array.from([1, 2]) }))).toMatchObject({
      code: 'invalid-argument',
    });
    const bigThumb = new Uint8Array(MAX_THUMBNAIL_BYTES + 1);
    bigThumb.set(SIGNATURE);
    expect(await rejection(pictures.save('p1', { png: png(1), thumbnail: bigThumb }))).toMatchObject({
      code: 'too-large',
    });

    const inputPng = png(7);
    const inputThumb = png(8);
    const saved = await pictures.save('p1', { id: 'pic-1', png: inputPng, thumbnail: inputThumb });
    // Mutating caller buffers after save or read must not corrupt stored bytes.
    inputPng[8] = 99;
    inputThumb[8] = 99;
    const readBack = await pictures.read('p1', saved.id, 'picture');
    expect(readBack).toEqual(png(7));
    readBack[8] = 55;
    expect(await pictures.read('p1', saved.id, 'picture')).toEqual(png(7));
  });

  it('replays a copy without overwriting subsequent edits or reviving a trashed destination', async () => {
    const { pictures } = harness.bridge;
    await pictures.save('p1', { id: 'source', png: png(1), thumbnail: png(2) });
    const first = await pictures.copy('p1', 'source', 'clone');
    expect(first.id).toBe('clone');
    expect(await pictures.read('p1', 'clone', 'picture')).toEqual(png(1));
    const edited = await pictures.save('p1', { id: 'clone', png: png(3), thumbnail: png(4) });
    expect(await pictures.copy('p1', 'source', 'clone')).toEqual(edited);
    expect(await pictures.read('p1', 'clone', 'picture')).toEqual(png(3));
    expect(await pictures.read('p1', 'clone', 'thumbnail')).toEqual(png(4));
    await pictures.trash('p1', 'clone');
    expect(await rejection(pictures.copy('p1', 'source', 'clone'))).toMatchObject({ code: 'not-found' });
    expect(await pictures.list('p1', 'trash')).toEqual([edited]);
    expect((await pictures.list('p1', 'gallery')).map((item) => item.id)).toEqual(['source']);
  });

  it('rejects bad place/file/id arguments and breaks picture list ties by id ascending', async () => {
    const { pictures } = harness.bridge;
    await pictures.save('p1', { id: 'z-pic', png: png(1), thumbnail: png(2) });
    await pictures.save('p1', { id: 'a-pic', png: png(3), thumbnail: png(4) });
    await harness.pinPictureTimes('p1', ['z-pic', 'a-pic'], 5_000);

    expect((await pictures.list('p1', 'gallery')).map((item) => item.id)).toEqual(['a-pic', 'z-pic']);
    expect(await rejection(callRaw(pictures, 'list', 'p1', 'recycle'))).toMatchObject({
      code: 'invalid-argument',
    });
    expect(await rejection(callRaw(pictures, 'read', 'p1', 'a-pic', 'original'))).toMatchObject({
      code: 'invalid-argument',
    });
    expect(await rejection(pictures.copy('p1', 'a-pic', '../clone'))).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(pictures.copy('p1', 'a-pic', 'a-pic'))).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(pictures.copy('p1', '../a-pic'))).toMatchObject({ code: 'invalid-argument' });
  });
});

describe.each(STACKS)('saved documents that went bad (%s)', (_name, open) => {
  let harness: ContractHarness;

  beforeEach(async () => {
    harness = await open();
  });

  afterEach(async () => {
    await harness.cleanup();
  });

  it('keeps a copy of what was last written, which stays when the file is set aside', async () => {
    const { documents } = harness.bridge;
    expect(await documents.readBackup('profiles')).toBeNull();
    await documents.write('profiles', '{"version":1,"n":1}');
    await documents.write('profiles', '{"version":1,"n":2}');
    expect(await documents.setAside('profiles')).toBe(true);
    expect(await documents.read('profiles')).toBeNull();
    expect(await documents.readBackup('profiles')).toBe('{"version":1,"n":2}');
  });

  it('takes a newer file back only for a caller that reads its version', async () => {
    const { documents } = harness.bridge;
    const newer = '{"version":3}';
    await documents.write('profile/p1/settings', newer);
    await documents.setAside('profile/p1/settings', 3);
    await documents.write('profile/p1/settings', '{"version":2}');
    expect(await documents.read('profile/p1/settings', 2)).toBe('{"version":2}');
    expect(await documents.read('profile/p1/settings')).toBe('{"version":2}');
    expect(await documents.read('profile/p1/settings', 3)).toBe(newer);
    expect(await documents.read('profile/p1/settings', 3)).toBe(newer);
  });

  it('forgets the copy and the newer file of a removed profile', async () => {
    const { documents } = harness.bridge;
    await documents.write('profile/p1/progress', '{"version":2}');
    await documents.setAside('profile/p1/progress', 2);
    await documents.removeProfile('p1');
    expect(await documents.read('profile/p1/progress', 2)).toBeNull();
    expect(await documents.readBackup('profile/p1/progress')).toBeNull();
  });

  it('names every profile that has pictures, listed or not', async () => {
    const { documents, pictures } = harness.bridge;
    expect(await pictures.profiles()).toEqual([]);
    await pictures.save('zed', { png: png(1), thumbnail: png(1) });
    await pictures.save('amy', { png: png(1), thumbnail: png(1) });
    await documents.write('profile/bob/settings', '{}');
    expect(await pictures.profiles()).toEqual(['amy', 'zed']);
    await documents.removeProfile('zed');
    expect(await pictures.profiles()).toEqual(['amy']);
  });

  it('refuses a version that is not a whole number', async () => {
    const { documents } = harness.bridge;
    expect(await rejection(callRaw(documents, 'read', 'app', 1.5))).toMatchObject({ code: 'invalid-argument' });
    expect(await rejection(callRaw(documents, 'setAside', 'app', '2'))).toMatchObject({ code: 'invalid-argument' });
  });
});

describe.each(STACKS)('recently deleted pictures (%s)', (_name, open) => {
  let harness: ContractHarness;

  beforeEach(async () => {
    harness = await open();
  });

  afterEach(async () => {
    await harness.cleanup();
  });

  const ids = async (place: 'gallery' | 'trash' | 'deleted') =>
    (await harness.bridge.pictures.list('p1', place)).map((item) => item.id);

  async function paintAndPurge(id: string, marker = 1) {
    const { pictures } = harness.bridge;
    await pictures.save('p1', { id, png: painting(marker), thumbnail: png(marker) });
    await pictures.trash('p1', id);
    await pictures.purge('p1', id);
  }

  /**
   * The paintings held in any place, by their marker byte. Reading a thumbnail, unlike the picture,
   * does not count as opening it, so looking does not change what the store keeps.
   */
  async function keptPaintings(file: 'picture' | 'thumbnail' = 'picture'): Promise<number[]> {
    const { pictures } = harness.bridge;
    const found: number[] = [];
    for (const place of ['gallery', 'trash', 'deleted'] as const) {
      for (const item of await pictures.list('p1', place)) {
        const bytes = await pictures.read('p1', item.id, file);
        const marker = bytes[SIGNATURE.length] ?? 0;
        if (marker > 0 && (file === 'thumbnail' || bytes.length > 100)) found.push(marker);
      }
    }
    return found.toSorted((a, b) => a - b);
  }

  it('keeps a purged picture with its own date and the date it was deleted, and gives it back', async () => {
    const { pictures } = harness.bridge;
    await pictures.save('p1', { id: 'fox', png: painting(1), thumbnail: png(2) });
    const [saved] = await pictures.list('p1', 'gallery');
    await pictures.trash('p1', 'fox');
    harness.setNow(START + DAY_MS);
    await pictures.purge('p1', 'fox');

    expect(await ids('gallery')).toEqual([]);
    expect(await ids('trash')).toEqual([]);
    expect(await pictures.list('p1', 'deleted')).toEqual([
      { id: 'fox', updatedAt: saved?.updatedAt, deletedAt: START + DAY_MS },
    ]);
    expect(await pictures.read('p1', 'fox', 'picture')).toEqual(painting(1));
    expect(await pictures.read('p1', 'fox', 'thumbnail')).toEqual(png(2));

    expect(await pictures.restore('p1', 'fox')).toEqual(saved);
    expect(await ids('gallery')).toEqual(['fox']);
    expect(await ids('deleted')).toEqual([]);
    expect(await pictures.read('p1', 'fox', 'picture')).toEqual(painting(1));
  });

  it('lists the most recently deleted first', async () => {
    await paintAndPurge('a', 1);
    harness.setNow(START + 2 * DAY_MS);
    await paintAndPurge('b', 2);
    harness.setNow(START + DAY_MS);
    await paintAndPurge('c', 3);
    expect(await ids('deleted')).toEqual(['b', 'c', 'a']);
  });

  it('never brings back a deleted picture as a second copy through save or copy', async () => {
    const { pictures } = harness.bridge;
    await paintAndPurge('fox');
    await pictures.save('p1', { id: 'other', png: painting(2), thumbnail: png(2) });
    expect(await rejection(pictures.save('p1', { id: 'fox', png: painting(3), thumbnail: png(3) }))).toMatchObject({
      code: 'not-found',
    });
    expect(await rejection(pictures.copy('p1', 'other', 'fox'))).toMatchObject({ code: 'not-found' });
    expect(await rejection(pictures.copy('p1', 'fox'))).toMatchObject({ code: 'not-found' });
  });

  it('destroys a deleted picture only after 30 days', async () => {
    const { pictures } = harness.bridge;
    await paintAndPurge('old', 1);
    harness.setNow(START + RECENTLY_DELETED_MS);
    expect(await ids('deleted')).toEqual(['old']);
    harness.setNow(START + RECENTLY_DELETED_MS + 1);
    expect(await ids('deleted')).toEqual([]);
    expect(await rejection(pictures.read('p1', 'old', 'picture'))).toMatchObject({ code: 'not-found' });
    expect(await rejection(pictures.restore('p1', 'old'))).toMatchObject({ code: 'not-found' });
  });

  it('keeps a deleted picture when the clock is set back', async () => {
    await paintAndPurge('fox');
    harness.setNow(START - 400 * DAY_MS);
    expect(await ids('deleted')).toEqual(['fox']);
  });

  it('keeps the version a save replaces after the picture was opened', async () => {
    const { pictures } = harness.bridge;
    const original = await pictures.save('p1', { id: 'fox', png: painting(1), thumbnail: png(1) });
    await pictures.read('p1', 'fox', 'picture');
    await pictures.save('p1', { id: 'fox', png: painting(2), thumbnail: png(2) });
    // Later saves of the same visit add no more versions.
    await pictures.save('p1', { id: 'fox', png: painting(3), thumbnail: png(3) });

    expect(await keptPaintings()).toEqual([1, 3]);
    const [earlier] = await pictures.list('p1', 'deleted');
    expect(earlier).toMatchObject({ updatedAt: original.updatedAt });
    expect(await pictures.read('p1', earlier?.id ?? '', 'thumbnail')).toEqual(png(1));
  });

  it('keeps the version a save replaces when most of the picture is gone, as after Start over', async () => {
    const { pictures } = harness.bridge;
    await pictures.save('p1', { id: 'fox', png: painting(1), thumbnail: png(1) });
    await pictures.save('p1', { id: 'fox', png: png(9), thumbnail: png(9) });
    expect(await keptPaintings()).toEqual([1]);
  });

  it('adds no version for an ordinary autosave or a save of the same bytes', async () => {
    const { pictures } = harness.bridge;
    await pictures.save('p1', { id: 'fox', png: painting(1), thumbnail: png(1) });
    await pictures.save('p1', { id: 'fox', png: painting(2), thumbnail: png(2) });
    await pictures.read('p1', 'fox', 'thumbnail');
    await pictures.save('p1', { id: 'fox', png: painting(3), thumbnail: png(3) });
    await pictures.read('p1', 'fox', 'picture');
    await pictures.save('p1', { id: 'fox', png: painting(3), thumbnail: png(3) });
    expect(await ids('deleted')).toEqual([]);
  });

  it('keeps every painting through any mix of child-reachable calls', async () => {
    const { pictures } = harness.bridge;
    // A fixed pseudo-random walk, so a failure repeats.
    let seed = 1234;
    const random = (limit: number) => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % limit;
    };
    /** Paintings the app promised to keep, by their marker byte. */
    const promised = new Set<number>();
    /** The painting each picture id holds now, and whether it was opened since its last save. */
    const current = new Map<string, { marker: number; opened: boolean }>();
    let marker = 0;
    // Painting, opening, and restoring come up more often, so the walk overwrites real work and
    // does not end with every id deleted.
    const actions = [
      'paint',
      'paint',
      'paint',
      'startOver',
      'open',
      'open',
      'trash',
      'purge',
      'restore',
      'restore',
      'copy',
    ];
    const owed = () => [...promised, ...[...current.values()].map((picture) => picture.marker).filter((m) => m > 0)];
    for (let step = 0; step < 60; step += 1) {
      const id = `pic-${random(4)}`;
      const action = actions[random(actions.length)];
      const held = current.get(id);
      if (action === 'paint' && marker < 200) {
        marker += 1;
        const bytes = painting(marker);
        if (!(await attempt(() => pictures.save('p1', { id, png: bytes, thumbnail: png(marker) })))) continue;
        if (held !== undefined && held.marker > 0 && held.opened) promised.add(held.marker);
        current.set(id, { marker, opened: false });
      } else if (action === 'startOver') {
        if (!(await attempt(() => pictures.save('p1', { id, png: png(0), thumbnail: png(0) })))) continue;
        if (held !== undefined && held.marker > 0) promised.add(held.marker);
        current.set(id, { marker: 0, opened: false });
      } else if (action === 'open') {
        const listed = await ids('gallery');
        if (listed.includes(id) && (await attempt(() => pictures.read('p1', id, 'picture'))) && held !== undefined) {
          held.opened = true;
        }
        // Opening changes nothing stored, so there is nothing to check yet.
        continue;
      } else if (action === 'trash') {
        if (!(await attempt(() => pictures.trash('p1', id)))) continue;
      } else if (action === 'purge') {
        if (!(await attempt(() => pictures.purge('p1', id)))) continue;
      } else if (action === 'restore') {
        if (!(await attempt(() => pictures.restore('p1', id)))) continue;
      } else {
        const to = `pic-${random(4)}`;
        if (to === id) continue;
        const existed = current.has(to);
        if ((await attempt(() => pictures.copy('p1', id, to))) && !existed && held !== undefined) {
          current.set(to, { marker: held.marker, opened: false });
        }
      }
      const kept = new Set(await keptPaintings('thumbnail'));
      expect(
        owed().filter((wanted) => !kept.has(wanted)),
        `after step ${step}`,
      ).toEqual([]);
    }
    expect(promised.size).toBeGreaterThan(5);
    expect(await keptPaintings()).toEqual(expect.arrayContaining(owed()));
  });
});

describe.each(STACKS)('the size cap on recently deleted (%s)', (_name, open) => {
  it('destroys the oldest first and never the newest', async () => {
    const harness = await open({ maxDeletedBytes: 9_000 });
    const { pictures } = harness.bridge;
    try {
      for (const [index, id] of ['a', 'b', 'c'].entries()) {
        harness.setNow(START + index * DAY_MS);
        await pictures.save('p1', { id, png: painting(index + 1), thumbnail: png(1) });
        await pictures.trash('p1', id);
        await pictures.purge('p1', id);
      }
      expect((await pictures.list('p1', 'deleted')).map((item) => item.id)).toEqual(['c', 'b']);

      harness.setNow(START + 4 * DAY_MS);
      await pictures.save('p1', {
        id: 'huge',
        png: Uint8Array.from([...SIGNATURE, ...Array.from({ length: 20_000 }, () => 7)]),
        thumbnail: png(1),
      });
      await pictures.trash('p1', 'huge');
      await pictures.purge('p1', 'huge');
      expect((await pictures.list('p1', 'deleted')).map((item) => item.id)).toEqual(['huge']);
    } finally {
      await harness.cleanup();
    }
  });
});

describe('createElectronBridge event guards', () => {
  it('forwards optional deletionId and rejects invalid deletionId on trash and purge', async () => {
    const harness = await openElectronStack();
    try {
      const { pictures } = harness.bridge;
      await pictures.save('p1', { id: 'pic-a', png: png(1), thumbnail: png(2) });
      expect(await rejection(pictures.trash('p1', 'pic-a', '../bad'))).toMatchObject({ code: 'invalid-argument' });
      await pictures.trash('p1', 'pic-a', 'del-1');
      expect(await rejection(pictures.purge('p1', 'pic-a', 'UPPER'))).toMatchObject({ code: 'invalid-argument' });
      await pictures.purge('p1', 'pic-a', 'del-1');
      expect(await pictures.list('p1', 'trash')).toEqual([]);
    } finally {
      await harness.cleanup();
    }
  });

  it('defaults malformed close requests to kioskLock true and drops unknown menu commands', () => {
    let fireClose: ((request: unknown) => void) | undefined;
    let fireMenu: ((command: unknown) => void) | undefined;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test only invokes IPC event subscription, never bridge methods
    const emptyImpl = {} as BridgeImplementation;
    const ipc = buildIpc(emptyImpl, {
      onCloseRequest: (listener) => {
        fireClose = listener;
        return () => undefined;
      },
      onMenuCommand: (listener) => {
        fireMenu = listener;
        return () => undefined;
      },
    });

    const bridge = createElectronBridge(ipc);
    const closes: CloseRequest[] = [];
    const commands: MenuCommand[] = [];
    bridge.window.onCloseRequest((request) => closes.push(request));
    bridge.window.onMenuCommand((command) => commands.push(command));

    fireClose?.({ kioskLock: false });
    fireClose?.({ kioskLock: true });
    fireClose?.(null);
    fireClose?.({ kioskLock: 0 });
    expect(closes).toEqual([{ kioskLock: false }, { kioskLock: true }, { kioskLock: true }, { kioskLock: true }]);

    fireMenu?.('undo');
    fireMenu?.('delete-all');
    fireMenu?.('redo');
    expect(commands).toEqual(['undo', 'redo']);
  });
});
