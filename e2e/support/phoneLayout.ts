/* oxlint-disable unicorn/consistent-function-scoping -- the helpers run in the page, which cannot see the file scope */
import { expect, type Page } from '@playwright/test';

/**
 * Checks an activity's stage the way the iPhone app shows it. The app lays a phone out for a page
 * of at least 1024 by 640 and shows it smaller (src/platform/viewportFit.ts). A browser context
 * honors that only with `isMobile`, so a check without it measures a layout no phone ever shows.
 */

/** The smallest thing to touch, in points on the glass, from Apple's guidance. */
const TARGET_POINTS = 44;
/** The narrowest a picture may be drawn and still be seen and counted, in points on the glass. */
export const COUNTING_POINTS = 14;

/** Fails when the context ignored the viewport fit, which would make every other check moot. */
export async function expectFittedPage(page: Page): Promise<void> {
  const view = await page.evaluate(() => ({ width: window.innerWidth, scale: window.visualViewport?.scale ?? 1 }));
  expect(view.width, 'the page is laid out for a phone, with isMobile').toBeGreaterThanOrEqual(1024);
  expect(view.scale).toBeLessThan(1);
}

/** The parts of one activity's stage that break a rule on purpose. */
export interface Allowed {
  /** A part that scrolls or zooms because that is the lesson. It is not checked inside. */
  readonly scene?: string;
  /** A hidden layer drawn exactly behind a control, which is meant to lie under it. */
  readonly underlay?: string;
  /** Points a control may go down to where 44 cannot fit on the glass. */
  readonly targetPoints?: number;
  /** The same, for the keys of the screen keyboard only. */
  readonly keyPoints?: number;
  /** Points a picture may go down to where the whole screen is shrunk further. */
  readonly picturePoints?: number;
}

/**
 * What a child could not see or reach on the activity's stage:
 * - a control, words, or a picture cut off by the stage or by a box around it,
 * - a picture drawn too small to see, or pictures lying on each other,
 * - a control something else covers, or two controls on each other,
 * - words, a picture, or a drop box lying under a control,
 * - a control under 44 points on the glass,
 * - a box that has to scroll.
 */
export function layoutProblems(page: Page, allowed: Allowed = {}): Promise<string[]> {
  const {
    scene,
    underlay,
    targetPoints = TARGET_POINTS,
    keyPoints = targetPoints,
    picturePoints = COUNTING_POINTS,
  } = allowed;
  return page.locator('.wk-activity-stage').evaluate(
    (stage, { lessonScene, hiddenUnderlay, controlPoints, screenKeyPoints, drawnPoints }) => {
      const problems = new Set<string>();
      const scale = window.visualViewport?.scale ?? 1;
      const CONTROLS = 'button, input, textarea, [role="button"], [role="slider"]';
      const all = [...stage.querySelectorAll('*')].filter(
        (element) =>
          element.closest('.wk-visually-hidden, .wk-feedback-layer') === null &&
          (lessonScene === null || element.closest(lessonScene) === null || element.matches(lessonScene)) &&
          (element.parentElement?.closest('svg') ?? null) === null &&
          element.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
      );
      const boxOf = (element: Element) => element.getBoundingClientRect();
      const name = (element: Element) => {
        const words = element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 30) ?? '';
        return `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}[${words}]`;
      };
      const clips = (element: Element) => {
        const { overflowX, overflowY } = getComputedStyle(element);
        return overflowX !== 'visible' || overflowY !== 'visible';
      };
      const outer = stage.getBoundingClientRect();
      /** The part of the page the element can be seen in: the stage, cut down by each box around it that clips. */
      const windowOf = (element: Element) => {
        let { left, top, right } = outer;
        let bottom = Math.min(outer.bottom, window.innerHeight);
        for (let up = element.parentElement; up !== null && up !== stage; up = up.parentElement) {
          if (!clips(up)) continue;
          const box = boxOf(up);
          left = Math.max(left, box.left);
          top = Math.max(top, box.top);
          right = Math.min(right, box.right);
          bottom = Math.min(bottom, box.bottom);
        }
        return { left, top, right, bottom };
      };
      const overlap = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
      /** Whether one picture takes a good part of another. Their clear margins may cross. */
      const hides = (a: DOMRect, b: DOMRect) =>
        Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
          Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) >
        Math.min(a.width * a.height, b.width * b.height) / 4;
      /** A round button is touched only inside its circle, so its corners may cross another's. */
      const isRound = (element: Element, box: DOMRect) => {
        const radius = getComputedStyle(element).borderTopLeftRadius;
        const pixels = radius.endsWith('%') ? (parseFloat(radius) / 100) * box.width : parseFloat(radius);
        return Math.abs(box.width - box.height) < 2 && pixels >= box.width / 2 - 1;
      };
      const circlesApart = (a: DOMRect, b: DOMRect) =>
        Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) >
        (a.width + b.width) / 2 - 2;

      const controls = all.filter((element) => element.matches(CONTROLS) && boxOf(element).width >= 2);
      /** What a child looks at: words, pictures, and boxes to drop things in. */
      const content = all.filter(
        (element) =>
          (hiddenUnderlay === null || element.closest(hiddenUnderlay) === null) &&
          element.closest(CONTROLS) === null &&
          element.querySelector(CONTROLS) === null &&
          boxOf(element).width >= 2 &&
          (element.matches('img, [data-carry-target]') ||
            [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())),
      );

      const drawings = all.filter((element) => element.matches('img, svg'));
      for (const element of new Set([...controls, ...content, ...drawings])) {
        const box = boxOf(element);
        const seen = windowOf(element);
        const out = Math.max(
          seen.left - box.left,
          seen.top - box.top,
          box.right - seen.right,
          box.bottom - seen.bottom,
        );
        if (out > 2) problems.add(`${name(element)} is cut off by ${String(Math.round(out))}`);
      }

      const pictures = all.filter((element) => element.matches('img'));
      for (const [index, picture] of pictures.entries()) {
        const box = boxOf(picture);
        const points = Math.min(box.width, box.height) * scale;
        if (points < drawnPoints - 0.1) problems.add(`${name(picture)} is drawn at ${points.toFixed(1)} points`);
        for (const other of pictures.slice(index + 1)) {
          if (hides(box, boxOf(other))) problems.add(`${name(picture)} lies on the picture ${name(other)}`);
        }
      }

      for (const [index, control] of controls.entries()) {
        const box = boxOf(control);
        const points = Math.min(box.width, box.height) * scale;
        const needed = control.matches('.screen-key') ? screenKeyPoints : controlPoints;
        if (points < needed - 0.1) problems.add(`${name(control)} is ${points.toFixed(1)} points`);
        const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        const reached = at !== null && (control.contains(at) || at.contains(control) || at.closest('label') !== null);
        if (!reached) {
          problems.add(`${name(control)} is covered by ${at === null ? 'nothing' : name(at)}`);
        }
        for (const other of [...controls.slice(index + 1), ...content]) {
          if (control.contains(other) || other.contains(control)) continue;
          const otherBox = boxOf(other);
          const apart = isRound(control, box) && isRound(other, otherBox) && circlesApart(box, otherBox);
          if (!apart && overlap(box, otherBox)) problems.add(`${name(control)} lies on ${name(other)}`);
        }
      }

      for (const element of [stage, ...all]) {
        const { overflowX, overflowY } = getComputedStyle(element);
        const scrolls = (overflow: string, extra: number) =>
          (overflow === 'auto' || overflow === 'scroll') && extra > 2;
        if (lessonScene !== null && element.matches(lessonScene)) continue;
        if (
          scrolls(overflowY, element.scrollHeight - element.clientHeight) ||
          scrolls(overflowX, element.scrollWidth - element.clientWidth)
        ) {
          problems.add(`${name(element)} scrolls`);
        }
      }
      return [...problems];
    },
    {
      lessonScene: scene ?? null,
      hiddenUnderlay: underlay ?? null,
      controlPoints: targetPoints,
      screenKeyPoints: keyPoints,
      drawnPoints: picturePoints,
    },
  );
}

