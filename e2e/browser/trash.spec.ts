import { expect, test, type Locator, type Page } from '@playwright/test';
import { PAINT_GALLERY_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings } from '../../src/features/paint-studio/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { solidPng } from '../bridge/png.ts';
import { galleryIds, openRoute } from '../paint/studioSupport.ts';
import { homeMap, savedProfiles } from '../shell/shellSupport.ts';
import { FIXTURE_PROFILE } from '../support/launchApp.ts';

const profile = { ...FIXTURE_PROFILE, band: 'band-3-5' } as const;
const ids = ['first', 'second', 'third', 'fourth', 'fifth'];

test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.goto('/?wkc-test=1');
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([profile], profile.id))) {
    expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
  }
  for (const [index, id] of ids.entries()) {
    const png = Uint8Array.from(solidPng(4, 3, [40 * index, 120, 200, 255]));
    expect(await call(page, 'pictures.save', profile.id, { id, png, thumbnail: png })).toMatchObject({ ok: true });
  }
  await page.reload();
  await expect(homeMap(page)).toBeVisible();
  await openRoute(page, `#${PAINT_GALLERY_PATH}`);
});

const cards = (page: Page) => page.locator('.wk-paint-card');
const places = async (page: Page) =>
  Promise.all((await page.locator('.wk-paint-gallery-grid > li').all()).map((place) => place.boundingBox()));

async function centerOf(target: Locator): Promise<{ x: number; y: number }> {
  const box = await target.boundingBox();
  if (box === null) throw new Error('Not on screen.');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

for (const input of ['mouse', 'finger'] as const) {
  test(`two quick presses of the trash with a ${input} lose nothing else and open nothing`, async ({ page }) => {
    const before = await places(page);
    const second = cards(page).nth(1);
    const trashed = await second.getAttribute('data-picture');
    const at = await centerOf(second.getByRole('button', { name: strings.deletePicture.text }));
    const press = () => (input === 'mouse' ? page.mouse.click(at.x, at.y) : page.touchscreen.tap(at.x, at.y));

    await press();
    await press();
    await expect(page.getByRole('button', { name: strings.bringBack.text })).toBeVisible();
    // Later presses at the same spot land on the empty place, banner or no banner.
    await press();

    await expect(cards(page)).toHaveCount(ids.length - 1);
    expect(await places(page)).toEqual(before);
    expect(page.url()).toContain(PAINT_GALLERY_PATH);
    expect(await galleryIds(page, 'trash')).toEqual([trashed]);
    expect(await galleryIds(page)).toHaveLength(ids.length - 1);
  });
}

test('the undo button shows a picture to a child who cannot read', async ({ page }) => {
  await cards(page).first().getByRole('button', { name: strings.deletePicture.text }).click();
  const undo = page.getByRole('button', { name: strings.bringBack.text });
  await expect(undo).toBeVisible();
  await expect(undo.locator('.wk-reading-text')).not.toBeInViewport({ ratio: 1 });
  const fill = await undo.evaluate((button) => getComputedStyle(button).backgroundColor);
  const shot = (await undo.screenshot({ animations: 'disabled' })).toString('base64');
  const share = await page.evaluate(
    async ({ png, fill: color }) => {
      const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d');
      if (context === null) throw new Error('No 2D canvas.');
      context.drawImage(image, 0, 0);
      // oxlint-disable-next-line unicorn/consistent-function-scoping -- this runs in the page, which cannot see the file scope
      const luminance = (channels: ArrayLike<number>) =>
        [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
          const value = (channels[index] ?? 0) / 255;
          return sum + weight * (value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        }, 0);
      const base = luminance((color.match(/\d+/g) ?? []).map(Number));
      // Only the middle of the button, where the picture is, away from its corners and edge.
      const data = context.getImageData(
        Math.round(image.width * 0.2),
        Math.round(image.height * 0.2),
        Math.round(image.width * 0.6),
        Math.round(image.height * 0.6),
      ).data;
      let clear = 0;
      for (let index = 0; index < data.length; index += 4) {
        const here = luminance(data.subarray(index, index + 3));
        if ((Math.max(here, base) + 0.05) / (Math.min(here, base) + 0.05) >= 3) clear += 1;
      }
      return clear / (data.length / 4);
    },
    { png: shot, fill },
  );
  expect(share).toBeGreaterThan(0.1);
});
