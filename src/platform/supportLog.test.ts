// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fileLogStore } from '../../electron/main/appLog.ts';
import { handleBridgeCall, type BridgeImplementation } from '../../electron/main/bridgeHandlers.ts';
import { createFileStore } from '../../electron/main/fileStore.ts';
import { createFakeBridge } from '../app/session/testing/fakeBridge.ts';
import { createSupportLog, recordBridgeFailure } from '../core/platform/supportLog.ts';
import { createBrowserBridge } from './browserBridge.ts';
import { createFakeIdb, stubFakeKeyRange } from './testing/fakeIndexedDb.ts';

const NAME = 'Zelda Secretname';
const PROFILE_ID = 'k1d-7f3a';
const PROFILES = JSON.stringify({ version: 1, profiles: [{ id: PROFILE_ID, name: NAME }] });

const folders: string[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })));
});

/** The main process as index.ts wires it, over real files. */
async function desktop() {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'wkc-log-'));
  folders.push(folder);
  const log = createSupportLog({
    store: fileLogStore(path.join(folder, 'support.log')),
    appVersion: '0.4.0',
    system: 'linux',
    now: () => 0,
  });
  const data = path.join(folder, 'data');
  const store = createFileStore(data);
  const rest = createFakeBridge().bridge;
  const bridge: BridgeImplementation = {
    ...rest,
    documents: store.documents,
    pictures: store.pictures,
    support: { details: async () => log.details(), copyDetails: async () => 'copied' },
  };
  return {
    data,
    call: (method: string, ...args: unknown[]) =>
      handleBridgeCall(bridge, method, args, (failed, error) => recordBridgeFailure(log, failed, error)),
    details: () => log.details(),
  };
}

describe('the support log on the desktop', () => {
  it('records failed calls without the names and ids they carried', async () => {
    const { call, data, details } = await desktop();
    await call('documents.write', 'profiles', PROFILES);
    // Every one of these holds the name or the id somewhere the error could repeat it.
    await call('documents.write', `profile/${PROFILE_ID}/${NAME}`, PROFILES);
    await call('documents.write', 'profiles', `${NAME}${'x'.repeat(3_000_000)}`);
    await call('pictures.save', PROFILE_ID, { png: Uint8Array.of(1), thumbnail: Uint8Array.of(1), id: NAME });
    await call('pictures.list', NAME, 'gallery');
    // A file where a folder belongs makes the file system fail with the profile's path.
    await writeFile(path.join(data, 'profile'), NAME);
    const failed = await call('documents.write', `profile/${PROFILE_ID}/settings`, PROFILES);
    expect(failed.ok).toBe(false);

    expect(details()).toContain('method=documents.write code=invalid-argument');
    expect(details()).toContain('method=documents.write code=too-large');
    expect(details()).toContain('method=pictures.save code=invalid-argument');
    expect(details()).toContain('method=documents.write cause=E');
    expect(details()).not.toContain('Zelda');
    expect(details()).not.toContain(PROFILE_ID);
    expect(details()).not.toContain(data);
  });
});

/** The bridge a tablet or a browser runs, with its own storage for the log. */
function inPage() {
  stubFakeKeyRange();
  const stored = new Map<string, string>();
  const listeners = new Map<string, () => void>();
  const fake = {
    navigator: { platform: 'iPad', userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X)' },
    crypto: globalThis.crypto,
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    },
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test fake implements only the Window members browserBridge touches
  const window = fake as unknown as Window;
  const idb = createFakeIdb();
  const bridge = createBrowserBridge({ indexedDB: idb.factory, window, appVersion: '0.4.0', now: () => 0 });
  return { bridge, listeners };
}

describe('the support log in the page', () => {
  it('records failed calls, set-aside data, and page errors without any name or id', async () => {
    const { bridge, listeners } = inPage();
    const settings = `profile/${PROFILE_ID}/settings` as const;
    await bridge.documents.write(settings, PROFILES);
    await expect(bridge.documents.write('profiles', `${NAME}${'x'.repeat(3_000_000)}`)).rejects.toMatchObject({
      code: 'too-large',
    });
    await expect(bridge.pictures.list(NAME, 'gallery')).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(bridge.pictures.read(PROFILE_ID, 'gone', 'picture')).rejects.toMatchObject({ code: 'not-found' });
    await bridge.documents.setAside(settings);
    listeners.get('error')?.();

    const details = await bridge.support.details();
    expect(details.split('\n')).toEqual([
      'Wild Kids - Computers 0.4.0, mac 18.5',
      '1970-01-01T00:00:00.000Z 0.4.0 started',
      '1970-01-01T00:00:00.000Z 0.4.0 bridge-failed method=documents.write code=too-large',
      '1970-01-01T00:00:00.000Z 0.4.0 bridge-failed method=pictures.list code=invalid-argument',
      '1970-01-01T00:00:00.000Z 0.4.0 data-set-aside document=settings',
      '1970-01-01T00:00:00.000Z 0.4.0 page-error',
      '',
    ]);
  });
});
