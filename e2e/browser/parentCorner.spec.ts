import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { strings } from '../../src/app/parent-corner/strings.ts';
import { PARENT_CORNER_PATH } from '../../src/app/paths.ts';
import { documentNames } from '../../src/core/platform/names.ts';
import { strings as findTheKey } from '../../src/features/computer-skills/activities/find-the-key/strings.ts';
import { call, waitForBridge } from '../bridge/contract.ts';
import { solidPng } from '../bridge/png.ts';
import {
  answerGate,
  gateDialog,
  openCornerTab,
  parentCornerHeading,
  savedProfiles,
  wordGateAnswer,
} from '../shell/shellSupport.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { DEVICES, hostMessages, openTouchApp, targetsUnder } from '../support/touchApp.ts';

// A grown-up's visit, on the desktop build and on the iPhone and iPad build: see what a child did,
// get a deleted picture back, and take the whole family out to a file and back.

const FOX = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8', name: 'Maya' } as const;
const OWL = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-3-5', name: 'Sam' } as const;
const TOUCH_PAGE = 'http://127.0.0.1:4173/index.html?wkc-test=1';

const round = { mistakes: 3, hintsUsed: 1, at: 0 };

async function write(page: Page, name: string, value: unknown): Promise<void> {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  expect(await call(page, 'documents.write', name, text)).toMatchObject({ ok: true });
}

/** A family where Maya has played, painted three pictures, and deleted one of them. */
async function seed(page: Page): Promise<void> {
  await waitForBridge(page);
  for (const [name, text] of Object.entries(savedProfiles([FOX, OWL], OWL.id))) await write(page, name, text);
  await write(page, documentNames.progress(FOX.id), {
    version: 1,
    activities: {
      'find-the-key': {
        recentRounds: [round, round, round],
        daysPracticed: ['2026-11-10'],
        furthestStep: 0,
        difficulty: 1,
      },
    },
  });
  for (const [index, id] of ['first', 'second', 'deleted'].entries()) {
    const png = Uint8Array.from(solidPng(32, 24, [60 * index, 120, 200, 255]));
    expect(await call(page, 'pictures.save', FOX.id, { id, png, thumbnail: png })).toMatchObject({ ok: true });
  }
  expect(await call(page, 'pictures.trash', FOX.id, 'deleted')).toMatchObject({ ok: true });
  expect(await call(page, 'pictures.purge', FOX.id, 'deleted')).toMatchObject({ ok: true });
}

async function passGate(page: Page): Promise<void> {
  await expect(gateDialog(page, 'parent-corner')).toBeVisible();
  await answerGate(page, await wordGateAnswer(page));
  await expect(parentCornerHeading(page)).toBeVisible();
}

const picker = (page: Page) => page.getByRole('group', { name: strings.lookingAt.text });
const region = (page: Page, name: { text: string }) => page.getByRole('region', { name: name.text });

/** Looks at Maya, who is not the one playing, and reads what the overview says. */
async function readOverview(page: Page): Promise<void> {
  await picker(page).getByText(FOX.name).click();
  const games = region(page, strings.gamesLately);
  await expect(games.getByRole('listitem')).toContainText([findTheKey.title.text]);
  await expect(games.getByText(strings['still-helped'].text)).toBeVisible();
  await expect(region(page, strings.picturesLately).getByRole('img')).toHaveCount(2);
}

/** Brings the deleted picture back. */
async function restoreDeleted(page: Page): Promise<void> {
  await openCornerTab(page, 'pictures');
  const deleted = region(page, strings.deletedTitle);
  await expect(deleted.getByRole('listitem')).toHaveCount(1);
  await deleted.getByRole('button', { name: new RegExp(`^${strings.bringBack.text}:`) }).click();
  await expect(deleted.getByText(strings.broughtBack.text)).toBeVisible();
  await expect(deleted.getByRole('listitem')).toHaveCount(0);
  await expect(region(page, strings.childPictures).getByRole('listitem')).toHaveCount(3);
}

/** Restores the chosen file and checks that both children arrived beside the two already here. */
async function addFromBackup(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog', { name: strings.restoreTitle.text });
  await expect(dialog.getByRole('listitem')).toHaveCount(2);
  await expect(dialog.getByText(strings.restoreTwin.text)).toBeVisible();
  await expectAccessible(page, { except: ['meta-viewport'] });
  await dialog.getByRole('button', { name: strings.restoreAdd.text }).click();
  await expect(dialog).toBeHidden();
  await expect(region(page, strings.backup).getByText(strings.restoreDone.text)).toBeVisible();
  await expect(region(page, strings.children).getByRole('listitem')).toHaveCount(4);
}

