import { expect, test, type Page } from '@playwright/test';
import { PAINT_GALLERY_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { solidPng } from '../bridge/png.ts';
import { galleryIds, openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { kitTime } from '../support/activity.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

const profile = { ...FIXTURE_PROFILE, band: 'band-6-8' } as const;
const id = 'sunset';
const png = solidPng(4, 3, [255, 120, 0, 255]);
const remove = (page: Page) => page.getByRole('button', { name: strings.deletePicture.text });
const undo = (page: Page) => page.getByRole('button', { name: strings.bringBack.text });
const readPicture = (page: Page) => call(page, 'pictures.read', profile.id, id, 'picture');

test.beforeEach(async ({ page }) => {
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  const bytes = Uint8Array.from(png);
  expect(await call(page, 'pictures.save', profile.id, { id, png: bytes, thumbnail: bytes })).toMatchObject({
    ok: true,
  });
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openRoute(page, `#${PAINT_GALLERY_PATH}`);
  await kitTime(page).pin(0);
  await remove(page).press('Enter');
  // Keyboard focus moves only once the gallery acknowledges a usable Undo and starts its timer.
  await expect(undo(page)).toBeFocused();
  await expectAccessible(page);
});

async function expireUndo(page: Page): Promise<void> {
  const completed = await page.evaluateHandle(() => {
    const pictures = window.wkcTest?.bridge.pictures;
    if (!pictures) throw new Error('Missing test bridge.');
    const purge = pictures.purge.bind(pictures);
    let target: string[] | undefined;
    pictures.purge = (...args) =>
      purge(...args).finally(() => {
        target = [args[0], args[1]];
      });
    return () => target;
  });
  await kitTime(page).advance(12_000);
  await expect(undo(page)).toBeHidden();
  await expect.poll(() => completed.evaluate((target) => target())).toEqual([profile.id, id]);
}

// Delay the reply only after the real IndexedDB transaction succeeds.
async function holdTrashReply(page: Page) {
  return page.evaluateHandle(() => {
    const pictures = window.wkcTest?.bridge.pictures;
    if (!pictures) throw new Error('Missing test bridge.');
    const trash = pictures.trash.bind(pictures);
    const held = Promise.withResolvers<void>();
    pictures.trash = async (...args) => {
      const result = await trash(...args);
      await held.promise;
      return result;
    };
    return held.resolve;
  });
}

test('an expired Undo empties its own deletion from the trash and keeps the picture recoverable', async ({ page }) => {
  await expireUndo(page);
  expect(await galleryIds(page)).toEqual([]);
  expect(await galleryIds(page, 'trash')).toEqual([]);
  expect(await galleryIds(page, 'deleted')).toEqual([id]);
  expect(await readPicture(page)).toEqual({ ok: true, value: png });
});

for (const reply of ['delivered', 'held'] as const) {
  test(`an older tab cannot purge a newer deletion with its reply ${reply}`, async ({ page, context }) => {
    const other = await context.newPage();
    await other.goto(`/?wkc-test=1#${PAINT_GALLERY_PATH}`);
    await undo(other).click();
    await expect(remove(other)).toBeVisible();
    await kitTime(other).pin(0);

    const release = reply === 'held' ? await holdTrashReply(other) : undefined;
    await remove(other).press('Enter');
    if (release) {
      await expect.poll(() => galleryIds(other, 'trash')).toEqual([id]);
      await expect(undo(other)).toBeHidden();
    } else {
      await expect(undo(other)).toBeFocused();
    }

    await expireUndo(page);
    if (release) {
      await release.evaluate((resolve) => resolve());
      await expect(undo(other)).toBeFocused();
    }
    await undo(other).click();
    await expect(remove(other)).toBeVisible();
    expect(await galleryIds(other)).toEqual([id]);
    expect(await readPicture(other)).toEqual({ ok: true, value: png });
  });
}
