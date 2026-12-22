// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keepPageInPlaceAfterTyping } from './keyboardScroll.ts';

const VIEW = 800;
let stop = () => {};

/** A page in WebKit: `slide` is how far it thinks the keyboard still pushes the page up. */
function webKit(contentHeight: number, scrolled = 0) {
  const state = { slide: 0, scrolled };
  const viewport = Object.assign(new EventTarget(), { height: VIEW });
  Object.defineProperty(viewport, 'offsetTop', { get: () => state.slide });
  Object.defineProperty(viewport, 'pageTop', { get: () => state.scrolled + state.slide });
  vi.stubGlobal('visualViewport', viewport);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(contentHeight);
  const scrollTo = vi.fn<(x: number, y: number) => void>((_x, y) => {
    state.slide = 0;
    state.scrolled = y;
  });
  vi.stubGlobal('scrollTo', scrollTo);
  const field = document.createElement('input');
  document.body.append(field);
  return { state, viewport, scrollTo, field };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

it('puts the page back when it is still slid up after the keyboard has gone', () => {
  const { state, field } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  state.slide = 169;
  field.blur();
  vi.runAllTimers();
  expect(state).toEqual({ slide: 0, scrolled: 0 });
});

it('notices a slide that only shows once the keyboard has finished leaving', () => {
  const { state, field } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  field.blur();
  vi.advanceTimersByTime(400);
  state.slide = 169;
  vi.runAllTimers();
  expect(state.slide).toBe(0);
});

it('leaves the slide alone while a child types, also in the next box', () => {
  const { state, viewport, scrollTo, field } = webKit(VIEW);
  const next = document.createElement('textarea');
  document.body.append(next);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  state.slide = 169;
  viewport.dispatchEvent(new Event('resize'));
  next.focus();
  vi.runAllTimers();
  expect(scrollTo).not.toHaveBeenCalled();
});

it('keeps the place on a long page', () => {
  const { state, field } = webKit(3000, 900);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  state.slide = 100;
  field.blur();
  vi.runAllTimers();
  expect(state).toEqual({ slide: 0, scrolled: 1000 });
});

it('stops when told to', () => {
  const { state, scrollTo, field } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  state.slide = 169;
  field.blur();
  stop();
  vi.runAllTimers();
  expect(scrollTo).not.toHaveBeenCalled();
});
