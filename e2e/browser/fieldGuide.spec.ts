import { strings as controls } from '../../src/core/strings/shared/controls.ts';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import type { Band } from '../../src/core/bands.ts';
import type { ChoiceLesson } from '../../src/core/curriculum/catalog/buildTopic.ts';
import { loadE2eCatalog } from '../support/fieldGuideCatalog.ts';
import { strings } from '../../src/features/field-guide/strings.ts';
import { strings as lab } from '../../src/features/field-guide/labs/strings.ts';
import { GUIDE_PATH } from '../../src/features/field-guide/paths.ts';
import { savedProfiles } from '../shell/shellSupport.ts';
import { databaseWith, expectNoPageScroll, openTouchApp, swipe } from '../support/touchApp.ts';

/**
 * The Field guide on the touch build at the screen sizes families have: everything a child needs is
 * on the screen at once, a finger draws on a coloring page, and the coloring reaches the gallery.
 */

const SIZES = {
  'a laptop': { width: 1366, height: 768 },
  'a tablet held sideways': { width: 1180, height: 820 },
  'a tablet held upright': { width: 820, height: 1180 },
  'a phone held sideways': { width: 844, height: 390 },
  'a small phone held sideways': { width: 667, height: 375 },
  'the smallest window': { width: 1024, height: 640 },
};

async function open(page: Page, context: BrowserContext, band: Band) {
  const child = { id: 'e2e-child', avatarId: 'fox', colorId: 'sky', band } as const;
  const app = await openTouchApp(context, page, databaseWith(savedProfiles([child], child.id)));
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, `#${GUIDE_PATH}`);
  await expect(page.locator('.fg-tile').first()).toBeVisible();
  return app;
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const topicTile = (page: Page, id: string) => page.locator(`[data-key="${id}"] button`);

/** Names of the elements that are not wholly on the screen, or are covered by something else. */
async function outOfReach(elements: Locator): Promise<string[]> {
  return elements.evaluateAll((all) =>
    all
      .filter((element) => {
        const box = element.getBoundingClientRect();
        const inside = box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return !inside || !element.contains(hit);
      })
      .map((element) => element.getAttribute('aria-label') ?? element.textContent ?? element.tagName),
  );
}

/** How far the guide's content spills past its space, which is what would have to scroll. */
const spill = (page: Page) =>
  page.locator('.fg-stage').evaluate((stage) => Math.max(0, stage.scrollHeight - stage.clientHeight - 1));

/** The lowest tile's bottom edge, as a share of the screen's height. */
const reach = (page: Page) =>
  page
    .locator('.fg-tile')
    .evaluateAll((tiles) => Math.max(...tiles.map((tile) => tile.getBoundingClientRect().bottom)) / innerHeight);

/** How much of a tile's picture space its drawing takes, along the shorter side. */
const pictureShare = (tile: Locator) =>
  tile.locator('.fg-picture').evaluate((space) => {
    const drawing = space.firstElementChild?.getBoundingClientRect();
    return drawing ? drawing.height / Math.min(space.clientWidth, space.clientHeight) : 0;
  });

async function expectFits(page: Page): Promise<void> {
  expect(await outOfReach(page.locator('.fg .wk-button:not(:disabled)'))).toEqual([]);
  expect(await spill(page)).toBe(0);
  await expectNoPageScroll(page);
}

