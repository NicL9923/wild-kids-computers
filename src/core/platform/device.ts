/**
 * What kind of device runs the app and what it can do. Screens ask these questions, through
 * usePlatform() or PlatformBridge.info(), instead of guessing from the operating system, so a
 * desktop-only control never shows where it cannot work.
 */

/** Where the renderer runs: the desktop app, the iPhone and iPad app, or a plain browser. */
export type AppHost = 'electron' | 'ios' | 'browser';

type DeviceKind = 'desktop' | 'tablet' | 'phone';

export interface DeviceTraits {
  host: AppHost;
  device: DeviceKind;
  /** On a phone or tablet this turns true once a real key is pressed, such as on an iPad keyboard. */
  hardwareKeyboard: boolean;
  /** A mouse or trackpad that can point at small things and hover. */
  precisePointer: boolean;
  /** The app can hold itself on screen and ask before closing. iOS has Guided Access instead. */
  kioskLock: boolean;
  fullscreen: boolean;
  /** The app can close itself. */
  quit: boolean;
}

export interface DeviceSignals {
  host: AppHost;
  /** The primary pointer is a finger: the CSS media query (pointer: coarse). */
  touchPrimary: boolean;
  /** The CSS media query (any-pointer: fine). */
  anyFinePointer: boolean;
  /** The shorter side of the screen, in CSS pixels. */
  screenShortSide: number;
  /** A key was pressed with no text field focused, which a software keyboard cannot do. */
  typedOnKeys: boolean;
}

/** Below this short side a touch screen is a phone. The largest iPhone is 440, the smallest iPad 744. */
const PHONE_SHORT_SIDE = 600;

export const DESKTOP_APP_TRAITS: DeviceTraits = Object.freeze({
  host: 'electron',
  device: 'desktop',
  hardwareKeyboard: true,
  precisePointer: true,
  kioskLock: true,
  fullscreen: true,
  quit: true,
});

export function describeDevice(signals: DeviceSignals): DeviceTraits {
  const { host } = signals;
  if (host === 'electron') return DESKTOP_APP_TRAITS;
  const handheld = host === 'ios' || signals.touchPrimary;
  let device: DeviceKind = 'desktop';
  if (handheld) device = signals.screenShortSide < PHONE_SHORT_SIDE ? 'phone' : 'tablet';
  return {
    host,
    device,
    hardwareKeyboard: !handheld || signals.typedOnKeys,
    precisePointer: signals.anyFinePointer,
    kioskLock: host !== 'ios',
    fullscreen: host !== 'ios',
    quit: false,
  };
}
