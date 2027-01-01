import { expect, test, type Locator, type Page } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { strings as firstLaunch } from '../../src/app/first-launch/strings.ts';
import { strings as home } from '../../src/app/home/strings.ts';
import { strings as corner } from '../../src/app/parent-corner/strings.ts';
import { strings as profiles } from '../../src/app/profiles/strings.ts';
import { profilesDocument } from '../../src/core/storage/schemas.ts';
import { strings as fieldGuide } from '../../src/features/field-guide/strings.ts';
import { PAINT_STUDIO_PATH } from '../../src/features/paint-studio/paths.ts';
import { strings as effects } from '../../src/features/paint-studio/effects/strings.ts';
import { strings as paint } from '../../src/features/paint-studio/strings.ts';
import { strings as platform } from '../../src/platform/strings.ts';
import {
  answerGate,
  homeMap,
  openCornerTab,
  openParentCorner,
  savedProfiles,
  wordGateAnswer,
} from '../shell/shellSupport.ts';
import { expectAccessible } from '../support/accessibility.ts';
import {
  databaseWith,
  DEVICES,
  expectNoPageScroll,
  hostMessages,
  openTouchApp,
  releasedData,
  swipe,
  tap,
  targetsUnder,
  type SavedDatabase,
  type TouchApp,
} from '../support/touchApp.ts';

/** The size Apple asks of a touch control, which the youngest band keeps on every device. */
const APPLE_TARGET = 44;

