import type { DocumentStore } from '../core/platform/bridge.ts';
import { documentNames } from '../core/platform/names.ts';
import { parseDocument } from '../core/storage/document.ts';
import { appDocument } from '../core/storage/schemas.ts';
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

/** Whether the saved app document, as it is on disk now, holds no parent PIN. */
async function pinRemoved(documents: Pick<DocumentStore, 'read'>): Promise<boolean> {
  const text = await documents.read(documentNames.app);
  if (text === null) return true;
  const saved = parseDocument(text, appDocument);
  return saved.ok && saved.value.parentPin === null;
}

/**
 * What the page does for the device it is on, once, before the first screen:
 *
 * - marks <html> with data-host and data-device for the styles;
 * - on a phone or tablet, fits the viewport to the layout;
 * - plays sound even with an iPhone's silent switch on;
 * - saves when the app is hidden or the page is unloaded, once for each trip away, since a phone
 *   may then end it without a word. This is the only listener that saves on hide: screens hold
 *   their unsaved work in quitWork and this asks for it, on every device;
 * - on iOS, removes the parent PIN when an adult asked for that in the Settings app.
 *
 * Returns a function that undoes the listeners. Call it after the session has started.
 */
export function startPlatform(
  page: Window,
  traits: DeviceTraitsStore,
  session: PlatformSession,
  work: UnsavedWork,
  documents: Pick<DocumentStore, 'read'>,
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
      if (host === null || !(await host.pinResetAsked())) return;
      session.updateApp({ parentPin: null });
      // A flush also ends when a write failed, so the disk says whether the PIN is gone.
      await session.flush();
      if (await pinRemoved(documents)) await host.finishPinReset();
    } catch {
      // The switch stays on in Settings, so the next start asks again.
    }
  };
  void resetPinIfAsked();

  const save = async () => {
    await work.finish();
    await session.flush();
  };
  // Hiding and unloading tell of one trip away with up to two events. A second save while the
  // first is still running, or after it failed, would only repeat its work and its words.
  let away = false;
  const leave = () => {
    if (away) return;
    away = true;
    void save();
  };
  const comeBack = () => {
    away = false;
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') return leave();
    comeBack();
    void resetPinIfAsked();
  };
  document.addEventListener('visibilitychange', onVisibility);
  page.addEventListener('pagehide', leave);
  page.addEventListener('pageshow', comeBack);

  return () => {
    stopMarking();
    stopFitting?.();
    document.removeEventListener('visibilitychange', onVisibility);
    page.removeEventListener('pagehide', leave);
    page.removeEventListener('pageshow', comeBack);
  };
}
