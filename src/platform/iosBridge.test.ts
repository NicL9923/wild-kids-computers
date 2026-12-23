// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { BridgeError } from '../core/platform/bridge.ts';
import { IOS_MAX_EXPORT_PICTURES, IOS_MAX_TRANSFER_BYTES, MAX_PICTURE_BYTES } from '../core/platform/limits.ts';
import { createIosBridge } from './iosBridge.ts';
import type { IosHost } from './iosHost.ts';

const png = (marker: number) => Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, marker]);

function setup() {
  const host = {
    savePictures: vi.fn<IosHost['savePictures']>(async () => 'saved'),
    printPicture: vi.fn<IosHost['printPicture']>(async () => 'printed'),
    saveBackup: vi.fn<IosHost['saveBackup']>(async () => 'cancelled'),
    openBackup: vi.fn<IosHost['openBackup']>(async () => png(9)),
    pinResetAsked: vi.fn<IosHost['pinResetAsked']>(async () => false),
    finishPinReset: vi.fn<IosHost['finishPinReset']>(async () => undefined),
  };
  const bridge = createIosBridge({ host, indexedDB: window.indexedDB, window, appVersion: '9.9.9' });
  return { host, bridge };
}

describe('the iOS bridge', () => {
  it('names the platform, with no kiosk lock, fullscreen, or quit', async () => {
    const { bridge } = setup();
    expect(await bridge.info()).toMatchObject({
      host: 'ios',
      appVersion: '9.9.9',
      isElectron: false,
      kioskLock: false,
      fullscreen: false,
      quit: false,
    });
  });

  it('leaves the window alone, since the app always fills it and never closes itself', async () => {
    const { bridge } = setup();
    const close = vi.spyOn(window, 'close');
    const fullscreen = vi.fn<() => Promise<void>>();
    document.documentElement.requestFullscreen = fullscreen;
    const still = { fullscreen: false, kioskLock: false };
    expect(await bridge.window.setKioskLock(true)).toEqual(still);
    expect(await bridge.window.setFullscreen(true)).toEqual(still);
    expect(await bridge.window.getState()).toEqual(still);
    await bridge.window.quit();
    expect(close).not.toHaveBeenCalled();
    expect(fullscreen).not.toHaveBeenCalled();
    // @ts-expect-error a caller without types still gets the same refusal as on the desktop
    await expect(bridge.window.setKioskLock('yes')).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });

  it('hands one exported picture to the native host under its file name', async () => {
    const { bridge, host } = setup();
    expect(await bridge.output.exportPicture(png(1), 'My picture')).toBe('saved');
    expect(host.savePictures).toHaveBeenCalledWith([{ name: 'My picture.png', bytes: png(1) }]);
    expect(await bridge.output.printPicture(png(2))).toBe('printed');
    expect(host.printPicture).toHaveBeenCalledWith(png(2));
  });

  it('saves a batch in one call, keeping two pictures with one name apart', async () => {
    const { bridge, host } = setup();
    const pictures = [
      { png: png(1), fileStem: 'Painting' },
      { png: png(2), fileStem: 'painting' },
      { png: png(3), fileStem: 'Painting' },
    ];
    expect(await bridge.output.exportPictures(pictures)).toBe('saved');
    expect(host.savePictures).toHaveBeenCalledTimes(1);
    expect(host.savePictures.mock.calls[0]?.[0].map((file) => file.name)).toEqual([
      'Painting.png',
      'painting 2.png',
      'Painting 3.png',
    ]);
  });

  it.each([
    ['a path for a name', png(1), '../escape', 'invalid-argument'],
    ['bytes that are not a PNG', Uint8Array.from([1, 2]), 'Fine', 'invalid-argument'],
    ['a picture over the cap', new Uint8Array(MAX_PICTURE_BYTES + 1), 'Fine', 'too-large'],
  ])('never sends the host %s', async (_name, bytes, stem, code) => {
    const { bridge, host } = setup();
    await expect(bridge.output.exportPicture(bytes, stem)).rejects.toMatchObject({ code });
    await expect(bridge.output.exportPictures([{ png: bytes, fileStem: stem }])).rejects.toMatchObject({ code });
    expect(host.savePictures).not.toHaveBeenCalled();
  });

  // Sent anyway, the page would hold the whole thing again as base64 before the app refused it,
  // which can end the page on a small device.
  it('says a backup or a share is too large before sending the host any of it', async () => {
    const { bridge, host } = setup();
    const over = new Uint8Array(IOS_MAX_TRANSFER_BYTES + 1);
    await expect(bridge.backup.save(over, 'Family')).rejects.toMatchObject({ code: 'too-large' });
    const large = new Uint8Array(MAX_PICTURE_BYTES);
    large.set(png(1));
    const heavy = Array.from({ length: IOS_MAX_TRANSFER_BYTES / MAX_PICTURE_BYTES + 1 }, () => ({
      png: large,
      fileStem: 'Painting',
    }));
    await expect(bridge.output.exportPictures(heavy)).rejects.toMatchObject({ code: 'too-large' });
    const many = Array.from({ length: IOS_MAX_EXPORT_PICTURES + 1 }, () => ({ png: png(1), fileStem: 'Painting' }));
    await expect(bridge.output.exportPictures(many)).rejects.toMatchObject({ code: 'too-large' });
    expect(host.saveBackup).not.toHaveBeenCalled();
    expect(host.savePictures).not.toHaveBeenCalled();
  });

  it('sends a backup and a share that are exactly as large as the app takes', async () => {
    const { bridge, host } = setup();
    expect(await bridge.backup.save(new Uint8Array(IOS_MAX_TRANSFER_BYTES), 'Family')).toBe('cancelled');
    const many = Array.from({ length: IOS_MAX_EXPORT_PICTURES }, () => ({ png: png(1), fileStem: 'Painting' }));
    expect(await bridge.output.exportPictures(many)).toBe('saved');
    expect(host.saveBackup).toHaveBeenCalledOnce();
    expect(host.savePictures).toHaveBeenCalledOnce();
  });

  it('refuses a batch with nothing in it', async () => {
    const { bridge, host } = setup();
    await expect(bridge.output.exportPictures([])).rejects.toMatchObject({ code: 'invalid-argument' });
    expect(host.savePictures).not.toHaveBeenCalled();
  });

  it('notes a failure of the native host in the support log, without its message', async () => {
    const { bridge, host } = setup();
    host.savePictures.mockRejectedValue(new BridgeError('io', 'Ada and her secret picture'));
    await expect(bridge.output.exportPicture(png(1), 'Ada')).rejects.toMatchObject({ code: 'io' });
    const details = await bridge.support.details();
    expect(details).toContain('output.exportPicture');
    expect(details).not.toContain('Ada');
  });

  it('saves and opens a backup through the document picker', async () => {
    const { bridge, host } = setup();
    expect(await bridge.backup.save(png(4), 'Wild Kids backup')).toBe('cancelled');
    expect(host.saveBackup).toHaveBeenCalledWith('Wild Kids backup.zip', png(4));
    expect(await bridge.backup.open()).toEqual(png(9));
    await expect(bridge.backup.save(png(4), 'a/b')).rejects.toMatchObject({ code: 'invalid-argument' });
  });
});
