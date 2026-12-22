import { describe, expect, it } from 'vitest';
import { describeDevice, DESKTOP_APP_TRAITS, type DeviceSignals } from './device.ts';

const signals = (over: Partial<DeviceSignals>): DeviceSignals => ({
  host: 'browser',
  touchPrimary: false,
  anyFinePointer: true,
  screenShortSide: 1080,
  typedOnKeys: false,
  ...over,
});

describe('describeDevice', () => {
  it('gives the desktop app every desktop control', () => {
    expect(describeDevice(signals({ host: 'electron' }))).toEqual(DESKTOP_APP_TRAITS);
    expect(DESKTOP_APP_TRAITS).toMatchObject({
      device: 'desktop',
      hardwareKeyboard: true,
      precisePointer: true,
      kioskLock: true,
      fullscreen: true,
      quit: true,
    });
  });

  it('keeps the desktop app a desktop on a touch laptop', () => {
    const traits = describeDevice(signals({ host: 'electron', touchPrimary: true, screenShortSide: 500 }));
    expect(traits.device).toBe('desktop');
  });

  it.each([
    ['an iPhone', 402, 'phone'],
    ['the smallest iPhone', 375, 'phone'],
    ['an iPad mini', 744, 'tablet'],
    ['a large iPad', 1032, 'tablet'],
  ] as const)('reads %s as a %s', (_name, screenShortSide, device) => {
    const traits = describeDevice(signals({ host: 'ios', touchPrimary: true, anyFinePointer: false, screenShortSide }));
    expect(traits).toEqual({
      host: 'ios',
      device,
      hardwareKeyboard: false,
      precisePointer: false,
      // Guided Access is the operating system's job, and iOS apps neither quit nor leave fullscreen.
      kioskLock: false,
      fullscreen: false,
      quit: false,
    });
  });

  it('notices a trackpad and a keyboard on an iPad', () => {
    const traits = describeDevice(
      signals({ host: 'ios', touchPrimary: true, anyFinePointer: true, screenShortSide: 820, typedOnKeys: true }),
    );
    expect(traits).toMatchObject({ device: 'tablet', hardwareKeyboard: true, precisePointer: true, kioskLock: false });
  });

  it('reads a mouse browser as a desktop with a keyboard, which cannot quit', () => {
    expect(describeDevice(signals({}))).toMatchObject({
      host: 'browser',
      device: 'desktop',
      hardwareKeyboard: true,
      precisePointer: true,
      kioskLock: true,
      fullscreen: true,
      quit: false,
    });
  });

  it('reads a touch browser by its screen', () => {
    const phone = describeDevice(signals({ touchPrimary: true, anyFinePointer: false, screenShortSide: 390 }));
    expect(phone).toMatchObject({ device: 'phone', hardwareKeyboard: false, precisePointer: false });
    expect(describeDevice(signals({ touchPrimary: true, screenShortSide: 800 })).device).toBe('tablet');
  });
});
