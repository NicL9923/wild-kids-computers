// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { screenKit } from '../harness/screenKit.ts';
import { STALL_HINT_MS } from '../harness/useStallHint.ts';
import { generateLevel } from './level.ts';
import PopUpsAndTricksActivity, { NEXT_PAUSE_MS } from './PopUpsAndTricksActivity.tsx';
import { strings } from './strings.ts';

/** A round with two pop-ups. */
function start() {
  const level = generateLevel(5, 2, 'band-6-8');
  const made = screenKit('pop-ups-and-tricks');
  const view = render(<PopUpsAndTricksActivity level={level} band='band-6-8' kit={made.kit} />);
  const find = (selector: string) => view.container.querySelector<HTMLButtonElement>(selector);
  const press = (selector: string) => {
    const button = find(selector);
    if (button === null) throw new Error(`nothing to press at ${selector}`);
    fireEvent.click(button);
  };
  const wait = (ms: number) => act(() => made.scheduler.advance(ms));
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

  it('nudges a click on the trick, keeps the pop-up, and points at the X after two', () => {
    const lesson = start();
    lesson.press(TRICK);
    expect(lesson.heard.said).toContain(strings.trick.id);
    expect(lesson.popUp()).toBe(lesson.level.popUps[0]);
    expect(lesson.find(CLOSE)?.dataset.highlight).toBe('false');
    lesson.press(TRICK);
    expect(lesson.heard.wrong).toBe(2);
    expect(lesson.find(CLOSE)?.dataset.highlight).toBe('true');
  });

  it.each([
    ['close first', [CLOSE, TELL]],
    ['ask a grown-up first', [TELL, CLOSE]],
  ])('moves to the next pop-up and then ends the round: %s', (_, route) => {
    const lesson = start();
    for (const button of route) lesson.press(button);
    expect(lesson.heard.rounds).toBe(0);
    lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.popUp()).toBe(lesson.level.popUps[1]);
    for (const button of route) lesson.press(button);
    lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.heard.rounds).toBe(1);
  });

  it('needs both: closing alone or telling alone does not move on', () => {
    const lesson = start();
    lesson.press(CLOSE);
    lesson.wait(NEXT_PAUSE_MS * 2);
    expect(lesson.popUp()).toBeNull();
    expect(lesson.heard.instruction).toEqual([strings.tellNow.id]);
    lesson.press(TELL);
    lesson.wait(NEXT_PAUSE_MS);
    lesson.press(TELL);
    lesson.wait(NEXT_PAUSE_MS * 2);
    expect(lesson.popUp()).toBe(lesson.level.popUps[1]);
    expect(lesson.heard.instruction).toEqual([strings.closeNow.id]);
  });

  it('points at the X after a quiet spell, then at the grown-up once it is closed', () => {
    const lesson = start();
    lesson.wait(STALL_HINT_MS);
    expect(lesson.find(CLOSE)?.dataset.highlight).toBe('true');
    expect(lesson.find(TELL)?.dataset.highlight).toBe('false');
    lesson.press(CLOSE);
    lesson.wait(STALL_HINT_MS);
    expect(lesson.find(TELL)?.dataset.highlight).toBe('true');
  });
});
