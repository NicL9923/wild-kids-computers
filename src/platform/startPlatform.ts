import type { SessionStatus } from '../app/session/sessionStore.ts';
import type { DocumentStore } from '../core/platform/bridge.ts';
import { documentNames } from '../core/platform/names.ts';
import { parseDocument } from '../core/storage/document.ts';
import { appDocument, type AppDocument } from '../core/storage/schemas.ts';
import { playThroughSilentSwitch } from './audioSession.ts';
import type { DeviceTraitsStore } from './deviceTraits.ts';
import { findIosHost } from './iosHost.ts';
import { keepPageInPlaceAfterTyping } from './keyboardScroll.ts';
import { keepViewportFitted } from './viewportFit.ts';
import './touch.css';

/** What startup needs of the session store. */
interface PlatformSession {
  updateApp(update: { parentPin: null }): void;
  flush(): Promise<void>;
  subscribe(listener: () => void): () => void;
  getSnapshot(): { readonly status: SessionStatus; readonly app: Pick<AppDocument, 'parentPin'> };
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
 * Resolves once there is nothing left of the parent PIN a reset removed: it is gone from disk,
 * however many tries the write takes, or a parent has set a new one, which the old request must
 * never touch.
 */
function oldPinGone(session: PlatformSession, documents: Pick<DocumentStore, 'read'>): Promise<void> {
  return new Promise((resolve) => {
    const look = async () => {
      try {
        if (session.getSnapshot().app.parentPin === null && !(await pinRemoved(documents))) return;
      } catch {
        return; // The next change of the session looks again.
      }
      stop();
      resolve();
    };
    // A write that lands after failing changes the session, and so does a new PIN.
    const stop = session.subscribe(() => void look());
    // A flush also ends when a write failed, so the disk says whether the PIN is gone.
    void session.flush().then(look);
  });
}

/**
 * What the page does for the device it is on, once, before the first screen:
 *
 * - marks <html> with data-host and data-device for the styles;
 * - on a phone or tablet, fits the viewport to the layout, and puts the page back in place after
 *   the software keyboard;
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
  const desktop = traits.get().device === 'desktop';
  const stopFitting = desktop ? undefined : keepViewportFitted(page);
  const stopPuttingBack = desktop ? undefined : keepPageInPlaceAfterTyping(page);

  const host = findIosHost(page);
  // The request is carried out but its switch is still on. From then on it is only turned off:
  // carrying it out again could take a PIN set since.
  let carriedOut = false;
  const resetPinIfAsked = async () => {
    if (host === null) return;
    try {
      if (!(await host.pinResetAsked())) {
        carriedOut = false;
        return;
      }
      if (!carriedOut) {
        session.updateApp({ parentPin: null });
        await oldPinGone(session, documents);
        carriedOut = true;
      }
      await host.finishPinReset();
      carriedOut = false;
    } catch {
      // The switch stays on in Settings, so coming back to the app asks again.
    }
  };
  // Asking waits for the app document to be open. A change queued before then would apply even
  // after the adult had turned the switch back off.
  let lookWanted = false;
  // One look at a time, so two never carry out the same request.
  let looked = Promise.resolve();
  const lookWhenOpen = () => {
    const { status } = session.getSnapshot();
    if (!lookWanted || status === 'loading' || status === 'unavailable') return;
    lookWanted = false;
    looked = looked.then(resetPinIfAsked);
  };
  const lookForPinReset = () => {
    lookWanted = true;
    lookWhenOpen();
  };
  const stopWaiting = session.subscribe(lookWhenOpen);
  lookForPinReset();

  // Hiding and unloading tell of one trip away with up to two events. A second save while the
  // first is still running, or after it failed, would only repeat its work and its words.
  let away = false;
  let saving = false;
  let saveAgain = false;
  const save = async () => {
    saving = true;
    try {
      let finished: boolean;
      do {
        saveAgain = false;
        finished = await work.finish();
        await session.flush();
        // Away again since this save began, perhaps with something new.
      } while (finished && saveAgain);
    } finally {
      saving = false;
    }
  };
  const leave = () => {
    if (away) return;
    away = true;
    if (saving) saveAgain = true;
    else void save();
  };
  const comeBack = () => {
    away = false;
    // The save asked for by a second trip away is moot: it would lift the pen of a child who is
    // drawing again. New work saves itself, and the next trip away saves too.
    saveAgain = false;
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') return leave();
    comeBack();
    lookForPinReset();
  };
  document.addEventListener('visibilitychange', onVisibility);
  page.addEventListener('pagehide', leave);
  page.addEventListener('pageshow', comeBack);

  return () => {
    stopMarking();
    stopFitting?.();
    stopPuttingBack?.();
    stopWaiting();
    document.removeEventListener('visibilitychange', onVisibility);
    page.removeEventListener('pagehide', leave);
    page.removeEventListener('pageshow', comeBack);
  };
}
