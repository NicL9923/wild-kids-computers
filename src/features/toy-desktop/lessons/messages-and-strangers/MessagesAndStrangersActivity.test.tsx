// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import { screenKit } from '../harness/screenKit.ts';
import { STALL_HINT_MS } from '../harness/useStallHint.ts';
import { generateLevel, MESSAGES, type Choice, type MessageId } from './level.ts';
import MessagesAndStrangersActivity, { NEXT_PAUSE_MS } from './MessagesAndStrangersActivity.tsx';
import { strings } from './strings.ts';

function start(difficulty = 1, seed = 5, band: Band = 'band-6-8') {
  const level = generateLevel(seed, difficulty, band);
  const made = screenKit('messages-and-strangers');
  const view = render(<MessagesAndStrangersActivity level={level} band={band} kit={made.kit} />);
  const button = (choice: Choice) => {
    const found = view.container.querySelector<HTMLButtonElement>(`[data-choice="${choice}"]`);
    if (found === null) throw new Error(`no ${choice} button`);
    return found;
  };
  const message = () => view.container.querySelector<HTMLElement>('[data-message]');
  const current = () => message()?.dataset.message ?? null;
  const press = (choice: Choice) => fireEvent.click(button(choice));
  const wait = (ms: number) => act(() => made.scheduler.advance(ms));
  return { ...made, level, button, message, current, press, wait };
}

const kindOf = (id: MessageId): Choice => MESSAGES.find((each) => each.id === id)?.kind ?? 'show';

afterEach(cleanup);

