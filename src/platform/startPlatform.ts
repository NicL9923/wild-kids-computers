import { playThroughSilentSwitch } from './audioSession.ts';
import type { DeviceTraitsStore } from './deviceTraits.ts';
import { findIosHost } from './iosHost.ts';
import { keepViewportFitted } from './viewportFit.ts';
import './touch.css';

/** What startup needs of the session store. */
interface PlatformSession {
  updateApp(update: { parentPin: null }): void;
  flush(): Promise<void>;
}

/** What startup needs of the unsaved work screens hold, such as a picture. */
interface UnsavedWork {
  finish(): Promise<boolean>;
}

/**
 * What the page does for the device it is on, once, before the first screen:
 *
 * - marks <html> with data-host and data-device for the styles;
 * - on a phone or tablet, fits the viewport to the layout;
 * - plays sound even with an iPhone's silent switch on;
 * - saves when the page leaves the screen, since a phone may then end it without a word. The
 *   desktop app has its own quit flow;
 * - on iOS, removes the parent PIN when an adult asked for that in the Settings app.
 *
 * Returns a function that undoes the listeners. Call it after the session has started.
 */
export function startPlatform(
  page: Window,
  traits: DeviceTraitsStore,
  session: PlatformSession,
  work: UnsavedWork,
): () => void {
  const { document } = page;
  playThroughSilentSwitch(page.navigator);

  const mark = () => {
    const { host, device } = traits.get();
    document.documentElement.dataset.host = host;
    document.documentElement.dataset.device = device;
  };
  mark();
  const stopMarking = traits.subscribe(mark);
  // The desktop app fits its window from the main process.
  const stopFitting = traits.get().device === 'desktop' ? undefined : keepViewportFitted(page);

  const host = findIosHost(page);
  const resetPinIfAsked = async () => {
    try {
      if (await host?.takePinReset()) session.updateApp({ parentPin: null });
    } catch {
      // The switch stays on in Settings, so the next start asks again.
    }
  };
  void resetPinIfAsked();

  const save = async () => {
    if (traits.get().host === 'electron') return;
    await work.finish();
    await session.flush();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') void save();
    else void resetPinIfAsked();
  };
  const onPageHide = () => void save();
  document.addEventListener('visibilitychange', onVisibility);
  page.addEventListener('pagehide', onPageHide);

  return () => {
    stopMarking();
    stopFitting?.();
    document.removeEventListener('visibilitychange', onVisibility);
    page.removeEventListener('pagehide', onPageHide);
  };
}