for (const [device, viewport] of Object.entries(SIZES)) {
  test.describe(`on ${device}`, () => {
    test.use({ viewport, screen: viewport, hasTouch: true, isMobile: true });

    test('the coloring picture and every color are on one screen, and a swipe draws', async ({ context, page }) => {
      const app = await open(page, context, 'band-3-5');
      await topicTile(page, 'anatomy').tap();
      await button(page, strings.paint.text).tap();
      const sheet = page.locator('.fg-sheet');
      await expect(sheet).toBeVisible();
      await expectFits(page);
      expect(await outOfReach(page.locator('.fg-tools button:not(:disabled)'))).toEqual([]);
      await expect(page.locator('.fg-tools .fg-swatch')).toHaveCount(7);
      const paper = await sheet.boundingBox();
      if (!paper) throw new Error('No coloring page.');
      const screen = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
      expect(paper.y + paper.height).toBeLessThanOrEqual(screen.height + 1);
      expect(paper.width).toBeGreaterThan(screen.width * 0.55);

      // Straight down the middle of the picture, the way a child scrolls a web page.
      const x = paper.x + paper.width / 2;
      await swipe(page, { x, y: paper.y + paper.height * 0.8 }, { x, y: paper.y + paper.height * 0.2 });
      await expect(sheet.locator('polyline')).toHaveCount(1);
      expect(await sheet.evaluate((element) => [element.scrollTop, scrollY])).toEqual([0, 0]);
      expect(app).toEqual({ outside: [], errors: [] });
    });

    for (const band of ['band-3-5', 'band-9-12'] as const) {
      test(`the menus and a lesson for ${band} fill the screen without scrolling`, async ({ context, page }) => {
        const modules = await loadE2eCatalog();
        await open(page, context, band);
        const topics = new Set<string>();
        let shelfPages = 0;
        for (;;) {
          shelfPages += 1;
          await expectFits(page);
          for (const key of await page.locator('.fg-cell').evaluateAll((cells) => cells.map((c) => c.dataset.key))) {
            topics.add(String(key));
          }
          const more = button(page, strings.nextPage.text);
          if ((await more.count()) === 0) expect(await reach(page)).toBeGreaterThan(0.8);
          if ((await more.count()) === 0 || (await more.isDisabled())) break;
          await more.tap();
        }
        expect([...topics]).toEqual(modules.map((topic) => topic.id));
        // Two rows of tiles fit even the shortest screen, so a child turns the page once at most.
        expect(shelfPages).toBeLessThanOrEqual(2);

        // The topic with the most lessons of each band, and a lesson with long words.
        await button(page, controls.backToMeadow.text).tap();
        await page.evaluate((hash) => {
          window.location.hash = hash;
        }, `#${GUIDE_PATH}`);
        const topic = modules.find((item) => item.id === 'milestones');
        const lessons =
          topic?.lessons.filter(
            (lesson): lesson is ChoiceLesson =>
              lesson.band === band && lesson.doIt === undefined && lesson.steps === undefined,
          ) ?? [];
        const lesson = lessons.at(-1);
        const answer = lesson?.choices[lesson.answer];
        const other = lesson?.choices.find((choice) => choice !== answer);
        if (!topic || !lesson || !answer || !other) throw new Error('No milestone lesson.');
        while ((await topicTile(page, topic.id).count()) === 0) await button(page, strings.nextPage.text).tap();
        await topicTile(page, topic.id).tap();
        await expectFits(page);
        // The coloring tile is found by its picture, so the picture has to be big.
        while ((await topicTile(page, 'paint').count()) === 0) await button(page, strings.nextPage.text).tap();
        expect(await pictureShare(topicTile(page, 'paint'))).toBeGreaterThan(0.5);
        while (!(await button(page, strings.previousPage.text).isHidden())) {
          if (await button(page, strings.previousPage.text).isDisabled()) break;
          await button(page, strings.previousPage.text).tap();
        }
        while ((await topicTile(page, lesson.id).count()) === 0) await button(page, strings.nextPage.text).tap();
        await topicTile(page, lesson.id).tap();
        await expectFits(page);
        await button(page, strings.check.text).tap();
        await expectFits(page);
        await button(page, other.label.text).tap();
        await expect(page.getByRole('status')).toContainText(strings.retry.text);
        await expect(page.getByRole('status')).not.toContainText(lesson.because.text);
        await expectFits(page);
        await button(page, other.label.text).tap();
        await expect(page.getByRole('status')).toContainText(lesson.because.text);
        await expectFits(page);
        await button(page, answer.label.text).tap();
        await expect(page.getByText(lesson.because.text)).toBeVisible();
        await expectFits(page);
      });
    }
  });
}

test.describe('a coloring', () => {
  test.use({ viewport: SIZES['a tablet held sideways'], hasTouch: true, isMobile: true });

  test('reaches the gallery as the picture the child made', async ({ context, page }) => {
    const app = await open(page, context, 'band-3-5');
    await topicTile(page, 'anatomy').tap();
    await button(page, strings.paint.text).tap();
    await page
      .locator('.fg-tools button')
      .filter({ has: page.locator('.fg-swatch') })
      .first()
      .tap();
    await page.locator('svg [data-region="1"]').tap();
    await button(page, controls.goBack.text).tap();
    await expect(button(page, strings.paint.text)).toBeVisible();

    // Read the saved PNG back: the tapped shape, a circle at 423, 273 of 800 by 500, is red.
    const saved = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const opening = indexedDB.open('wild-kids-computers');
        opening.addEventListener('success', () => resolve(opening.result));
      });
      const request = db.transaction('pictureBlobs').objectStore('pictureBlobs').getAll();
      const records = await new Promise<unknown[]>((resolve) => {
        request.addEventListener('success', () => resolve(request.result));
      });
      db.close();
      // The full picture's key sorts before its thumbnail's, so it is the first record.
      const [png] = records.flatMap((record) =>
        typeof record === 'object' && record !== null && 'bytes' in record && record.bytes instanceof Uint8Array
          ? [record.bytes]
          : [],
      );
      if (png === undefined) return null;
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(png)], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context2d = canvas.getContext('2d');
      context2d?.drawImage(bitmap, 0, 0);
      const pixel = (x: number, y: number) => [...(context2d?.getImageData(x, y, 1, 1).data ?? [])].slice(0, 3);
      return { files: records.length, inside: pixel(846, 546), outside: pixel(20, 20) };
    });
    expect(saved).toEqual({ files: 2, inside: [220, 38, 38], outside: [255, 255, 255] });
    expect(app).toEqual({ outside: [], errors: [] });
  });
});

const DO_IT_PHONE_CASES = [
  { name: 'place', band: 'band-3-5' as const, topic: 'practical-life', lesson: 'laptop-care-band-3-5' },
  { name: 'order', band: 'band-3-5' as const, topic: 'health', lesson: 'wash-hands-band-3-5' },
  { name: 'split', band: 'band-9-12' as const, topic: 'milestones', lesson: 'allowance-budget-band-9-12' },
] as const;