async function everyPageIsAccessible(page: Page): Promise<void> {
  for (const tab of ['overview', 'skills', 'pictures', 'settings', 'family', 'app'] as const) {
    await openCornerTab(page, tab);
    // The touch app locks the page at its fitted size, as its web view does.
    await expectAccessible(page, { except: ['meta-viewport'] });
  }
}

/** Who plays is the same after the visit as before it. */
async function expectStillPlaying(page: Page): Promise<void> {
  const app = await call(page, 'documents.read', 'app');
  expect(app).toMatchObject({ ok: true, value: expect.stringContaining(`"lastActiveProfileId":"${OWL.id}"`) });
}

test.describe('the parent corner in a browser', () => {
  test.use({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });

  test.beforeEach(async ({ page }) => {
    await page.goto('/?wkc-test=1');
    await seed(page);
    await page.goto(`/?wkc-test=1#${PARENT_CORNER_PATH}`);
    await page.reload();
    await passGate(page);
  });

  test('shows one child, brings back a deleted picture, and keeps who is playing', async ({ page }) => {
    await readOverview(page);
    await everyPageIsAccessible(page);
    await restoreDeleted(page);
    await expectStillPlaying(page);
  });

  test('saves the family to one file and adds them again from it', async ({ page }) => {
    await openCornerTab(page, 'family');
    const backup = region(page, strings.backup);
    const downloading = page.waitForEvent('download');
    await backup.getByRole('button', { name: strings.makeBackup.text }).click();
    const file = await readFile(await (await downloading).path());
    await expect(backup.getByText(strings.backupSaved.text)).toBeVisible();

    const choosing = page.waitForEvent('filechooser');
    await backup.getByRole('button', { name: strings.restore.text }).click();
    await (await choosing).setFiles({ name: 'family.zip', mimeType: 'application/zip', buffer: file });
    await addFromBackup(page);
  });

  test('copies the support details from the button', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openCornerTab(page, 'app');
    const support = region(page, strings.support);
    await support.getByRole('button', { name: strings.copyDetails.text }).click();
    await expect(support.getByText(strings.detailsCopied.text)).toBeVisible();
    const shown = await support.getByLabel(strings.detailsLabel.text).textContent();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(shown);
  });
});

for (const device of ['iPad portrait', 'iPhone landscape'] as const) {
  test.describe(`the parent corner on an ${device}`, () => {
    test.use({ ...DEVICES[device], hasTouch: true, isMobile: true });

    test('shows one child, brings back a picture, and takes the family out and back', async ({ context, page }) => {
      const app = await openTouchApp(context, page);
      await page.goto(TOUCH_PAGE);
      await seed(page);
      await page.goto(`${TOUCH_PAGE}#${PARENT_CORNER_PATH}`);
      await page.reload();
      await passGate(page);
      await readOverview(page);
      // The overview is one screen on both.
      expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBe(0);
      await everyPageIsAccessible(page);
      for (const tab of ['overview', 'family', 'app'] as const) {
        await openCornerTab(page, tab);
        expect(await targetsUnder(page, 44), tab).toEqual([]);
      }
      await restoreDeleted(page);

      await openCornerTab(page, 'family');
      const backup = region(page, strings.backup);
      await backup.getByRole('button', { name: strings.makeBackup.text }).tap();
      await expect(backup.getByText(strings.backupSaved.text)).toBeVisible();
      const sent = (await hostMessages(page)).find(
        (message): message is { type: string; data: string } =>
          typeof message === 'object' && message !== null && Reflect.get(message, 'type') === 'saveBackup',
      );
      expect(sent?.data).toBeTruthy();

      // The document picker hands back the file just saved.
      await page.evaluate((data) => {
        const handler = window.webkit?.messageHandlers?.wkHost;
        if (handler === undefined) throw new Error('No native host.');
        const send = handler.postMessage.bind(handler);
        handler.postMessage = async (message) => (message.type === 'openBackup' ? { data } : send(message));
      }, sent?.data ?? '');
      await backup.getByRole('button', { name: strings.restore.text }).tap();
      await addFromBackup(page);
      await expectStillPlaying(page);

      expect(app.errors).toEqual([]);
      expect(app.outside).toEqual([]);
    });
  });
}
