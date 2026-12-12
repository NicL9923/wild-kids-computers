import { expect, test } from '@playwright/test';
import { modules } from '../../src/core/curriculum/catalog/index.ts';
import { strings } from '../../src/features/field-guide/strings.ts';
import { expectAccessible } from '../support/accessibility.ts';
import { launchApp, restartApp } from '../support/launchApp.ts';
import { answerGate, gateDialog, waitForHome, wordGateAnswer } from './shellSupport.ts';

test('a child can check a lesson and only an adult can sign off the real-world task', async () => {
  let app = await launchApp({});
  try {
    const { page } = app;
    await waitForHome(page);
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
    await click(strings.title.text);
    await expect(page.locator('[data-topic]')).toHaveCount(modules.length);
    await expectAccessible(page);
    const anatomy = modules[0];
    const lesson = anatomy?.lessons[0];
    const answer = lesson?.choices[lesson.answer];
    const other = lesson?.choices.find((c) => c !== answer);
    if (!anatomy || !lesson || !answer || !other) throw new Error('Anatomy example missing');
    await click(anatomy.title.text);
    await click(lesson.title.text);
    await expect(page.getByText(lesson.demo.text, { exact: false })).toBeVisible();
    await click(strings.check.text);
    await click(other.label.text);
    await expect(page.getByRole('status')).toContainText(lesson.demo.text);
    await click(answer.label.text);
    await expect(page.getByText(lesson.practice.text)).toBeVisible();
    await click(strings.parents.text);
    await expect(gateDialog(page, 'field-guide')).toBeVisible();
    await expect(page.getByText(strings.sign.text)).toHaveCount(0);
    await answerGate(page, await wordGateAnswer(page));
    await click(strings.sign.text);
    await expect(page.getByText(strings.finished.text)).toBeVisible();
    await click(strings.sync.text);
    await expect(page.getByText(strings.synced.text)).toBeVisible();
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
