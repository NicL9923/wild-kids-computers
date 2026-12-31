// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { asLookBand, type Band } from '../../../../core/bands.ts';
import { screenKit } from '../harness/screenKit.ts';
import { STALL_HINT_MS } from '../harness/useStallHint.ts';
import { generateLevel } from './level.ts';
import PopUpsAndTricksActivity, { NEXT_PAUSE_MS } from './PopUpsAndTricksActivity.tsx';
import { strings } from './strings.ts';

function start(seed = 5, difficulty = 2, band: Band = 'band-6-8') {
  const level = generateLevel(seed, difficulty, band);
  const made = screenKit('pop-ups-and-tricks');
  const view = render(<PopUpsAndTricksActivity level={level} band={asLookBand(band)} kit={made.kit} />);
  const find = (selector: string) => view.container.querySelector<HTMLButtonElement>(selector);
  const press = (selector: string) => {
    const button = find(selector);
    if (button === null) throw new Error(`nothing to press at ${selector}`);
    fireEvent.click(button);
  };
  const wait = async (ms: number) => {
    await act(async () => {
      made.scheduler.advance(ms);
      await Promise.resolve();
      await Promise.resolve();
    });
  };
  const popUp = () => find('[data-popup]')?.dataset.popup ?? null;
  return { ...made, level, find, press, wait, popUp };
}

const CLOSE = '.pt-close';
const TRICK = '.pt-trick';
const TELL = '.pt-tell';

afterEach(cleanup);

describe('Pop-ups and tricks', () => {
  it('shows the first pop-up, with its words in what the replay control says', () => {
    const lesson = start();
    expect(lesson.popUp()).toBe(lesson.level.popUps[0]);
    expect(lesson.heard.instruction).toContain(strings.instruction.id);
    expect(lesson.heard.instruction).toHaveLength(2);
  });

  it('nudges a click on the trick, keeps the pop-up, and points at Tell a grown-up after two', () => {
    const lesson = start();
    lesson.press(TRICK);
    expect(lesson.heard.said).toContain(strings.trick.id);
    expect(lesson.popUp()).toBe(lesson.level.popUps[0]);
    expect(lesson.find(TELL)?.dataset.highlight).toBe('false');
    lesson.press(TRICK);
    expect(lesson.heard.wrong).toBe(2);
    expect(lesson.find(TELL)?.dataset.highlight).toBe('true');
  });

  it.each([
    ['tell a grown-up directly', [TELL]],
    ['close the browser tab outside the page, then tell a grown-up', [CLOSE, TELL]],
  ])('moves to the next pop-up and then ends the round: %s', async (_, route) => {
    const lesson = start();
    for (const button of route) lesson.press(button);
    expect(lesson.heard.rounds).toBe(0);
    await lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.popUp()).toBe(lesson.level.popUps[1]);
    for (const button of route) lesson.press(button);
    await lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.heard.rounds).toBe(1);
  });

  it('closes the browser tab outside the page and prompts to tell a grown-up without moving on yet', async () => {
    const lesson = start();
    lesson.press(CLOSE);
    await lesson.wait(NEXT_PAUSE_MS * 2);
    expect(lesson.popUp()).toBeNull();
    expect(lesson.heard.instruction).toEqual([strings.tellNow.id]);
    lesson.press(TELL);
    await lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.popUp()).toBe(lesson.level.popUps[1]);
  });

  it('points at Tell a grown-up after a quiet spell, and again after closing the browser tab', async () => {
    const lesson = start();
    await lesson.wait(STALL_HINT_MS);
    expect(lesson.find(TELL)?.dataset.highlight).toBe('true');
    lesson.press(CLOSE);
    await lesson.wait(STALL_HINT_MS);
    expect(lesson.find(TELL)?.dataset.highlight).toBe('true');
  });

  it('accepts Tell a grown-up as complete on a trick pop-up with no fake X inside (finding 7)', async () => {
    const lesson = start(1, 1, 'band-6-8');
    expect(lesson.popUp()).toBe('virus-call');
    // No close button may sit inside the trick pop-up itself.
    expect(lesson.find('.pt-popup .pt-close')).toBeNull();
    lesson.press(TELL);
    await lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.heard.rounds).toBe(1);
    expect(lesson.heard.wrong).toBe(0);
  });

  it('allows only one transition per notice and requires Tell for updates (finding 9)', async () => {
    const lesson = start(6, 5, 'band-9-12');
    const first = lesson.level.popUps[0];
    expect(first).toBe('update-ready');
    // Trying to close the update notice must not finish it or advance.
    lesson.press(CLOSE);
    await lesson.wait(1200);
    expect(lesson.popUp()).toBe('update-ready');
    // Now press Tell once; pressing Tell again does nothing extra.
    lesson.press(TELL);
    await lesson.wait(NEXT_PAUSE_MS);
    const second = lesson.level.popUps[1];
    expect(second).toBe('free-tablet');
    expect(lesson.popUp()).toBe('free-tablet');
    // Closing the second pop-up with the browser control keeps it closed; no late callback reopens it.
    lesson.press(CLOSE);
    expect(lesson.popUp()).toBeNull();
    await lesson.wait(1500);
    expect(lesson.popUp()).toBeNull();
  });
});
