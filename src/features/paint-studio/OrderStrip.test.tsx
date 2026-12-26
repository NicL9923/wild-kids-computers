// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRandom } from '../../core/activityKit/random.ts';
import { createManualScheduler } from '../../core/activityKit/scheduler.ts';
import { createScope } from '../../core/activityKit/scope.ts';
import { OrderMoveButton, OrderStrip, useOrderStrip } from './OrderStrip.tsx';

const CARD = 100;

beforeEach(() => {
  // jsdom lays nothing out, so each card gets a box by its place in the strip.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function box(this: HTMLElement) {
    const index = this.dataset.pageIndex;
    return index === undefined ? new DOMRect(0, 0, 0, 0) : new DOMRect(Number(index) * CARD, 0, CARD - 10, CARD);
  });
  HTMLElement.prototype.scrollIntoView = () => undefined;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function moved(ids: readonly string[], source: string, target: string): string[] {
  const rest = ids.filter((id) => id !== source);
  const to = ids.indexOf(target);
  return [...rest.slice(0, to), source, ...rest.slice(to)];
}

const kit = {
  scope: createScope(createManualScheduler({ wall: 0 })),
  play: () => undefined,
  holdCheckpoint: () => () => undefined,
};
const quiet = () => undefined;

/** The strip with the Move and Take away buttons of an editor. */
function Editor({ ids }: { ids: readonly string[] }) {
  const [state, setState] = useState({ ids, selected: ids[0] ?? '' });
  const controller = useOrderStrip({
    kit,
    say: quiet,
    onSelect: (selected) => setState((now) => ({ ...now, selected })),
    onReorder: (source, target) => setState((now) => ({ ids: moved(now.ids, source, target), selected: source })),
  });
  const remove = () =>
    setState((now) => {
      const left = now.ids.filter((id) => id !== now.selected);
      return { ids: left, selected: left[Math.min(now.ids.indexOf(now.selected), left.length - 1)] ?? '' };
    });
  return (
    <>
      <OrderStrip
        className=''
        cardClassName='card'
        cardDataAttr='data-page-index'
        ariaLabel='cards'
        controller={controller}
        items={state.ids.map((id) => ({ id, label: id, selected: id === state.selected, content: id }))}
      />
      <OrderMoveButton activeId={state.selected} disabled={false} controller={controller} />
      <input data-words aria-label='words' />
      <button type='button' data-remove disabled={state.ids.length <= 1} onClick={remove}>
        remove
      </button>
    </>
  );
}

const cards = () => [...document.querySelectorAll<HTMLElement>('.card')];
const card = (id: string) => screen.getByRole('button', { name: id });
const button = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (found === null) throw new Error(`No ${selector}`);
  return found;
};
const carried = () => document.querySelector<HTMLElement>('.card[data-carried="true"]');
const shown = () => ({
  ids: cards().map((element) => element.textContent),
  selected: cards().find((element) => element.dataset.selected === 'true')?.textContent,
});

const at = (id: string) => ({
  clientX: cards().indexOf(card(id)) * CARD + 40,
  clientY: 40,
  pointerId: 1,
  button: 0,
  buttons: 1,
});

/** What a finger or a mouse sends: a press, a release, and a click. */
function tap(element: HTMLElement, point: object = { clientX: -50, clientY: -50, pointerId: 1, button: 0 }): void {
  fireEvent.pointerDown(element, point);
  fireEvent.pointerUp(element, point);
  fireEvent.click(element, { detail: 1 });
}

/** What Enter sends: a key, and a click when nothing took the key. */
function press(element: HTMLElement): void {
  // The browser sends the focus change before the key, as an event of its own.
  act(() => element.focus());
  if (fireEvent.keyDown(element, { key: 'Enter' })) fireEvent.click(element, { detail: 0 });
}

function drag(source: string, target: string, { click }: { click: boolean }): void {
  const to = at(target);
  fireEvent.pointerDown(card(source), at(source));
  fireEvent.pointerMove(window, to);
  fireEvent.pointerUp(window, to);
  // A browser may send the click of a drag to whatever lies there now.
  if (click) fireEvent.click(cards()[Math.floor(to.clientX / CARD)] ?? card(target), { detail: 1 });
}

