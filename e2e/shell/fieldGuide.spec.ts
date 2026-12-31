import { expect, test } from '@playwright/test';
import { strings as closing } from '../../src/app/closing/strings.ts';
import { strings as lab } from '../../src/features/field-guide/labs/strings.ts';
import { readAudioLog } from '../support/audioLog.ts';
import { advanceClock } from '../support/clock.ts';
import { loadE2eCatalog } from '../support/fieldGuideCatalog.ts';
import { strings } from '../../src/features/field-guide/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { FIXTURE_PROFILE, launchApp, restartApp } from '../support/launchApp.ts';
import { savedProfiles, answerGate, gateDialog, waitForHome, wordGateAnswer } from './shellSupport.ts';
import { strings as controls } from '../../src/core/strings/shared/controls.ts';

test('a child can check a lesson and only an adult can sign off the real-world task', async () => {
  const modules = await loadE2eCatalog();
  let app = await launchApp({});
  try {
    const { page } = app;
    await waitForHome(page);
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
    await click(strings.title.text);
    // The default window holds every topic on one page.
    await expect(page.locator('.fg-tile')).toHaveCount(modules.length);
    await expectAccessible(page);
    const anatomy = modules[0];
    const lesson = anatomy?.lessons[0];
    if (!anatomy || !lesson || lesson.doIt !== undefined || lesson.steps !== undefined) {
      throw new Error('Anatomy example missing');
    }
    const answer = lesson.choices[lesson.answer];
    const other = lesson.choices.find((c) => c !== answer);
    if (!answer || !other) throw new Error('Anatomy choices missing');
    await click(anatomy.title.text);
    await click(lesson.title.text);
    await expect(page.getByText(lesson.demo.text, { exact: false })).toBeVisible();
    await click(strings.check.text);
    await click(other.label.text);
    await expect(page.getByRole('status')).toContainText(strings.retry.text);
    await expect(page.getByRole('status')).not.toContainText(lesson.because.text);
    await click(other.label.text);
    await expect(page.getByRole('status')).toContainText(lesson.because.text);
    await click(answer.label.text);
    await expect(page.getByText(lesson.practice.text)).toBeVisible();
    await click(strings.parents.text);
    await expect(gateDialog(page, 'field-guide')).toBeVisible();
    await expect(page.getByText(strings.sign.text)).toHaveCount(0);
    await answerGate(page, await wordGateAnswer(page));
    await click(strings.sign.text);
    await expect(page.getByText(strings.finished.text)).toBeVisible();
    app = await restartApp(app);
    await waitForHome(app.page);
    await app.page.getByRole('button', { name: strings.title.text }).click();
    await app.page.getByRole('button', { name: strings.parents.text }).click();
    await answerGate(app.page, await wordGateAnswer(app.page));
    await expect(app.page.getByText(strings.finished.text)).toBeVisible();
  } finally {
    await app.close();
  }
});

test('the clock lab observes session limits and keeps the new topic instruction audible', async () => {
  const profile = { ...FIXTURE_PROFILE, band: 'band-3-5' } as const;
  const app = await launchApp(
    { band: profile.band },
    { documents: savedProfiles([profile], profile.id, { sessionLengthMinutes: 5 }) },
  );
  try {
    const { page } = app;
    await waitForHome(page);
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
    await click(strings.title.text);
    await page.locator('[data-key="drawing"] button').click();
    await expect.poll(async () => (await readAudioLog(page)).map((e) => e.name)).toContain(strings.choose.id);
    await click(controls.goBack.text);
    await page.locator('[data-key="time"] button').click();
    await click(strings.lab.text);
    await expect(page.getByRole('button', { name: lab.hour.text })).toBeVisible();
    await advanceClock(page, 5 * 60_000);
    const closingHeading = page.getByRole('heading', { name: closing.heading.text });
    for (let step = 0; step < 12; step += 1) {
      if (await closingHeading.isVisible()) break;
      await click(lab.hour.text);
      await page.waitForTimeout(100);
    }
    await expect(closingHeading).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});

test('a keyboard fills a region, and a brush line needs no held button', async () => {
  const app = await launchApp({});
  try {
    const { page } = app;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text }).click();
    await page.locator('[data-key="anatomy"] button').click();
    await page.getByRole('button', { name: strings.paint.text }).click();
    const region = page.locator('svg [data-region="0"]').first();
    const before = await region.getAttribute('fill');
    await region.focus();
    await page.keyboard.press('Enter');
    await expect(region).not.toHaveAttribute('fill', before ?? '');
    await page.getByRole('button', { name: strings.brush.text, exact: true }).click();
    const paper = page.locator('.fg-sheet svg');
    await paper.click({ position: { x: 30, y: 26 } });
    await paper.click({ position: { x: 160, y: 93 } });
    await expect(paper.locator('polyline')).toHaveCount(1);
    await page.getByRole('button', { name: strings.undo.text }).click();
    await expect(paper.locator('polyline')).toHaveCount(0);
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});

test('a drawing can finish before the session closes', async () => {
  const profile = { ...FIXTURE_PROFILE, band: 'band-3-5' } as const;
  const app = await launchApp(
    { band: profile.band },
    { documents: savedProfiles([profile], profile.id, { sessionLengthMinutes: 5 }) },
  );
  try {
    const { page } = app;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text }).click();
    await page.locator('[data-key="anatomy"] button').click();
    await page.getByRole('button', { name: strings.paint.text }).click();
    const paper = page.locator('.fg-sheet svg');
    await paper.scrollIntoViewIfNeeded();
    const box = await paper.boundingBox();
    if (!box) throw new Error('Missing coloring page');
    await page.mouse.move(box.x + 30, box.y + 40);
    await page.mouse.down();
    await advanceClock(page, 5 * 60_000);
    await page.mouse.move(box.x + 100, box.y + 100);
    await expect(paper.locator('polyline')).toHaveCount(1);
    await page.mouse.up();
    await expect(page.getByRole('heading', { name: closing.heading.text })).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});

test('a child completes a Do it lesson with click-to-pick-up and click-to-place', async () => {
  const app = await launchApp({ band: 'band-3-5' });
  try {
    const { page } = app;
    await waitForHome(page);
    await page.getByRole('button', { name: strings.title.text, exact: true }).click();
    await page.locator('[data-key="practical-life"] button').click();
    await page.getByRole('button', { name: 'Take care of a laptop', exact: true }).click();
    await page.getByRole('button', { name: strings.check.text, exact: true }).click();
    const drop = async (itemId: string, targetId: string) => {
      await page.locator(`[data-item-id="${itemId}"]`).click();
      await page.locator(`[data-target-id="${targetId}"]`).click();
    };
    await drop('laptop', 'laptop-table');
    await drop('cup', 'snack-table');
    await drop('apple', 'snack-table');
    await expect(page.getByText('Drinks can spill. Keep them on another table.')).toBeVisible();
    await expectAccessible(page);
  } finally {
    await app.close();
  }
});
