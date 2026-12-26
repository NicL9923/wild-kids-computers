import path from 'node:path';
import {
  app,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  powerMonitor,
  protocol,
  session,
  type BrowserWindow,
  type MessageBoxOptions,
} from 'electron';
import {
  BRIDGE_METHODS,
  channelFor,
  CLOSE_REQUEST_CHANNEL,
  MENU_COMMAND_CHANNEL,
} from '../../src/core/platform/ipc.ts';
import { FIRST_SCREEN_LINE, FIRST_SCREEN_MARK, PAGE_ERROR_LINE } from '../../src/core/platform/firstScreen.ts';
import { createSupportLog, recordBridgeFailure, systemLabel } from '../../src/core/platform/supportLog.ts';
import { fileLogStore } from './appLog.ts';
import { appMenuTemplate } from './appMenu.ts';
import { KeyedQueue } from './atomicWrite.ts';
import { DESKTOP_APP_TRAITS } from '../../src/core/platform/device.ts';
import { handleBridgeCall, isTrustedSender, originOf, type BridgeImplementation } from './bridgeHandlers.ts';
import { BUNDLE_SCHEME, createPrintStore, registerBundleProtocol } from './bundleProtocol.ts';
import { guardContents } from './contentsGuard.ts';
import { createFileStore } from './fileStore.ts';
import { createMainWindow } from './mainWindow.ts';
import { applyNetworkSwitches, hardenSession, sessionControls } from './networkBlock.ts';
import { applyPageSwitches } from './pageSwitches.ts';
import { resolvePicturesDir } from './outputChecks.ts';
import { createPageRecovery, CRASH_MESSAGE, FROZEN_QUESTION } from './pageRecovery.ts';
import { exportPicture, exportPictures, openBackup, printPicture, saveBackup } from './pictureOutput.ts';
import { osFamily } from './platformInfo.ts';
import { claimSingleInstance } from './singleInstance.ts';
import { sandboxOffSwitch, sandboxRefusal } from './sandboxGuard.ts';
import { resolveStartUrl } from './startUrl.ts';
import { dropWaylandHarnessSwitches, readTestMode, stripDebugSwitches } from './testMode.ts';
import { createWindowControl } from './windowControl.ts';
import { keepPageFitted } from './windowFit.ts';

// Hard rule 8. A switch that turns the sandbox off makes the app explain and quit before it opens
// a window or any saved data.
const sandboxOff = sandboxOffSwitch(app.commandLine);
if (sandboxOff !== null) {
  void app.whenReady().then(() => {
    const refusal = sandboxRefusal(sandboxOff);
    dialog.showErrorBox(refusal.title, refusal.message);
    return app.exit(1);
  });
}

// Test hooks and debugging switches work only unpackaged. The packaged app ignores both.
stripDebugSwitches(app.commandLine, app.isPackaged);
const testMode = readTestMode(process.env, app.isPackaged);
dropWaylandHarnessSwitches(app.commandLine, testMode, process.env);
if (testMode.userDataDir !== undefined) app.setPath('userData', testMode.userDataDir);

// The lock is keyed on the user data directory, so it is taken after the path is final and
// before anything opens storage. A second launch brings the first window forward and exits.
let mainWindow: BrowserWindow | undefined;
const isPrimaryInstance = sandboxOff === null && claimSingleInstance(app, () => mainWindow);
if (!isPrimaryInstance && sandboxOff === null) app.exit(0);

const os = osFamily(process.platform);
const supportLog = createSupportLog({
  store: fileLogStore(path.join(app.getPath('userData'), 'support.log')),
  appVersion: app.getVersion(),
  system: systemLabel(os, process.getSystemVersion()),
  now: Date.now,
});
// Watches without handling, so Electron still reports the error as it always did.
process.on('uncaughtExceptionMonitor', (error) => supportLog.record({ event: 'main-failed', error }));
const startUrl = resolveStartUrl({
  isPackaged: app.isPackaged,
  devServerUrl: process.env.WKC_DEV_SERVER_URL,
  activity: testMode.info?.activity,
});
const devServer = startUrl.startsWith('http:') ? new URL(startUrl) : undefined;
const networkPolicy = { devServer };

