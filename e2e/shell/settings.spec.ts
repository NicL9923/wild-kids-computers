import { expect, test } from '@playwright/test';
import { strings as cornerStrings } from '../../src/app/parent-corner/strings.ts';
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
  await expectAccessible(page);
});