describe('OrderStrip', () => {
  it('selects with a tap, and places a card picked up with Move', () => {
    render(<Editor ids={['a', 'b', 'c', 'd']} />);
    tap(card('b'), at('b'));
    expect(shown()).toEqual({ ids: ['a', 'b', 'c', 'd'], selected: 'b' });
    tap(button('[data-paint-move]'));
    tap(card('d'), at('d'));
    expect(shown()).toEqual({ ids: ['a', 'c', 'd', 'b'], selected: 'b' });
    expect(carried()).toBeNull();
  });

  it('moves with a drag, and the click after it selects nothing', () => {
    render(<Editor ids={['a', 'b', 'c', 'd']} />);
    drag('a', 'c', { click: true });
    expect(shown()).toEqual({ ids: ['b', 'c', 'a', 'd'], selected: 'a' });
    tap(card('d'), at('d'));
    expect(shown().selected).toBe('d');
  });

  it('takes the next key press after a drag that sent no click', () => {
    render(<Editor ids={['a', 'b', 'c', 'd']} />);
    drag('a', 'c', { click: false });
    press(card('b'));
    expect(shown().selected).toBe('b');
  });

  it('leaves a dragged card to the finger that holds it when another finger taps a card', () => {
    render(<Editor ids={['a', 'b', 'c', 'd']} />);
    const second = { ...at('c'), pointerId: 2 };
    fireEvent.pointerDown(card('a'), at('a'));
    fireEvent.pointerMove(window, at('b'));
    tap(card('c'), second);
    expect(shown()).toEqual({ ids: ['a', 'b', 'c', 'd'], selected: 'a' });
    fireEvent.pointerUp(window, at('b'));
    expect(shown()).toEqual({ ids: ['b', 'a', 'c', 'd'], selected: 'a' });
    tap(card('d'), { ...at('d'), pointerId: 2 });
    expect(shown()).toEqual({ ids: ['b', 'a', 'c', 'd'], selected: 'd' });
  });

  it('keeps a card picked up while the focus passes other controls, until one is used', () => {
    render(<Editor ids={['a', 'b', 'c', 'd']} />);
    press(button('[data-paint-move]'));
    act(() => button('[data-remove]').focus());
    act(() => card('c').focus());
    expect(carried()).toBe(card('a'));
    press(card('c'));
    expect(shown()).toEqual({ ids: ['b', 'c', 'a', 'd'], selected: 'a' });

    // Writing outside the strip is a use too, so a later Enter on a card only selects it.
    press(button('[data-paint-move]'));
    act(() => button('[data-words]').focus());
    fireEvent.keyDown(button('[data-words]'), { key: 'f' });
    expect(carried()).toBeNull();
    press(button('[data-paint-move]'));
    fireEvent.input(button('[data-words]'), { target: { value: 'fox' } });
    expect(carried()).toBeNull();
    press(card('c'));
    expect(shown()).toEqual({ ids: ['b', 'c', 'a', 'd'], selected: 'c' });
    press(card('a'));

    press(button('[data-paint-move]'));
    press(button('[data-remove]'));
    expect(carried()).toBeNull();
    expect(shown().ids).toEqual(['b', 'c', 'd']);
  });

  it('does one thing for each action, in any order of actions', () => {
    const random = createRandom(20_261_226);
    for (let round = 0; round < 60; round += 1) {
      const start = Array.from({ length: random.int(2, 8) }, (_, index) => `card ${String(index)}`);
      const view = render(<Editor ids={start} />);
      let expected: { ids: string[]; selected: string | undefined } = { ids: start, selected: start[0] };
      const trail: string[] = [];
      /** Whether the keyboard picked up the card that is carried. */
      let byKey = false;
      for (let step = 0; step < 25; step += 1) {
        const id = random.pick(expected.ids);
        const other = random.pick(expected.ids);
        const held = carried();
        const heldId = held?.textContent ?? null;
        const place = (target: string) => {
          if (heldId !== null && target !== heldId)
            expected = { ids: moved(expected.ids, heldId, target), selected: heldId };
        };
        const action = random.pick(['tap', 'press', 'move', 'moveKey', 'arrow', 'escape', 'drag', 'remove'] as const);
        trail.push(`${action} ${id} ${other}`);
        /** What the strip announced, next to the card it highlights. */
        const said: [string | undefined, string][] = [];
        /** What is still carried after an action that puts everything back. */
        const leftOver: (Element | null)[] = [];
        switch (action) {
          case 'tap':
            if (heldId === null) expected = { ...expected, selected: id };
            else place(id);
            tap(card(id), at(id));
            break;
          case 'press': {
            const over = document.querySelector('.card[data-carry-over="true"]')?.textContent;
            if (heldId === null) expected = { ...expected, selected: id };
            else if (byKey && id === heldId && over !== undefined && over !== null) place(over);
            else place(id);
            press(card(id));
            break;
          }
          case 'move':
            byKey = false;
            tap(button('[data-paint-move]'));
            leftOver.push(heldId === null ? null : carried());
            break;
          case 'moveKey':
            byKey = true;
            press(button('[data-paint-move]'));
            leftOver.push(heldId === null ? null : carried());
            break;
          case 'arrow': {
            // The arrow keys go to the carried card, so the focus has to be there.
            if (held === null || !byKey) break;
            fireEvent.keyDown(held, { key: random.pick(['ArrowLeft', 'ArrowRight']) });
            const over = document.querySelector('.card[data-carry-over="true"]')?.textContent ?? '';
            said.push([document.querySelector('output')?.textContent, over]);
            break;
          }
          case 'escape':
            fireEvent.keyDown(window, { key: 'Escape' });
            leftOver.push(carried());
            break;
          case 'drag':
            if (held !== null || id === other) break;
            expected = { ids: moved(expected.ids, id, other), selected: id };
            drag(id, other, { click: random.int(0, 1) === 1 });
            break;
          case 'remove': {
            if (expected.ids.length <= 1) break;
            const index = expected.ids.indexOf(expected.selected ?? '');
            const ids = expected.ids.filter((_, position) => position !== index);
            expected = { ids, selected: ids[Math.min(index, ids.length - 1)] };
            tap(button('[data-remove]'));
            leftOver.push(carried());
            break;
          }
        }
        const story = `round ${String(round)}\n${trail.join('\n')}`;
        expect(shown(), story).toEqual(expected);
        expect(
          said.map(([line]) => line),
          story,
        ).toEqual(said.map(([, over]) => over));
        expect(
          leftOver.filter((element) => element !== null),
          story,
        ).toEqual([]);
      }
      view.unmount();
    }
  });
});
