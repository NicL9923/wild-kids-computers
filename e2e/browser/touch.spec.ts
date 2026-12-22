import path from 'node:path';
import { expect, test } from '@playwright/test';
import { appDocument } from '../../src/core/storage/schemas.ts';
import { parseDocument } from '../../src/core/storage/document.ts';
import { strings as profiles } from '../../src/app/profiles/strings.ts';
import { strings } from '../../src/features/field-guide/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { strings as controls } from '../../src/core/strings/shared/controls.ts';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });
test.beforeEach(async ({ page }) => {
  const root = path.resolve('dist/touch');
  // Fulfil only files the same way the iOS scheme handler serves its bundled folder.
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const file = path.resolve(root, '.' + url.pathname);
    if (url.hostname !== '127.0.0.1' || !file.startsWith(root + path.sep)) return route.abort();
    return route.fulfill({ path: file });
  });
});
test('the bundled touch app works offline and keeps colored shapes across launches', async ({ page }) => {
  await page.goto('/index.html');
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).tap();
  await tap(profiles['band-band-3-5'].text);
  const anatomy = page.locator('[data-topic="anatomy"] button');
  await expect(anatomy).toBeVisible();
  await expectAccessible(page);
  const open = async () => {
    await anatomy.tap();
    await tap(strings.paint.text);
  };
  await open();
  const bone = page.locator('svg [data-region="0"]').first();
  const initial = await bone.getAttribute('fill');
  await bone.tap({ position: { x: 120, y: 75 } });
  await expect(bone).not.toHaveAttribute('fill', initial ?? '');
  const colored = await bone.getAttribute('fill');
  await tap(controls.goBack.text);
  await tap(controls.goBack.text);
  await page.reload();
  await open();
  await expect(bone).toHaveAttribute('fill', colored ?? '');
  await page.setViewportSize({ width: 1024, height: 768 });
  await expectAccessible(page);
});

test('a failed profile read cannot grant permission to create a sibling', async ({ page }) => {
  await page.goto('/index.html');
  await page.getByRole('button', { name: profiles['band-band-3-5'].text }).tap();
  await page.locator('[data-topic="anatomy"]').waitFor();
  await page.getByRole('button', { name: controls.goBack.text }).tap();
  await expect(page.getByText(strings.newPlayer.text)).toBeVisible();
  // Back renders the picker before its write commits. Reloading earlier can reopen the
  // previous player instead of exercising the sibling gate after recovery.
  await expect
    .poll(async () => {
      const text = await page.evaluate(async () => {
        // The request helper must run inside the page.
        // oxlint-disable-next-line unicorn/consistent-function-scoping
        function read<T>(request: IDBRequest<T>) {
          return new Promise<T>((resolve, reject) => {
            request.addEventListener('success', () => resolve(request.result));
            request.addEventListener('error', () => reject(request.error ?? new Error('IndexedDB read failed.')));
          });
        }
        const db = await read(indexedDB.open('wild-kids-computers'));
        try {
          const record: unknown = await read(db.transaction('documents').objectStore('documents').get('app'));
          return record && typeof record === 'object' && 'text' in record && typeof record.text === 'string'
            ? record.text
            : '';
        } finally {
          db.close();
        }
      });
      const saved = parseDocument(text, appDocument);
      return saved.ok && saved.value.firstLaunchDone && saved.value.lastActiveProfileId === null;
    })
    .toBe(true);
  await page.addInitScript(() => {
    // Preserve the browser's receiver below and restore the method before retry.
    // oxlint-disable-next-line typescript/unbound-method
    const read = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (key === 'profiles') {
        IDBObjectStore.prototype.get = read;
        throw new Error('Simulated profile read error');
      }
      return read.call(this, key);
    };
  });
  await page.reload();
  await page.getByText(strings.reopen.text).tap();
  await expect(page.getByText(strings.newPlayer.text)).toBeVisible();
  await page.getByText(strings.newPlayer.text).tap();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText(profiles['band-band-6-8'].text)).toHaveCount(0);
  await expectAccessible(page);
});
