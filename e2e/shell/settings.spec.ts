import { expect, test } from '@playwright/test';
import { ACTIVITY_PATH } from '../../src/activityShell/paths.ts';
import { strings as cornerStrings } from '../../src/app/parent-corner/strings.ts';
import { strings as homeStrings } from '../../src/app/home/strings.ts';
import { strings as typingStrings } from '../../src/features/computer-skills/activities/typing-course/strings.ts';
import { strings as wakeStrings } from '../../src/features/computer-skills/activities/wake-the-meadow/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { launchApp, restartApp, type LaunchedApp } from '../support/launchApp.ts';
import { openCornerTab, openParentCorner, waitForHome } from './shellSupport.ts';
import { strings as controls } from '../../src/core/strings/shared/controls.ts';

let launched: LaunchedApp;

test.afterEach(async () => {
  await launched.close();
});

test('a setting changed in the parent corner survives a restart and applies to the whole app', async () => {
  launched = await launchApp({ band: 'band-6-8' });
  let { page } = launched;
  await waitForHome(page);
  await openParentCorner(page);
  await openCornerTab(page, 'settings');

  const textSize = page.getByRole('group', { name: cornerStrings.textSize.text });
  await textSize.getByText(cornerStrings['text-size-larger'].text).click();
  await expect(page.getByText(cornerStrings.previewText.text)).toHaveAttribute('data-text-size', 'larger');
  // The parent corner itself keeps standard text; the child's screens get the new size.
  await expect(page.locator('html')).not.toHaveAttribute('data-text-size', 'larger');
  await page.getByRole('button', { name: controls.backToMeadow.text }).click();
  await waitForHome(page);
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'larger');

  launched = await restartApp(launched);
  ({ page } = launched);
  await waitForHome(page);
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'larger');
  await openParentCorner(page);
  await openCornerTab(page, 'settings');
  await expect(
    page.getByRole('group', { name: cornerStrings.textSize.text }).getByRole('radio', {
      name: cornerStrings['text-size-larger'].text,
    }),
  ).toBeChecked();
});

test('the parent corner shows the third-party notices the build ships', async () => {
  launched = await launchApp({ band: 'band-6-8' });
  const { page } = launched;
  await waitForHome(page);
  await openParentCorner(page);
  await openCornerTab(page, 'app');
  const section = page.getByRole('region', { name: cornerStrings.notices.text });
  await section.getByRole('button', { name: cornerStrings.showNotices.text }).click();
  const text = section.locator('pre');
  // The notices name a bundled package with its license text, the emoji license, and the voice model.
  await expect(text).toContainText('react-dom');
  await expect(text).toContainText('Copyright (c) Microsoft Corporation.');
  await expect(text).toContainText('Kokoro-82M');
  await expect(text).toContainText('SIL Open Font License');
  await expect(page.getByRole('region', { name: cornerStrings.accessHelp.text })).toContainText(
    cornerStrings.accessHelpSummary.text,
  );
  await expectAccessible(page);
});

test('strong contrast, steady hands, and per-child activity visibility apply across child screens', async () => {
  launched = await launchApp({ band: 'band-3-5' });
  const { page } = launched;
  await waitForHome(page);
  await openParentCorner(page);
  await openCornerTab(page, 'settings');

  // Strong contrast and pointer size.
  await page.getByRole('switch', { name: cornerStrings.highContrast.text }).click();
  await page
    .getByRole('group', { name: cornerStrings.pointerSize.text })
    .getByText(cornerStrings['pointer-biggest'].text)
    .click();

  // Hide a band-3-5 game and open a band-9-12 game for this band-3-5 child.
  const wakeId = 'wake-the-meadow';
  const typingId = 'typing-course';
  const csSummary = page.locator('details[data-games-area="computer-skills"] > summary');
  await csSummary.click();
  await page.getByRole('switch', { name: wakeStrings.title.text }).click();
  await page.getByRole('switch', { name: typingStrings.title.text }).click();

  await page.getByRole('button', { name: controls.backToMeadow.text }).click();
  await waitForHome(page);
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await expect(page.locator('html')).toHaveAttribute('data-pointer-size', 'biggest');
  await expect(page.locator('.wk-home-map-art')).toBeHidden();
  await expectAccessible(page);

  // Open computer skills area: hidden game is gone, cross-band game is shown.
  await page.getByRole('button', { name: homeStrings['place-computer-skills'].text }).click();
  await expect(page.locator(`[data-activity-tile="${wakeId}"]`)).toHaveCount(0);
  await expect(page.locator(`[data-activity-tile="${typingId}"]`)).toHaveCount(1);

  // Direct route to the hidden game redirects back to the area.
  await page.evaluate((path) => {
    location.hash = `#${path}`;
  }, ACTIVITY_PATH(wakeId));
  await expect(page).toHaveURL(/#\/area\/computer-skills/);

  // Direct route to the cross-band game opens it while keeping band-3-5 look and target size.
  await page.evaluate((path) => {
    location.hash = `#${path}`;
  }, ACTIVITY_PATH(typingId));
  await expect(page.locator(`[data-activity="${typingId}"]`)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-band', 'band-3-5');
});
