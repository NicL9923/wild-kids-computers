import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { z } from 'zod';

/**
 * Runs the iPhone and iPad build in a browser the way the app serves it: files from dist/touch
 * under the response policy of ios/WildKids/BundleHandler.swift, a stand-in for the native host,
 * and no other request. The specs run in Chromium and in Playwright's WebKit, which check layout,
 * storage, the policy, and the messages to the host. Neither is the iOS web view, so a simulator
 * or a device checks the rest.
 */

const root = path.resolve(import.meta.dirname, '..', '..');
const bundle = path.join(root, 'dist', 'touch');
const ORIGIN = 'http://127.0.0.1:4173';

/** View sizes in points: what is left inside the safe area, and the device's screen. */
export const DEVICES = {
  'iPad portrait': { viewport: { width: 820, height: 1180 }, screen: { width: 820, height: 1180 } },
  'iPad landscape': { viewport: { width: 1180, height: 820 }, screen: { width: 820, height: 1180 } },
  'iPhone landscape': { viewport: { width: 750, height: 381 }, screen: { width: 844, height: 390 } },
} as const;

function responsePolicy(): string {
  const swift = readFileSync(path.join(root, 'ios', 'WildKids', 'BundleHandler.swift'), 'utf8');
  const literal = /"Content-Security-Policy": """\n([\s\S]*?)"""/.exec(swift)?.[1];
  if (literal === undefined) throw new Error('BundleHandler.swift has no Content-Security-Policy literal.');
  // A backslash at a line end joins the lines, as Swift reads it.
  return literal.replace(/\\\n\s*/g, '').trim();
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript' };

/** A database as a release left it: each object store with its shape and records. */
const databaseSchema = z.object({
  database: z.string(),
  version: z.int(),
  stores: z.array(
    z.object({
      name: z.string(),
      keyPath: z.union([z.string(), z.array(z.string()), z.null()]),
      indexes: z.array(z.object({ name: z.string(), keyPath: z.string() })),
      records: z.array(z.object({ key: z.unknown(), value: z.unknown() })),
    }),
  ),
});
export type SavedDatabase = z.infer<typeof databaseSchema>;

export const releasedData = (release: string) => {
  const file = path.join(root, 'e2e', 'browser', 'fixtures', `ios-${release}.json`);
  return databaseSchema
    .extend({ lesson: z.string(), region: z.object({ topic: z.string(), index: z.int(), fill: z.string() }) })
    .parse(JSON.parse(readFileSync(file, 'utf8')));
};

/** The database that holds these documents, laid out as release 0.4.0 laid it out. The app upgrades it. */
export function databaseWith(documents: Partial<Record<string, string>>): SavedDatabase {
  const byProfile = [{ name: 'byProfile', keyPath: 'profileId' }];
  const records = Object.entries(documents).map(([key, text]) => ({ key, value: { text } }));
  return {
    database: 'wild-kids-computers',
    version: 2,
    stores: [
      { name: 'documents', keyPath: null, indexes: [], records },
      { name: 'pictureMeta', keyPath: ['profileId', 'id'], indexes: byProfile, records: [] },
      { name: 'pictureBlobs', keyPath: ['profileId', 'id', 'file'], indexes: byProfile, records: [] },
    ],
  };
}

export interface TouchApp {
  /** Requests for anything outside the bundle, all of which were refused. */
  outside: string[];
  /** Script and policy errors the page reported. */
  errors: string[];
}

/**
 * Serves the bundle to the page, with the saved data in place before the app first runs. `query`
 * is for test hooks such as `?wkc-test&wkc-seed=7`; the app itself opens with none.
 */
export async function openTouchApp(
  context: BrowserContext,
  page: Page,
  saved?: SavedDatabase,
  query = '',
): Promise<TouchApp> {
  const app: TouchApp = { outside: [], errors: [] };
  const policy = responsePolicy();
  await context.addInitScript(() => {
    const messages: unknown[] = [];
    const postMessage = async (message: { type: string }) => {
      messages.push(message);
      if (message.type === 'pinResetAsked') return { reset: false };
      if (message.type === 'openBackup') return { data: null };
      return { result: message.type === 'printPicture' ? 'printed' : 'saved' };
    };
    Object.assign(window, { hostMessages: messages, webkit: { messageHandlers: { wkHost: { postMessage } } } });
  });
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    // WebKit routes the page's own blob: URLs, which Chromium does not. They never leave the page.
    if (url.protocol === 'blob:') return route.continue();
    if (url.origin === ORIGIN && url.pathname === '/seed.html') {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' });
    }
    const file = path.resolve(bundle, '.' + url.pathname);
    if (url.origin !== ORIGIN || !file.startsWith(bundle + path.sep)) {
      app.outside.push(url.href);
      return route.abort();
    }
    const type = TYPES[path.extname(file)];
    return route.fulfill({
      path: file,
      ...(type === undefined ? {} : { headers: { 'content-type': type, 'content-security-policy': policy } }),
    });
  });
  page.on('pageerror', (error) => app.errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') app.errors.push(message.text());
  });
  if (saved !== undefined) {
    await page.goto(`${ORIGIN}/seed.html`);
    await restore(page, saved);
  }
  await page.goto(`${ORIGIN}/index.html${query}`);
  return app;
}

