import { readFile } from 'node:fs/promises';
import { readZip } from '../../src/core/storage/zip.ts';
import { defineBridgeContract, type BridgeSession } from '../bridge/contract.ts';
import { test } from '@playwright/test';

// The browser project has one page per test from Playwright's fixtures. The contract suite
// opens its own, so each test gets a fresh context and empty IndexedDB.
let browserSession: { newPage: () => Promise<BridgeSession> } | undefined;

test.beforeEach(({ browser, baseURL }) => {
  browserSession = {
    async newPage() {
      const context = await browser.newContext({ acceptDownloads: true });
      const page = await context.newPage();
      await page.goto(`${baseURL ?? ''}/?wkc-test=1`);
      return { page, close: () => context.close() };
    },
  };
});

defineBridgeContract({
  name: 'browser',
  isElectron: false,

  open() {
    if (browserSession === undefined) throw new Error('No browser session.');
    return browserSession.newPage();
  },

  async captureExport(session, run) {
    const download = session.page.waitForEvent('download');
    const outcome = await run();
    const file = await (await download).path();
    return { outcome, saved: [...(await readFile(file))] };
  },

  // A browser downloads both, and the pictures arrive packed in one ZIP.
  async captureFiles(session, kind, run) {
    const downloading = session.page.waitForEvent('download');
    const outcome = await run();
    const download = await downloading;
    const saved = await readFile(await download.path());
    if (kind === 'backup') return { outcome, files: { [download.suggestedFilename()]: [...saved] } };
    const entries = [...(readZip(saved) ?? [])];
    return { outcome, files: Object.fromEntries(entries.map(([name, bytes]) => [name, [...bytes]])) };
  },

  async chooseBackup(session, bytes, run) {
    const choosing = session.page.waitForEvent('filechooser');
    const running = run();
    const chooser = await choosing;
    if (bytes === null) {
      // Playwright cannot press Cancel, so the input hears what a browser would send it.
      await chooser.element().dispatchEvent('cancel');
    } else {
      await chooser.setFiles({ name: 'backup.zip', mimeType: 'application/zip', buffer: Buffer.from(bytes) });
    }
    return running;
  },

  // window.print opens the browser's print dialog. The stand-in measures the image the print
  // sheet shows instead.
  async capturePrint(session, run) {
    await session.page.evaluate(() => {
      window.print = () => {
        const image = document.querySelector('[data-wk-print] img');
        Reflect.set(window, 'wkcPrintedWidth', image instanceof HTMLImageElement ? image.naturalWidth : null);
      };
    });
    const outcome = await run();
    const printedWidth = await session.page.evaluate(() => {
      const width: unknown = Reflect.get(window, 'wkcPrintedWidth');
      return typeof width === 'number' ? width : null;
    });
    return { outcome, printedWidth };
  },

  async captureCopy(session, run) {
    await session.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const outcome = await run();
    const copied = await session.page.evaluate(() => navigator.clipboard.readText());
    return { outcome, copied };
  },

  // The browser build keeps picture bytes in the pictureBlobs store keyed by [profileId, id, file].
  async damageThumbnail(session, profileId, id, stored) {
    await session.page.evaluate(
      async ({ key, bytes }) => {
        const opening = indexedDB.open('wild-kids-computers');
        const database = await new Promise<IDBDatabase>((resolve, reject) => {
          opening.addEventListener('success', () => resolve(opening.result));
          opening.addEventListener('error', () => reject(opening.error ?? new Error('IndexedDB did not open.')));
        });
        const store = database.transaction('pictureBlobs', 'readwrite').objectStore('pictureBlobs');
        const reading = store.get(key);
        await new Promise((resolve) => reading.addEventListener('success', resolve));
        const record: unknown = reading.result;
        if (typeof record !== 'object' || record === null) throw new Error('No stored thumbnail to damage.');
        const writing = store.put({ ...record, bytes: Uint8Array.from(bytes) });
        await new Promise((resolve) => writing.addEventListener('success', resolve));
        database.close();
      },
      { key: [profileId, id, 'thumbnail'], bytes: stored },
    );
  },
});