for (const phoneSize of [
  { label: '844x390', viewport: { width: 844, height: 390 } },
  { label: '667x375', viewport: { width: 667, height: 375 } },
] as const) {
  test.describe(`Do it lessons on phone ${phoneSize.label}`, () => {
    test.use({ viewport: phoneSize.viewport, screen: phoneSize.viewport, hasTouch: true, isMobile: true });

    for (const item of DO_IT_PHONE_CASES) {
      test(`${item.name} (${item.lesson}) keeps every target and piece on screen and uncovered`, async ({
        context,
        page,
      }) => {
        await open(page, context, item.band);
        while ((await topicTile(page, item.topic).count()) === 0) await button(page, strings.nextPage.text).tap();
        await topicTile(page, item.topic).tap();
        while ((await topicTile(page, item.lesson).count()) === 0) await button(page, strings.nextPage.text).tap();
        await topicTile(page, item.lesson).tap();
        await page.locator('.fg-center [data-variant="primary"]').tap();
        await expect(page.locator('.fg-doit')).toBeVisible();

        const targets = page.locator('[data-carry-target]');
        const items = page.locator('[data-carry-item]');
        expect(await targets.count()).toBeGreaterThanOrEqual(2);
        expect(await items.count()).toBeGreaterThanOrEqual(2);
        expect(await outOfReach(targets)).toEqual([]);
        expect(await outOfReach(items)).toEqual([]);
        expect(await outOfReach(page.locator('.fg .wk-button:not(:disabled)'))).toEqual([]);
        expect(await spill(page)).toBe(0);
        await expectNoPageScroll(page);
      });
    }
  });
}

test.describe('Time lab coinciding hands on small phone', () => {
  const viewport = { width: 667, height: 375 };
  test.use({ viewport, screen: viewport, hasTouch: true, isMobile: true });

  for (const band of ['band-6-8', 'band-9-12'] as const) {
    test(`${band} lets both hands be selected and hit-tested at 12:00`, async ({ context, page }) => {
      await open(page, context, band);
      while ((await topicTile(page, 'time').count()) === 0) await button(page, strings.nextPage.text).tap();
      await topicTile(page, 'time').tap();
      await button(page, strings.lab.text).tap();
      await expect(page.locator('.wk-lab-clock-wrap')).toBeVisible();

      const stepLabel = band === 'band-6-8' ? lab.half.text : lab.quarter.text;
      const readout = page.getByRole('status');
      for (let i = 0; i < 48; i += 1) {
        if ((await readout.textContent())?.trim() === '12:00') break;
        await button(page, stepLabel).click();
      }
      await expect(readout).toHaveText('12:00');
      await expectFits(page);
      expect(await outOfReach(page.locator('.wk-lab button:not(:disabled):not(.wk-lab-hand-btn)'))).toEqual([]);

      const hitTestHand = (hand: 'hour' | 'minute') =>
        page.locator(`button[data-hand="${hand}"]`).evaluate((el) => {
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return {
            ok: el.contains(hit),
            hitTag: hit?.tagName,
            hitHand: hit instanceof HTMLElement ? hit.dataset.hand : null,
            hitClass: hit?.className,
            z: getComputedStyle(el).zIndex,
            active: el instanceof HTMLElement ? el.dataset.activeHand : null,
            box: { x: box.x, y: box.y, w: box.width, h: box.height },
          };
        });

      await page.locator('[data-hand-choice="hour"]').tap();
      const hourHit = await hitTestHand('hour');
      expect(hourHit.ok, JSON.stringify(hourHit)).toBe(true);

      await page.locator('[data-hand-choice="minute"]').tap();
      const minuteHit = await hitTestHand('minute');
      expect(minuteHit.ok, JSON.stringify(minuteHit)).toBe(true);

      // Keyboard moves both hands directly at 12:00.
      await page.locator('button[data-hand="hour"]').focus();
      await page.keyboard.press('ArrowRight');
      await expect(readout).not.toHaveText('12:00');
      await page.locator('button[data-hand="minute"]').focus();
      const afterHour = (await readout.textContent())?.trim();
      await page.keyboard.press('ArrowRight');
      await expect(readout).not.toHaveText(afterHour ?? '');

      // Mouse drag moves the selected hour hand back from 12:00.
      for (let i = 0; i < 48; i += 1) {
        if ((await readout.textContent())?.trim() === '12:00') break;
        await button(page, stepLabel).click();
      }
      await page.locator('[data-hand-choice="hour"]').click();
      const dial = await page.locator('.wk-lab-clock-wrap').boundingBox();
      const hourBox = await page.locator('button[data-hand="hour"]').boundingBox();
      if (!dial || !hourBox) throw new Error('Missing clock geometry');
      await page.mouse.move(hourBox.x + hourBox.width / 2, hourBox.y + hourBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(dial.x + dial.width * 0.9, dial.y + dial.height * 0.5);
      await page.mouse.up();
      await expect(readout).toHaveText('3:00');
    });
  }
});
