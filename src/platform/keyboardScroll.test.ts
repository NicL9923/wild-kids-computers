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
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => state.scrolled);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(contentHeight);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(VIEW);
  const scrollTo = vi.fn<(x: number, y: number) => void>((_x, y) => {
    state.slide = 0;
    state.scrolled = y;
  });
  vi.stubGlobal('scrollTo', scrollTo);
  const field = document.createElement('input');
  document.body.append(field);
  const keyboard = (height: number) => {
    viewport.height = VIEW - height;
    viewport.dispatchEvent(new Event('resize'));
  };
  const scrollByHand = (y: number) => {
    state.scrolled = y;
    window.dispatchEvent(new Event('scroll'));
  };
  return { state, viewport, scrollTo, field, keyboard, scrollByHand };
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
  const { state, field, keyboard } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  state.slide = 169;
  field.blur();
  keyboard(0);
  vi.runAllTimers();
  expect(state).toEqual({ slide: 0, scrolled: 0 });
});

it('does so also when the box keeps the focus, as with the hide key of an iPad', () => {
  const { state, field, keyboard } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  state.slide = 377;
  keyboard(0);
  vi.runAllTimers();
  expect(state.slide).toBe(0);
});

it('notices a slide that only shows once the keyboard has finished leaving', () => {
  const { state, field, keyboard } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  keyboard(0);
  vi.advanceTimersByTime(400);
  state.slide = 169;
  vi.runAllTimers();
  expect(state.slide).toBe(0);
});

it('notices a slide that shows after the last look, by the scroll event of the view', () => {
  const { state, viewport, field, keyboard } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  field.blur();
  keyboard(0);
  vi.advanceTimersByTime(2400);
  state.slide = 309;
  viewport.dispatchEvent(new Event('scroll'));
  vi.runAllTimers();
  expect(state.slide).toBe(0);
});

it('leaves the slide alone while a child types, also in the next box', () => {
  const { state, scrollTo, field, keyboard } = webKit(VIEW);
  const next = document.createElement('textarea');
  document.body.append(next);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  state.slide = 169;
  keyboard(402);
  next.focus();
  vi.runAllTimers();
  expect(scrollTo).not.toHaveBeenCalled();
});

it('returns a long page to its place when the keyboard moved its scroll', () => {
  const { state, field, keyboard } = webKit(3000, 328);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  state.scrolled = 611;
  keyboard(0);
  vi.runAllTimers();
  expect(state).toEqual({ slide: 0, scrolled: 328 });
});

it('remembers the place again at a tap on a box that kept the focus', () => {
  const { state, field, keyboard } = webKit(3000, 328);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  keyboard(0);
  vi.runAllTimers();
  state.scrolled = 900;
  field.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  keyboard(402);
  state.scrolled = 1183;
  keyboard(0);
  vi.runAllTimers();
  expect(state.scrolled).toBe(900);
});

it('leaves a scroll made by hand after the page is back', () => {
  const { state, field, keyboard } = webKit(3000, 328);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  state.scrolled = 611;
  keyboard(0);
  vi.advanceTimersByTime(0);
  state.scrolled = 1200;
  vi.runAllTimers();
  expect(state.scrolled).toBe(1200);
});

it('keeps a scroll made by hand when the keyboard had moved nothing', () => {
  const { state, field, keyboard } = webKit(3000, 328);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  keyboard(0);
  vi.advanceTimersByTime(0);
  state.scrolled = 900;
  vi.runAllTimers();
  expect(state.scrolled).toBe(900);
});

it('keeps the scroll after a box that opened no keyboard', () => {
  const { state, field, keyboard } = webKit(3000);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  state.scrolled = 328;
  field.blur();
  keyboard(0);
  vi.runAllTimers();
  expect(state.scrolled).toBe(328);
});

it('returns to where the reader has scrolled since when a slide shows late', () => {
  const { state, viewport, field, keyboard, scrollByHand } = webKit(3000, 328);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  field.blur();
  keyboard(0);
  vi.runAllTimers();
  scrollByHand(1200);
  state.slide = 169;
  viewport.dispatchEvent(new Event('scroll'));
  vi.runAllTimers();
  expect(state).toEqual({ slide: 0, scrolled: 1200 });
});

it('holds a long page where it is when a slide shows with no box touched before', () => {
  const { state, viewport } = webKit(3000, 500);
  stop = keepPageInPlaceAfterTyping(window);
  state.slide = 169;
  viewport.dispatchEvent(new Event('scroll'));
  vi.runAllTimers();
  expect(state).toEqual({ slide: 0, scrolled: 500 });
});

it('remembers the place again when the label brings the keyboard back', () => {
  const { state, field, keyboard, scrollByHand } = webKit(3000, 328);
  field.id = 'name';
  const label = document.createElement('label');
  label.htmlFor = 'name';
  document.body.append(label);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  keyboard(402);
  keyboard(0);
  vi.runAllTimers();
  scrollByHand(900);
  label.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  // WebKit slides the page before the view says that a keyboard is there.
  scrollByHand(1183);
  keyboard(402);
  keyboard(0);
  vi.runAllTimers();
  expect(state.scrolled).toBe(900);
});

it('lets the page slide for a keyboard that is on its way', () => {
  const { state, viewport, scrollTo, field, keyboard } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  state.slide = 169;
  viewport.dispatchEvent(new Event('scroll'));
  vi.advanceTimersByTime(1000);
  keyboard(402);
  vi.runAllTimers();
  expect(scrollTo).not.toHaveBeenCalled();
});

it('follows the reader and still puts the page back when a box brings no keyboard', () => {
  const { state, viewport, field, scrollByHand } = webKit(3000, 328);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  scrollByHand(700);
  vi.advanceTimersByTime(1500);
  scrollByHand(1200);
  state.slide = 169;
  viewport.dispatchEvent(new Event('scroll'));
  vi.runAllTimers();
  expect(state).toEqual({ slide: 0, scrolled: 1200 });
});

it('forgets the place on a long page when a short screen comes while the keyboard is up', () => {
  const page = webKit(3000, 1200);
  stop = keepPageInPlaceAfterTyping(window);
  page.field.focus();
  page.keyboard(402);
  const height = vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(VIEW);
  page.scrollByHand(0);
  page.keyboard(0);
  vi.runAllTimers();
  height.mockReturnValue(3000);
  page.state.slide = 169;
  page.viewport.dispatchEvent(new Event('scroll'));
  vi.runAllTimers();
  expect(page.state).toEqual({ slide: 0, scrolled: 0 });
});

it('keeps the first place when the box is tapped again while the keyboard is on its way', () => {
  const { state, field, keyboard, scrollByHand } = webKit(3000, 900);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  scrollByHand(1183);
  field.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  keyboard(402);
  keyboard(0);
  vi.runAllTimers();
  expect(state.scrolled).toBe(900);
});

it('stops when told to', () => {
  const { state, scrollTo, field, keyboard } = webKit(VIEW);
  stop = keepPageInPlaceAfterTyping(window);
  field.focus();
  state.slide = 169;
  stop();
  field.blur();
  keyboard(0);
  vi.runAllTimers();
  expect(scrollTo).not.toHaveBeenCalled();
});
