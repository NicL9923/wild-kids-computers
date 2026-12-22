// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { screenKit } from '../harness/screenKit.ts';
import { STALL_HINT_MS } from '../harness/useStallHint.ts';
import { CHOICES, generateLevel, isSafe, MESSAGES, type Choice, type MessageId } from './level.ts';
import MessagesAndStrangersActivity, { NEXT_PAUSE_MS } from './MessagesAndStrangersActivity.tsx';
import { strings } from './strings.ts';

function start(difficulty = 1) {
  const level = generateLevel(5, difficulty, 'band-6-8');
  const made = screenKit('messages-and-strangers');
  const view = render(<MessagesAndStrangersActivity level={level} band='band-6-8' kit={made.kit} />);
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
    const id = lesson.level.messages[0];
    if (id === undefined) throw new Error('no message');
    const unsafe = CHOICES.find((choice) => !isSafe(id, choice));
    if (unsafe === undefined) throw new Error('every choice is safe');
    lesson.press(unsafe);
    lesson.wait(NEXT_PAUSE_MS);
    expect(lesson.current()).toBe(id);
    expect([strings.knowThem.id, strings.dontKnowThem.id, strings.showThis.id]).toContain(lesson.heard.said.at(-1));
    lesson.press(unsafe);
    expect(lesson.button(kindOf(id)).dataset.highlight).toBe('true');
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
});
