import { fireEvent } from '@testing-library/react';

/** jsdom lays nothing out, so a test says where a thing is before it is carried there. */
function placeAt(element: Element, left: number, top: number, width = 100, height = 100): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(left, top, width, height),
  });
}

function pressCenter(element: Element): void {
  const rect = element.getBoundingClientRect();
  const at = { button: 0, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, pointerId: 1 };
  fireEvent.pointerDown(element, at);
  fireEvent.pointerUp(window, at);
}

/** Sets every target of `selector` apart in a row, so a drop lands on one of them only. */
export function spreadTargets(container: Element, selector: string): void {
  container.querySelectorAll(selector).forEach((target, index) => placeAt(target, index * 200, 0));
}

/** Picks the item up with one click and puts it on the target with another. */
export function clickCarry(container: Element, item: string, target: string): void {
  const from = container.querySelector(item);
  const to = container.querySelector(target);
  if (from === null || to === null) throw new Error(`Missing ${from === null ? item : target}`);
  placeAt(from, 0, 400);
  pressCenter(from);
  pressCenter(to);
}