/** Every answer of a pick-one round says whether it has been given (useChoiceRound). */
const ANSWERS = '[data-answer]';

/**
 * The smallest font size or width among the matches, in points on the glass. Throws when nothing
 * matches, so a check never passes by measuring nothing.
 */
export async function smallestPoints(page: Page, selector: string, size: 'font' | 'width'): Promise<number> {
  const points = await page.locator(selector).evaluateAll((elements, measure) => {
    const scale = window.visualViewport?.scale ?? 1;
    return elements.map(
      (element) =>
        scale *
        (measure === 'font' ? parseFloat(getComputedStyle(element).fontSize) : element.getBoundingClientRect().width),
    );
  }, size);
  if (points.length === 0) throw new Error(`Nothing on the page matches ${selector}.`);
  return Math.min(...points);
}

/**
 * Plays a pick-one round to its two states that add things to the screen: the answer pointed out
 * with its explanation, and the answer given, with what follows it. Calls `check` in each.
 * Does nothing for a stage with no answers to pick.
 */
export async function playToAnswer(page: Page, id: string, check: (state: string) => Promise<void>): Promise<void> {
  const stage = page.locator('.wk-activity-stage');
  const answers = stage.locator(`:is(${ANSWERS})`);
  if ((await answers.count()) === 0) return;
  const settled = stage.locator(`:is(${ANSWERS}):is([data-hint="true"], [data-answer="true"])`);
  // Each pick is wrong or right, so the answer stands out before the choices run out.
  for (let pick = await answers.count(); pick > 0 && (await settled.count()) === 0; pick--) {
    await stage.locator(`:is(${ANSWERS}):enabled:not([data-tried="true"])`).first().click();
  }
  if ((await stage.locator('[data-hint="true"]').count()) > 0) {
    await check('with the answer pointed out');
    await stage.locator(`:is(${ANSWERS})[data-hint="true"]`).click();
  }
  await expect(stage.locator('[data-answer="true"]').first(), `${id} shows the answer`).toBeVisible();
  await check('answered');
}

/**
 * Words that break across two lines inside a visible tile, label, or icon without a space or
 * hyphen. A button whose words wrap cleanly at spaces passes.
 */
export function midWordBreaks(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll((elements) => {
    const broken = new Set<string>();
    const range = document.createRange();
    for (const element of elements) {
      if (element.closest('.wk-visually-hidden, [hidden], [inert]') !== null) continue;
      if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if (node.parentElement?.closest('.wk-visually-hidden, [hidden]') !== null) continue;
        const text = node.textContent ?? '';
        const pattern = /[^\s\-/]+/g;
        for (let match = pattern.exec(text); match !== null; match = pattern.exec(text)) {
          const word = match[0];
          if (word.length < 2) continue;
          range.setStart(node, match.index);
          range.setEnd(node, match.index + word.length);
          const tops: number[] = [];
          for (const rect of range.getClientRects()) {
            if (rect.width < 1 || rect.height < 1) continue;
            if (!tops.some((top) => Math.abs(top - rect.top) <= 4)) tops.push(rect.top);
          }
          if (tops.length >= 2) broken.add(`${word} (${String(tops.length)} lines)`);
        }
      }
    }
    return [...broken];
  });
}