const child = { id: 'e2e-child', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
const readyChild = () => databaseWith(savedProfiles([child], child.id));

/** One activity of each area. */
const ACTIVITIES = ['wake-the-meadow', 'count-the-flowers', 'robot-first-steps', 'toy-desktop-free-play'];

const clean = (app: TouchApp) => expect(app).toEqual({ outside: [], errors: [] });

/** The one player in a release's saved data. */
function savedChildId(saved: SavedDatabase): string {
  const record = saved.stores[0]?.records.find(({ key }) => key === 'profiles')?.value;
  const text: unknown = typeof record === 'object' && record !== null ? Reflect.get(record, 'text') : undefined;
  const id = profilesDocument.schema.parse(JSON.parse(String(text))).profiles[0]?.id;
  if (id === undefined) throw new Error('The saved data has no player.');
  return id;
}

async function goTo(page: Page, hash: string): Promise<void> {
  await page.evaluate((target) => {
    window.location.hash = target;
  }, hash);
}

/** Each one shows whole, without scrolling to it: a script can scroll a clipped column, a child may not. */
async function allShow(things: Locator): Promise<void> {
  await expect(things.first()).toBeVisible();
  for (const each of await things.all()) await expect(each).toBeInViewport({ ratio: 0.99 });
}

for (const [device, size] of Object.entries(DEVICES)) {
  test.describe(device, () => {
    test.use({ ...size, hasTouch: true, isMobile: true });

    test('a first launch by touch reaches the whole home map, and offers Guided Access', async ({ context, page }) => {
      const app = await openTouchApp(context, page);
      const next = page.getByRole('button', { name: firstLaunch.next.text });
      await allShow(page.locator('[data-language-choice]'));
      await tap(page.locator('[data-language-choice="en"]'));
      // Every animal, and then every color and the name box, shows whole without scrolling.
      await allShow(page.locator('.wk-choice'));
      await tap(page.getByRole('radio', { name: profiles['avatar-hedgehog'].text }), { force: true });
      await tap(next);
      await expect(page.getByLabel(firstLaunch.nameLabel.text)).toBeInViewport({ ratio: 0.99 });
      await allShow(page.locator('.wk-choice'));
      await tap(page.getByRole('radio', { name: profiles['color-poppy'].text }), { force: true });
      await tap(next);
      await tap(page.getByRole('radio', { name: new RegExp(profiles['band-band-3-5'].text) }), { force: true });
      await tap(next);
      await expect(page.getByRole('heading', { name: firstLaunch.sessionHeading.text })).toBeVisible();
      await tap(next);
      await tap(page.getByRole('button', { name: firstLaunch.playSound.text }));
      await tap(page.getByRole('button', { name: firstLaunch.heardNo.text }));
      await tap(page.getByRole('button', { name: firstLaunch.heardYes.text }));
      await expect(page.getByRole('heading', { name: platform.guidedHeading.text })).toBeVisible();
      await expect(page.getByText(platform.guidedSteps.text)).toBeVisible();
      await expect(page.getByText(firstLaunch.padlockAbout.text)).toBeVisible();
      await expect(page.getByRole('heading', { name: firstLaunch.kioskHeading.text })).toHaveCount(0);
      await tap(page.getByRole('button', { name: firstLaunch.finish.text }));

      await expect(homeMap(page)).toBeVisible();
      const places = [
        home['place-paint-studio'],
        home['place-computer-skills'],
        home['place-early-learning'],
        home['place-robot-painter'],
        home['place-toy-desktop'],
      ];
      for (const place of places) {
        await expect(page.getByRole('button', { name: place.text, exact: true })).toBeInViewport({ ratio: 1 });
      }
      await expectNoPageScroll(page);
      expect(await targetsUnder(page, APPLE_TARGET)).toEqual([]);
      // The app locks the page at its fitted size, as its web view does: a child's pinch must not
      // zoom the screen away. The system's own Zoom and the text size setting still work.
      await expectAccessible(page, { except: ['meta-viewport'] });
      clean(app);
    });

    test('an activity of every area fits the screen with targets of 44 points', async ({ context, page }) => {
      const app = await openTouchApp(context, page, readyChild());
      await expect(homeMap(page)).toBeVisible();
      for (const activity of ACTIVITIES) {
        await goTo(page, `#${ACTIVITY_PATH(activity)}`);
        await expect(page.locator(`[data-activity="${activity}"] .wk-activity-stage`)).toBeVisible();
        await expectNoPageScroll(page);
        expect(await targetsUnder(page, APPLE_TARGET), activity).toEqual([]);
      }
      clean(app);
    });

    test('a finger paints, an effect runs off the main thread, and a grown-up saves the picture', async ({
      context,
      page,
    }) => {
      const app = await openTouchApp(context, page, readyChild());
      await expect(homeMap(page)).toBeVisible();
      await goTo(page, `#${PAINT_STUDIO_PATH}`);
      await expect(page.locator('.wk-paint-screen[data-ready="true"]')).toBeVisible();
      await expectNoPageScroll(page);
      expect(await targetsUnder(page, APPLE_TARGET)).toEqual([]);

      const canvas = page.locator('canvas[data-layer="paint"]');
      const redPixels = () =>
        canvas.evaluate((element: HTMLCanvasElement) => {
          const data = element.getContext('2d')?.getImageData(0, 0, element.width, element.height).data ?? [];
          let count = 0;
          for (let i = 0; i < data.length; i += 4) {
            if ((data[i] ?? 0) > 180 && (data[i + 1] ?? 255) < 80 && (data[i + 2] ?? 255) < 80) count++;
          }
          return count;
        });
      const box = await canvas.boundingBox();
      if (box === null) throw new Error('The paint canvas is not on screen.');
      const middle = box.y + box.height / 2;
      await swipe(page, { x: box.x + box.width * 0.15, y: middle }, { x: box.x + box.width * 0.4, y: middle });
      await expect.poll(redPixels).toBeGreaterThan(1000);
      const stroke = await redPixels();

      await tap(
        page
          .getByRole('toolbar', { name: paint.tools.text })
          .getByRole('button', { name: paint['tool-effects'].text, exact: true }),
      );
      await tap(page.getByRole('button', { name: effects.mirror.text, exact: true }));
      await expect.poll(redPixels).toBeGreaterThan(stroke * 1.8);
      // Under the app's response policy the worker runs. A blocked one would leave none here.
      expect(page.workers().map((worker) => worker.url())).toContainEqual(
        expect.stringContaining('pictureEffect.worker'),
      );

      await tap(page.getByRole('button', { name: paint.gallery.text }));
      await tap(page.getByRole('button', { name: paint.exportPicture.text }));
      await answerGate(page, await wordGateAnswer(page));
      await expect
        .poll(() => hostMessages(page))
        .toContainEqual({
          type: 'savePictures',
          pictures: [
            {
              name: expect.stringMatching(/^Wild Kids picture [\w-]+\.png$/),
              data: expect.stringMatching(/^iVBORw0KGgo/),
            },
          ],
        });
      clean(app);
    });

    test('a grown-up reads the field notes, with the chosen age readable', async ({ context, page }) => {
      const app = await openTouchApp(context, page, readyChild());
      await expect(homeMap(page)).toBeVisible();
      await tap(page.getByRole('button', { name: fieldGuide.title.text }));
      await tap(page.getByRole('button', { name: fieldGuide.parents.text }));
      await answerGate(page, await wordGateAnswer(page));
      const age = page.getByRole('button', { name: profiles['band-band-3-5'].text });
      await expect(age).toHaveAttribute('aria-pressed', 'true');
      // As on the first launch, the app locks the page at its fitted size.
      await expectAccessible(page, { except: ['meta-viewport'] });
      clean(app);
    });

    test('the parent corner has no desktop-only controls', async ({ context, page }) => {
      const app = await openTouchApp(context, page, readyChild());
      await expect(homeMap(page)).toBeVisible();
      await openParentCorner(page);
      await openCornerTab(page, 'app');
      await expect(page.getByRole('heading', { name: platform.guidedTitle.text })).toBeVisible();
      await expect(page.getByRole('switch', { name: corner.kiosk.text })).toHaveCount(0);
      clean(app);
    });
  });
}

test.describe('the paint colors on a phone', () => {
  test.use({ ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true });

  for (const band of ['band-6-8', 'band-9-12'] as const) {
    test(`${band}: every color, the mixer, and the dropper are whole on the screen`, async ({ context, page }) => {
      const app = await openTouchApp(context, page, databaseWith(savedProfiles([{ ...child, band }], child.id)));
      await expect(homeMap(page)).toBeVisible();
      await goTo(page, `#${PAINT_STUDIO_PATH}`);
      await expect(page.locator('.wk-paint-screen[data-ready="true"]')).toBeVisible();

      await allShow(page.getByRole('group', { name: paint.colors.text }).getByRole('button'));
      clean(app);
    });
  }
});

test.describe('data from version 0.2.0', () => {
  test.use({ ...DEVICES['iPhone landscape'], hasTouch: true, isMobile: true });

  test('opens with its player, colored page, and finished lesson', async ({ context, page }) => {
    const saved = releasedData('v0.2.0');
    const app = await openTouchApp(context, page, saved);
    // The same child is still chosen, so the app goes straight to the meadow.
    await expect(homeMap(page)).toBeVisible();
    await tap(page.getByRole('button', { name: fieldGuide.title.text }));
    await tap(page.locator(`[data-key="${saved.region.topic}"] button`));
    await tap(page.getByRole('button', { name: fieldGuide.paint.text, exact: true }));
    await expect(page.locator(`svg [data-region="${String(saved.region.index)}"]`).first()).toHaveAttribute(
      'fill',
      saved.region.fill,
    );
    // The journal is the same document, read and kept, not set aside and started over.
    const journalKey = `profile/${savedChildId(saved)}/activity/field-guide`;
    const journal = await page.evaluate(async (key) => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const opening = indexedDB.open('wild-kids-computers');
        opening.addEventListener('success', () => resolve(opening.result));
      });
      const reading = db.transaction('documents').objectStore('documents').get(key);
      const record = await new Promise<unknown>((resolve) => {
        reading.addEventListener('success', () => resolve(reading.result));
      });
      db.close();
      return JSON.stringify(record);
    }, journalKey);
    expect(journal).toContain(saved.lesson);
    clean(app);
  });
});
