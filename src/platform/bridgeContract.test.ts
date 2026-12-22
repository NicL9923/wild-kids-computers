import { mkdtemp, rm, utimes } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { handleBridgeCall, type BridgeImplementation } from '../../electron/main/bridgeHandlers.ts';
import { createFileStore } from '../../electron/main/fileStore.ts';
import { DESKTOP_APP_TRAITS } from '../core/platform/device.ts';
import { createFakeBridge } from '../app/session/testing/fakeBridge.ts';
import { BridgeError, type CloseRequest, type MenuCommand, type PlatformBridge } from '../core/platform/bridge.ts';
import { BRIDGE_METHODS, type WkBridgeIpc } from '../core/platform/ipc.ts';
import { MAX_DOCUMENT_BYTES, MAX_THUMBNAIL_BYTES } from '../core/platform/limits.ts';
import { createElectronBridge } from './electronBridge.ts';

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
  return Promise.resolve().then(() => Reflect.apply(fn, target, args));
}

function buildIpc(
  impl: BridgeImplementation,
  events: {
    onCloseRequest?: WkBridgeIpc['onCloseRequest'];
    onMenuCommand?: WkBridgeIpc['onMenuCommand'];
  } = {},
): WkBridgeIpc {
  const entries = BRIDGE_METHODS.map((method) => [
    method,
    (...args: unknown[]) => handleBridgeCall(impl, method, args),
  ]);
  return Reflect.apply(Object.assign, undefined, [
    Object.fromEntries(entries),
    {
      onCloseRequest: events.onCloseRequest ?? (() => () => undefined),
      onMenuCommand: events.onMenuCommand ?? (() => () => undefined),
    },
  ]);
}

interface ContractHarness {
  bridge: PlatformBridge;
  /** Pin the timestamps of two gallery pictures to the exact same ms so tie-breaking runs. */
  pinPictureTimes: (profileId: string, ids: readonly string[], timestampMs: number) => Promise<void>;
  cleanup: () => Promise<void>;
}

/** Wires createElectronBridge -> handleBridgeCall -> createFileStore over a real temp directory. */
async function openElectronStack(): Promise<ContractHarness> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wkc-bridge-contract-'));
  const store = createFileStore(root);
  const impl: BridgeImplementation = {
    info: async () => ({ ...DESKTOP_APP_TRAITS, os: 'linux', appVersion: '0.1.0-test', isElectron: true }),
    documents: store.documents,
    pictures: store.pictures,
    window: {
      getState: async () => ({ fullscreen: false, kioskLock: false }),
      setFullscreen: async (on) => ({ fullscreen: on, kioskLock: false }),
      setKioskLock: async (on) => ({ fullscreen: on, kioskLock: on }),
      acknowledgeCloseRequest: async () => undefined,
      quit: async () => undefined,
    },
    output: {
      exportPicture: async () => 'saved',
      printPicture: async () => 'printed',
    },
  };

  return {
    bridge: createElectronBridge(buildIpc(impl)),
    pinPictureTimes: async (profileId, ids, timestampMs) => {
      const date = new Date(timestampMs);
      for (const id of ids) {
        await utimes(path.join(root, 'profile', profileId, 'pictures', `${id}.png`), date, date);
      }
    },
    cleanup: () => rm(root, { recursive: true, force: true }),
  };
}

async function openFakeBridge(): Promise<ContractHarness> {
  const fake = createFakeBridge({ strictPng: true, now: () => 5_000 });
  return {
    bridge: fake.bridge,
    pinPictureTimes: async () => undefined,
    cleanup: async () => undefined,
  };
}

describe.each([
  ['electron IPC + fileStore', openElectronStack],
  ['fakeBridge (strictPng)', openFakeBridge],
] as const)('PlatformBridge shared contract (%s)', (_name, open) => {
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
    const emptyImpl: BridgeImplementation = Reflect.apply(Object.assign, undefined, [{}]);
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