describe('Messages and strangers', () => {
  it('reads each message out, and reads it again when tapped', () => {
    const lesson = start();
    expect(lesson.heard.instruction).toHaveLength(2);
    const card = lesson.message();
    if (card === null) throw new Error('no message on screen');
    fireEvent.click(card);
    expect(lesson.heard.said).toHaveLength(1);
  });

  it('ends the round once every message has a safe choice', () => {
    const lesson = start(5);
    for (const id of lesson.level.messages) {
      expect(lesson.current()).toBe(id);
      lesson.press(kindOf(id));
      lesson.wait(NEXT_PAUSE_MS);
    }
    expect(lesson.heard.wrong).toBe(0);
    expect(lesson.heard.rounds).toBe(1);
  });

  it('stays on a message after an unsafe choice, says why, and points at a safe one after two', () => {
    const lesson = start();
    const targetIndex = lesson.level.messages.findIndex((id) => kindOf(id) !== 'answer');
    if (targetIndex < 0) throw new Error('round has a message with an unsafe choice');
    for (let i = 0; i < targetIndex; i += 1) {
      const id = lesson.level.messages[i];
      if (id !== undefined) lesson.press(kindOf(id));
      lesson.wait(NEXT_PAUSE_MS);
    }
    const id = lesson.level.messages[targetIndex];
    if (id === undefined) throw new Error('no message');
    const kind = kindOf(id);
    const unsafe: Choice = 'answer';
    lesson.press(unsafe);
    lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.current()).toBe(id);
    expect([strings.dontKnowThem.id, strings.showThis.id, strings.showKnownRisk.id]).toContain(
      lesson.heard.said.at(-1),
    );
    lesson.press(unsafe);
    expect(lesson.button(kind).dataset.highlight).toBe('true');
  });

  it('accepts showing a known person’s message to a grown-up with no mistake', () => {
    const lesson = start(5);
    const knownIndex = lesson.level.messages.findIndex((id) => kindOf(id) === 'answer');
    if (knownIndex < 0) throw new Error('round has a known sender');
    for (let i = 0; i < knownIndex; i += 1) {
      const id = lesson.level.messages[i];
      if (id !== undefined) lesson.press(kindOf(id));
      lesson.wait(NEXT_PAUSE_MS);
    }
    lesson.press('show');
    expect(lesson.heard.wrong).toBe(0);
    // Difficulty 5 has 7 messages; if knownIndex happened to be last, praise is youDidIt.
    const expected = knownIndex + 1 < lesson.level.messages.length ? strings.thanksKnown.id : 'feedback.youDidIt';
    expect(lesson.heard.said.at(-1)).toBe(expected);
  });

  it('treats leaving a risky message alone as a first step with no mistake and lights up Show a grown-up', () => {
    const lesson = start(5);
    const riskyIndex = lesson.level.messages.findIndex((id) => kindOf(id) === 'show');
    if (riskyIndex < 0) throw new Error('round has a risky message');
    for (let i = 0; i < riskyIndex; i += 1) {
      const id = lesson.level.messages[i];
      if (id !== undefined) lesson.press(kindOf(id));
      lesson.wait(NEXT_PAUSE_MS);
    }
    const riskyId = lesson.level.messages[riskyIndex];
    const entry = MESSAGES.find((each) => each.id === riskyId);
    const expectedPrompt =
      entry !== undefined && 'knownRisk' in entry && entry.knownRisk
        ? strings.goodLeaveNowShowKnown.id
        : strings.goodLeaveNowShow.id;
    lesson.press('leave');
    expect(lesson.heard.wrong).toBe(0);
    expect(lesson.current()).toBe(riskyId);
    expect(lesson.button('show').dataset.highlight).toBe('true');
    expect(lesson.heard.instruction).toEqual([expectedPrompt]);
    lesson.press('show');
    lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.heard.wrong).toBe(0);
    expect(lesson.current()).not.toBe(riskyId);
  });

  it('rejects answering every unexpected request from a known name and asks to check with a trusted grown-up', () => {
    for (const target of MESSAGES.filter((each) => 'knownRisk' in each && each.knownRisk)) {
      cleanup();
      const made = screenKit('messages-and-strangers');
      const view = render(
        <MessagesAndStrangersActivity level={{ messages: [target.id] }} band='band-9-12' kit={made.kit} />,
      );
      const answer = view.container.querySelector<HTMLButtonElement>('[data-choice="answer"]');
      if (answer === null) throw new Error('no answer button');
      fireEvent.click(answer);
      expect(made.heard.wrong, target.id).toBe(1);
      expect(made.heard.said.at(-1), target.id).toBe(strings.showKnownRisk.id);
    }
  });

  it('takes one choice per message, however fast the child taps', () => {
    const lesson = start();
    const id = lesson.level.messages[0];
    if (id === undefined) throw new Error('no message');
    lesson.press(kindOf(id));
    lesson.press(kindOf(id));
    lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.current()).toBe(lesson.level.messages[1]);
  });

  it('points at a safe choice after a quiet spell', () => {
    const lesson = start();
    lesson.wait(STALL_HINT_MS);
    const id = lesson.level.messages[0];
    if (id === undefined) throw new Error('no message');
    expect(lesson.button(kindOf(id)).dataset.highlight).toBe('true');
  });

  it('accepts Leave it on an ordinary message and never claims knowing the name makes it safe (finding 8)', () => {
    const lesson = start(1, 14, 'band-6-8');
    const ballIndex = lesson.level.messages.indexOf('friend-ball');
    expect(ballIndex).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < ballIndex; i += 1) {
      const id = lesson.level.messages[i];
      if (id !== undefined) lesson.press(kindOf(id));
      lesson.wait(NEXT_PAUSE_MS);
    }
    expect(lesson.current()).toBe('friend-ball');
    lesson.press('leave');
    expect(lesson.heard.wrong).toBe(0);
    lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.current()).not.toBe('friend-ball');

    // On a fresh run, showing friend-ball must explain what makes it ordinary without saying knowing them makes it safe.
    cleanup();
    const again = screenKit('messages-and-strangers');
    const ballView = render(
      <MessagesAndStrangersActivity
        level={{ messages: ['friend-ball', 'dad-dinner'] }}
        band='band-6-8'
        kit={again.kit}
      />,
    );
    const show = ballView.container.querySelector<HTMLButtonElement>('[data-choice="show"]');
    if (show === null) throw new Error('no show button');
    fireEvent.click(show);
    expect(again.heard.wrong).toBe(0);
    const spoken = again.heard.said.at(-1);
    const text = Object.values(strings).find((entry) => entry.id === spoken)?.text ?? spoken ?? '';
    expect(text.toLowerCase()).not.toContain('you know them');
    expect(text.toLowerCase()).toContain('everyday');
  });
});