async function restore(page: Page, saved: SavedDatabase): Promise<void> {
  await page.evaluate(async ({ database, version, stores }) => {
    // The app may already have moved an earlier seed to a newer version, which an older one cannot
    // open. Starting over also has the app upgrade the seed each time, as it does for a real family.
    await new Promise<void>((resolve, reject) => {
      const deleting = indexedDB.deleteDatabase(database);
      deleting.addEventListener('success', () => resolve());
      deleting.addEventListener('error', () => reject(new Error('The old database was not deleted.')));
    });
    const opening = indexedDB.open(database, version);
    opening.addEventListener('upgradeneeded', () => {
      for (const store of stores) {
        const created = opening.result.createObjectStore(store.name, { keyPath: store.keyPath });
        for (const index of store.indexes) created.createIndex(index.name, index.keyPath);
      }
    });
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      opening.addEventListener('success', () => resolve(opening.result));
      opening.addEventListener('error', () => reject(new Error('The database did not open.')));
    });
    const writing = db.transaction(
      stores.map((store) => store.name),
      'readwrite',
    );
    for (const store of stores) {
      for (const { key, value } of store.records) {
        // A store with a key path reads the key from the record itself.
        writing.objectStore(store.name).put(value, store.keyPath === null ? String(key) : undefined);
      }
    }
    await new Promise<void>((resolve) => writing.addEventListener('complete', () => resolve()));
    db.close();
  }, saved);
}

/** The messages the page has sent to the native host. */
export async function hostMessages(page: Page): Promise<unknown[]> {
  return page.evaluate(() => {
    const messages: unknown = Reflect.get(window, 'hostMessages');
    return Array.isArray(messages) ? Array.from(messages, (value: unknown) => value) : [];
  });
}

/** The page as a whole never scrolls or spills: a child cannot drag the app around. */
export async function expectNoPageScroll(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { scrollWidth, scrollHeight } = document.documentElement;
        return [scrollWidth - window.innerWidth, scrollHeight - window.innerHeight].map((extra) =>
          Math.max(0, extra - 1),
        );
      }),
    )
    .toEqual([0, 0]);
}

/** Every control on screen, by name and size in points, that is smaller than the given size. */
export async function targetsUnder(page: Page, points: number): Promise<string[]> {
  return page.evaluate((least) => {
    const scale = window.visualViewport?.scale ?? 1;
    return [...document.querySelectorAll('button, a[href], [role="button"], [role="radio"], [role="slider"]')]
      .filter((element) => element.closest('[inert], .wk-visually-hidden') === null)
      .filter((element) => element.checkVisibility({ visibilityProperty: true }))
      .map((element) => {
        const box = element.getBoundingClientRect();
        const name = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? element.tagName;
        return { name, size: Math.min(box.width, box.height) * scale };
      })
      .filter(({ size }) => size > 0 && size < least - 0.1)
      .map(({ name, size }) => `${name}: ${size.toFixed(1)} pt`);
  }, points);
}

const inWebKit = (page: Page) => page.context().browser()?.browserType().name() === 'webkit';

/**
 * A finger tap on a control. A small screen shows the page scaled down, and there Playwright's
 * WebKit puts a tap at its point divided by the scale, so the point is scaled here first. Its
 * mouse is unaffected, so a trial click still checks that the control can be reached.
 */
export async function tap(target: Locator, { force = false }: { readonly force?: boolean } = {}): Promise<void> {
  const page = target.page();
  if (!inWebKit(page)) return target.tap({ force });
  await target.click({ trial: true, force });
  const box = await target.boundingBox();
  if (box === null) throw new Error('The control to tap is not on screen.');
  const scale = await page.evaluate(() => window.visualViewport?.scale ?? 1);
  await page.touchscreen.tap((box.x + box.width / 2) * scale, (box.y + box.height / 2) * scale);
}

/**
 * A finger drawn from one point to another. Chromium sends it as real touch input. Playwright can
 * only tap with a finger in WebKit, so the drag there is a mouse drag, which the app's pointer
 * events handle. A real finger's drag in WebKit is left to a simulator or a device.
 */
export async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  if (inWebKit(page)) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    return;
  }
  const session = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [at] });
  await send('touchStart', from);
  for (let step = 1; step <= 8; step++) {
    await send('touchMove', { x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 });
  }
  // The finger rests before it lifts. A lift while moving is a fling, and Chromium takes the next
  // tap to stop the fling instead of clicking.
  await page.waitForTimeout(100);
  await send('touchMove', to);
  await send('touchEnd');
  await session.detach();
}