// Every renderer runs sandboxed, including any window a later change forgets to configure.
app.enableSandbox();
applyNetworkSwitches(app.commandLine, networkPolicy);
applyPageSwitches(app.commandLine);

// Must run before the ready event. Module scripts, fetch of voice clips, and media playback
// need these privileges.
protocol.registerSchemesAsPrivileged([
  {
    scheme: BUNDLE_SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

// app.getAppPath() is the project root when unpackaged and the asar root when packaged.
const appRoot = app.getAppPath();
const rendererRoot = path.join(appRoot, 'dist', 'renderer');
const preloadPath = path.join(appRoot, 'dist', 'electron', 'preload.cjs');
// Linux shows the window's own icon in some docks and task switchers. electron-builder copies the
// drawn icon beside the program files; an unpackaged run reads it from build/.
const windowIcon =
  os !== 'linux'
    ? undefined
    : app.isPackaged
      ? path.join(process.resourcesPath, 'icon.png')
      : path.join(appRoot, 'build', 'icons', '256x256.png');

// The page zoom that fits the main window, kept by keepPageFitted below.
let pageZoom = 1;
app.on('web-contents-created', (_event, contents) => {
  guardContents(contents, { os, devRun: devServer !== undefined, zoomFactor: () => pageZoom });
});
app.on('window-all-closed', () => app.quit());

/** Brings the page back after a crash or a failed load, and offers a way out when it hangs. */
function watchPage(window: BrowserWindow, control: { isClosing(): boolean; forceClose(): void }): void {
  // A hidden window cannot carry a sheet, so the message stands on its own until the page shows.
  const show = (options: MessageBoxOptions) =>
    window.isVisible() ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options);
  const recovery = createPageRecovery({
    reload: () => {
      if (!window.isDestroyed()) void window.loadURL(startUrl).catch(() => undefined);
    },
    explainCrash: async () => {
      await show(CRASH_MESSAGE);
    },
    askToClose: async (signal) => (await show({ ...FROZEN_QUESTION, signal })).response === 1,
    close: () => control.forceClose(),
    isClosing: () => control.isClosing(),
    now: Date.now,
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: (timer) => clearTimeout(timer),
  });
  window.webContents.on('render-process-gone', (_event, details) => {
    console.error(`The page process is gone: ${details.reason}.`);
    supportLog.record({ event: 'page-gone', reason: details.reason });
    recovery.failed();
  });
  window.webContents.on('did-fail-load', (_event, errorCode, _description, _url, isMainFrame) => {
    // -3 is a load that was replaced or cancelled, not one that failed.
    if (!isMainFrame || errorCode === -3) return;
    console.error(`The page failed to load: ${errorCode}.`);
    supportLog.record({ event: 'page-load-failed', netError: errorCode });
    recovery.failed();
  });
  window.webContents.on('console-message', ({ level, message }) => {
    if (message === FIRST_SCREEN_MARK) console.log(FIRST_SCREEN_LINE);
    if (level !== 'error' || !message.startsWith('Uncaught')) return;
    console.error(`${PAGE_ERROR_LINE} ${message}`);
    // Only that it happened. The message could quote what a child typed.
    supportLog.record({ event: 'page-error' });
  });
  window.on('unresponsive', () => {
    supportLog.record({ event: 'page-frozen' });
    recovery.frozen();
  });
  window.on('responsive', () => recovery.answering());
}

/** Where a save or open dialog starts. */
const folder = () => resolvePicturesDir((name) => app.getPath(name));

async function start(): Promise<void> {
  await app.whenReady();
  supportLog.record({ event: 'started' });
  await hardenSession(sessionControls(session.defaultSession), networkPolicy);
  const printStore = createPrintStore();
  const activePrintWindows = new Set<BrowserWindow>();
  registerBundleProtocol(protocol, rendererRoot, printStore);
  const window = createMainWindow({ startUrl, preloadPath, os, icon: windowIcon });
  mainWindow = window;
  window.on('closed', () => {
    for (const printWindow of activePrintWindows) {
      if (!printWindow.isDestroyed()) printWindow.destroy();
    }
    activePrintWindows.clear();
  });
  keepPageFitted(window, (factor) => (pageZoom = factor));
  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      appMenuTemplate(os, app.getName(), (command) => {
        if (!window.isDestroyed()) window.webContents.send(MENU_COMMAND_CHANNEL, command);
      }),
    ),
  );
  const windowControl = createWindowControl(window, {
    os,
    notifyCloseRequest: (request) => {
      if (!window.isDestroyed()) window.webContents.send(CLOSE_REQUEST_CHANNEL, request);
    },
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: (timer) => clearTimeout(timer),
  });
  // Shutting down or signing out: hold the system briefly so unsaved work is saved, with no
  // parent gate. Linux and macOS tell powerMonitor, Windows asks the window.
  powerMonitor.on('shutdown', (event?: { preventDefault(): void }) => {
    event?.preventDefault();
    windowControl.shutdown();
  });
  window.on('query-session-end', (event) => {
    event.preventDefault();
    windowControl.shutdown();
  });
  window.on('session-end', () => windowControl.forceClose());
  watchPage(window, windowControl);

  const store = createFileStore(path.join(app.getPath('userData'), 'data'));
  // One native dialog at a time.
  const outputQueue = new KeyedQueue();
  const bridge: BridgeImplementation = {
    info: async () => ({
      ...DESKTOP_APP_TRAITS,
      os,
      appVersion: app.getVersion(),
      isElectron: true,
      ...(testMode.info === undefined ? {} : { test: testMode.info }),
    }),
    documents: {
      ...store.documents,
      setAside: async (name, newerVersion) => {
        const moved = await store.documents.setAside(name, newerVersion);
        if (moved) supportLog.record({ event: 'data-set-aside', document: name, newerVersion });
        return moved;
      },
    },
    pictures: store.pictures,
    works: store.works,
    window: {
      getState: async () => windowControl.getState(),
      setFullscreen: async (on) => windowControl.setFullscreen(on),
      setKioskLock: async (on) => windowControl.setKioskLock(on),
      acknowledgeCloseRequest: async () => windowControl.acknowledgeCloseRequest(),
      quit: async () => windowControl.allowClose(),
    },
    output: {
      exportPicture: (png, fileStem) => outputQueue.run('output', () => exportPicture(window, png, fileStem, folder())),
      exportPictures: (pictures) => outputQueue.run('output', () => exportPictures(window, pictures, folder())),
      printPicture: (png) => outputQueue.run('output', () => printPicture(window, png, printStore, activePrintWindows)),
    },
    backup: {
      save: (bytes, fileStem) => outputQueue.run('output', () => saveBackup(window, bytes, fileStem, folder())),
      open: () => outputQueue.run('output', () => openBackup(window, folder())),
    },
    support: {
      details: async () => supportLog.details(),
      // The main process writes its own log, so the page never names the text.
      copyDetails: async () => {
        await clipboard.writeText(supportLog.details());
        return 'copied';
      },
    },
  };

  const trustedOrigin = originOf(startUrl);
  const trusted = { webContentsId: window.webContents.id, origins: trustedOrigin === null ? [] : [trustedOrigin] };
  for (const method of BRIDGE_METHODS) {
    ipcMain.handle(channelFor(method), (event, ...args: unknown[]) => {
      const frame = event.senderFrame;
      const sender = {
        webContentsId: event.sender.id,
        frameUrl: frame?.url ?? null,
        isMainFrame: frame !== null && frame.parent === null,
      };
      if (!isTrustedSender(sender, trusted)) {
        return { ok: false, code: 'forbidden', message: 'The bridge answers only the app page.' };
      }
      return handleBridgeCall(bridge, method, args, (failed, error) => recordBridgeFailure(supportLog, failed, error));
    });
  }
}

if (isPrimaryInstance) {
  void start().catch((error: unknown) => {
    console.error('Wild Kids - Computers failed to start.', error);
    supportLog.record({ event: 'main-failed', error });
    if (app.isReady()) {
      dialog.showErrorBox('Wild Kids - Computers cannot start', error instanceof Error ? error.message : String(error));
    }
    app.exit(1);
  });
}
