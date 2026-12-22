// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { BridgeError } from '../core/platform/bridge.ts';
import { findIosHost } from './iosHost.ts';

function hostAnswering(answer: (message: unknown) => unknown) {
  const postMessage = vi.fn<(message: unknown) => Promise<unknown>>(async (message) => answer(message));
  vi.stubGlobal('webkit', { messageHandlers: { wkHost: { postMessage } } });
  const host = findIosHost(window);
  if (host === null) throw new Error('Expected a host.');
  return { host, postMessage };
}

const typeOf = (message: unknown): unknown =>
  typeof message === 'object' && message !== null ? Reflect.get(message, 'type') : undefined;

const bytes = Uint8Array.from([0, 1, 2, 253, 254, 255]);
const base64 = 'AAEC/f7/';

describe('the iOS host', () => {
  it('is absent everywhere but in the app', () => {
    expect(findIosHost(window)).toBeNull();
    vi.stubGlobal('webkit', { messageHandlers: {} });
    expect(findIosHost(window)).toBeNull();
  });

  it('sends each call as one typed message with bytes as base64', async () => {
    const { host, postMessage } = hostAnswering((message) => {
      const type = typeOf(message);
      if (type === 'printPicture') return { result: 'printed' };
      if (type === 'openBackup') return { data: base64 };
      if (type === 'pinResetAsked') return { reset: true };
      if (type === 'finishPinReset') return {};
      return { result: 'saved' };
    });
    expect(await host.savePictures([{ name: 'One.png', bytes }])).toBe('saved');
    expect(await host.printPicture(bytes)).toBe('printed');
    expect(await host.saveBackup('Family.zip', bytes)).toBe('saved');
    expect(await host.openBackup()).toEqual(bytes);
    expect(await host.pinResetAsked()).toBe(true);
    await host.finishPinReset();
    expect(postMessage.mock.calls.map(([message]) => message)).toEqual([
      { type: 'savePictures', pictures: [{ name: 'One.png', data: base64 }] },
      { type: 'printPicture', data: base64 },
      { type: 'saveBackup', name: 'Family.zip', data: base64 },
      { type: 'openBackup' },
      { type: 'pinResetAsked' },
      { type: 'finishPinReset' },
    ]);
  });

  it('passes a cancel through', async () => {
    const { host } = hostAnswering((message) =>
      typeOf(message) === 'openBackup' ? { data: null } : { result: 'cancelled' },
    );
    expect(await host.savePictures([{ name: 'One.png', bytes }])).toBe('cancelled');
    expect(await host.printPicture(bytes)).toBe('cancelled');
    expect(await host.openBackup()).toBeNull();
  });

  it.each([
    ['nothing', undefined],
    ['another word', { result: 'maybe' }],
    ['bytes that are not base64', { data: '%%%' }],
  ])('refuses a reply with %s', async (_name, reply) => {
    const { host } = hostAnswering(() => reply);
    await expect(host.savePictures([])).rejects.toBeInstanceOf(BridgeError);
    await expect(host.openBackup()).rejects.toBeInstanceOf(BridgeError);
    await expect(host.pinResetAsked()).rejects.toBeInstanceOf(BridgeError);
  });

  it.each([
    ['too-large: The backup is over the limit.', 'too-large'],
    ['invalid-argument: Unknown message.', 'invalid-argument'],
    ['storage-full: No space.', 'storage-full'],
    ['something unexpected', 'io'],
  ])('turns the native error %j into %s', async (message, code) => {
    const { host } = hostAnswering(() => {
      throw new Error(message);
    });
    await expect(host.printPicture(bytes)).rejects.toMatchObject({ name: 'BridgeError', code });
  });
});
