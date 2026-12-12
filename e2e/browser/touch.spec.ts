import path from 'node:path';
import { expect, test } from '@playwright/test';
import { strings as profiles } from '../../src/app/profiles/strings.ts';
import { strings } from '../../src/features/field-guide/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });
test('the bundled touch app works offline and keeps colored shapes across launches', async ({ page }) => {
  const root = path.resolve('dist/touch');
  // Fulfil only files the same way the iOS scheme handler serves its bundled folder.
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const file = path.resolve(root, '.' + url.pathname);
    if (url.hostname !== '127.0.0.1' || !file.startsWith(root + path.sep)) return route.abort();
    return route.fulfill({ path: file });
  });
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
  await tap(strings.back.text);
  await tap(strings.back.text);
  await page.reload();
  await open();
  await expect(bone).toHaveAttribute('fill', colored ?? '');
  await page.setViewportSize({ width: 1024, height: 768 });
  await expectAccessible(page);
});
