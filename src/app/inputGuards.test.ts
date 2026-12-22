// @vitest-environment jsdom
import { fireEvent } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createToyClipboard, installInputGuards, type ToyClipboard } from './inputGuards.ts';

let clipboard: ToyClipboard;
let uninstall: () => void;
let inputEvents: Array<{ inputType: string; data: string | null }> = [];

function recordInput(event: Event): void {
  if (event instanceof InputEvent) inputEvents.push({ inputType: event.inputType, data: event.data });
}

beforeEach(() => {
  clipboard = createToyClipboard();
  uninstall = installInputGuards(document, clipboard);
  inputEvents = [];
  document.addEventListener('input', recordInput);
});

afterEach(() => {
  document.removeEventListener('input', recordInput);
  uninstall();
  document.body.replaceChildren();
});

/** Fires a cancelable clipboard or drag event and reports whether the guard cancelled it. */
function fire(target: EventTarget, type: string): boolean {
  const event = new Event(type, { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

function textField(value: string, start: number, end: number, type = 'text'): HTMLInputElement {
  const input = document.createElement('input');
  input.type = type;
  input.value = value;
  document.body.append(input);
  input.setSelectionRange(start, end);
  return input;
}

describe('copy', () => {
  it('puts the selected text on the toy clipboard and keeps it off the system clipboard', () => {
    const input = textField('red fox', 4, 7);
    expect(fire(input, 'copy')).toBe(true);
    expect(clipboard.read()).toEqual({ kind: 'text', text: 'fox' });
    expect(input.value).toBe('red fox');
  });

  it('copies a selection of page text', () => {
    const paragraph = document.createElement('p');
    paragraph.textContent = 'blue jay';
    document.body.append(paragraph);
    const text = paragraph.firstChild;
    if (text === null) throw new Error('The paragraph has no text node.');
    document.getSelection()?.setBaseAndExtent(text, 0, text, 4);
    expect(fire(paragraph, 'copy')).toBe(true);
    expect(clipboard.read()).toEqual({ kind: 'text', text: 'blue' });
  });

  it('copies nothing from a password field', () => {
    const input = textField('secret', 0, 6, 'password');
    expect(fire(input, 'copy')).toBe(true);
    expect(clipboard.read()).toBeNull();
  });

  it('leaves the toy clipboard alone when nothing is selected', () => {
    clipboard.write({ kind: 'text', text: 'kept' });
    const input = textField('owl', 1, 1);
    fire(input, 'copy');
    expect(clipboard.read()).toEqual({ kind: 'text', text: 'kept' });
  });
});

/** Page text marked as never to be copied, after some ordinary text. */
function secret(): HTMLElement {
  const box = document.createElement('div');
  box.dataset.noCopy = '';
  box.textContent = 'Fox*42';
  const before = document.createElement('p');
  before.textContent = 'page text';
  document.body.append(before, box);
  return box;
}

describe('text marked data-no-copy', () => {
  it.each([
    ['the marked text', (box: HTMLElement) => box],
    ['the whole page, as Select all does', () => document.body],
  ])('copies nothing when the selection reaches %s', (_label, around) => {
    const box = secret();
    document.getSelection()?.selectAllChildren(around(box));
    expect(fire(box, 'copy')).toBe(true);
    expect(clipboard.read()).toBeNull();
  });

  it('cuts nothing from a text field inside marked text, and leaves the field as it was', () => {
    const box = secret();
    const input = textField('Fox*42', 0, 6);
    box.append(input);
    input.setSelectionRange(0, 6);
    expect(fire(input, 'cut')).toBe(true);
    expect(clipboard.read()).toBeNull();
    expect(input.value).toBe('Fox*42');
  });

  it('still copies from a text field elsewhere while the page selection covers marked text', () => {
    const box = secret();
    document.getSelection()?.selectAllChildren(box);
    const input = textField('red fox', 4, 7);
    expect(fire(input, 'copy')).toBe(true);
    expect(clipboard.read()).toEqual({ kind: 'text', text: 'fox' });
  });
});

describe('cut', () => {
  it('moves the selected text to the toy clipboard and reports an input', () => {
    const input = textField('red fox', 3, 7);
    expect(fire(input, 'cut')).toBe(true);
    expect(clipboard.read()).toEqual({ kind: 'text', text: ' fox' });
    expect(input.value).toBe('red');
    expect(inputEvents).toEqual([{ inputType: 'deleteByCut', data: null }]);
  });

  it('copies but does not delete from a read-only field', () => {
    const input = textField('moss', 0, 4);
    input.readOnly = true;
    fire(input, 'cut');
    expect(clipboard.read()).toEqual({ kind: 'text', text: 'moss' });
    expect(input.value).toBe('moss');
    expect(inputEvents).toEqual([]);
  });
});

describe('paste', () => {
  it('replaces the selection with the toy clipboard text and puts the cursor after it', () => {
    clipboard.write({ kind: 'text', text: 'big' });
    const textarea = document.createElement('textarea');
    textarea.value = 'a small bear';
    document.body.append(textarea);
    textarea.setSelectionRange(2, 7);
    expect(fire(textarea, 'paste')).toBe(true);
    expect(textarea.value).toBe('a big bear');
    expect(textarea.selectionStart).toBe(5);
    expect(inputEvents).toEqual([{ inputType: 'insertFromPaste', data: 'big' }]);
  });

  it('cancels a paste and inserts nothing when the toy clipboard is empty', () => {
    const input = textField('pond', 4, 4);
    expect(fire(input, 'paste')).toBe(true);
    expect(input.value).toBe('pond');
    expect(inputEvents).toEqual([]);
  });

  it('cancels a paste outside any text field', () => {
    clipboard.write({ kind: 'text', text: 'x' });
    expect(fire(document.body, 'paste')).toBe(true);
  });

  it('does not paste into a number field, which has no text selection', () => {
    clipboard.write({ kind: 'text', text: '5' });
    const input = textField('', 0, 0, 'text');
    input.type = 'number';
    expect(fire(input, 'paste')).toBe(true);
    expect(input.value).toBe('');
  });

  it.each([
    {
      label: 'truncates an append into an input at maxLength',
      tag: 'input' as const,
      maxLength: 10,
      value: 'abcdef',
      start: 6,
      end: 6,
      clip: '12345678',
      expected: 'abcdef1234',
      caret: 10,
      events: [{ inputType: 'insertFromPaste', data: '1234' }],
    },
    {
      label: 'truncates a middle replacement into an input at maxLength',
      tag: 'input' as const,
      maxLength: 10,
      value: 'abcdefghij',
      start: 2,
      end: 6,
      clip: '123456',
      expected: 'ab1234ghij',
      caret: 6,
      events: [{ inputType: 'insertFromPaste', data: '1234' }],
    },
    {
      label: 'truncates an append into a textarea at maxLength',
      tag: 'textarea' as const,
      maxLength: 10,
      value: 'abcdef',
      start: 6,
      end: 6,
      clip: '12345678',
      expected: 'abcdef1234',
      caret: 10,
      events: [{ inputType: 'insertFromPaste', data: '1234' }],
    },
    {
      label: 'truncates a middle replacement into a textarea at maxLength',
      tag: 'textarea' as const,
      maxLength: 10,
      value: 'abcdefghij',
      start: 2,
      end: 6,
      clip: '123456',
      expected: 'ab1234ghij',
      caret: 6,
      events: [{ inputType: 'insertFromPaste', data: '1234' }],
    },
    {
      label: 'ignores a paste with no room left at maxLength',
      tag: 'input' as const,
      maxLength: 5,
      value: 'abcde',
      start: 5,
      end: 5,
      clip: 'xyz',
      expected: 'abcde',
      caret: 5,
      events: [],
    },
    {
      label: 'strips line breaks from an input before clamping to maxLength',
      tag: 'input' as const,
      maxLength: 5,
      value: 'a',
      start: 1,
      end: 1,
      clip: 'b\r\nc\rd\nef',
      expected: 'abcde',
      caret: 5,
      events: [{ inputType: 'insertFromPaste', data: 'bcde' }],
    },
    {
      label: 'ignores pasting only line breaks into an input with no selection',
      tag: 'input' as const,
      maxLength: -1,
      value: 'abc',
      start: 1,
      end: 1,
      clip: '\r\n',
      expected: 'abc',
      caret: 1,
      events: [],
    },
    {
      label: 'preserves newlines in a textarea while clamping to maxLength',
      tag: 'textarea' as const,
      maxLength: 8,
      value: '',
      start: 0,
      end: 0,
      clip: 'hi\nthere!',
      expected: 'hi\nthere',
      caret: 8,
      events: [{ inputType: 'insertFromPaste', data: 'hi\nthere' }],
    },
  ])('$label', ({ tag, maxLength, value, start, end, clip, expected, caret, events }) => {
    clipboard.write({ kind: 'text', text: clip });
    const control = document.createElement(tag);
    if (maxLength >= 0) control.maxLength = maxLength;
    control.value = value;
    document.body.append(control);
    control.setSelectionRange(start, end);
    expect(fire(control, 'paste')).toBe(true);
    expect(control.value).toBe(expected);
    expect(control.selectionStart).toBe(caret);
    expect(inputEvents).toEqual(events);
  });
});

describe('drag and drop', () => {
  it.each(['dragstart', 'dragover', 'drop'])('cancels every %s', (type) => {
    const image = document.createElement('img');
    document.body.append(image);
    expect(fire(image, type)).toBe(true);
  });
});

describe('file choosers', () => {
  it.each([
    ['a file input', 'file', true],
    ['a text field', 'text', false],
    ['a checkbox', 'checkbox', false],
  ])('cancels a click on %s only when it would open a file chooser', (_label, type, cancelled) => {
    const input = document.createElement('input');
    input.type = type;
    document.body.append(input);
    expect(fire(input, 'click')).toBe(cancelled);
  });

  it('cancels a click on a file input inside an open shadow root', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const input = document.createElement('input');
    input.type = 'file';
    host.attachShadow({ mode: 'open' }).append(input);
    const click = new Event('click', { bubbles: true, cancelable: true, composed: true });
    input.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });
});

describe('uninstall', () => {
  it('removes every handler', () => {
    uninstall();
    const input = textField('fern', 0, 4);
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    document.body.append(fileInput);
    expect(['copy', 'cut', 'paste', 'dragstart'].map((type) => fire(input, type))).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(fire(fileInput, 'click')).toBe(false);
    expect(clipboard.read()).toBeNull();
  });
});

describe('toy clipboard', () => {
  it('tells subscribers about writes and clears until they unsubscribe', () => {
    const toy = createToyClipboard();
    const seen: Array<string | null> = [];
    const unsubscribe = toy.subscribe((content) => seen.push(content?.text ?? null));
    toy.write({ kind: 'text', text: 'one' });
    toy.clear();
    unsubscribe();
    toy.write({ kind: 'text', text: 'two' });
    expect(seen).toEqual(['one', null]);
    expect(toy.read()).toEqual({ kind: 'text', text: 'two' });
  });

  it('keeps its own copy of what was written', () => {
    const toy = createToyClipboard();
    const content = { kind: 'text' as const, text: 'one' };
    toy.write(content);
    content.text = 'changed';
    expect(toy.read()?.text).toBe('one');
  });
});

function press(target: Element, key: string, repeat: boolean): boolean {
  const event = new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

function added(tag: 'button' | 'textarea'): HTMLElement {
  const element = document.createElement(tag);
  document.body.append(element);
  return element;
}

describe('a held key', () => {
  it('does not press a button again and again', () => {
    const button = added('button');
    expect(press(button, 'Enter', false)).toBe(false);
    expect(press(button, 'Enter', true)).toBe(true);
    expect(press(button, ' ', true)).toBe(true);
    expect(press(button, 'ArrowDown', true)).toBe(false);
  });

  it('still types into a text field', () => {
    const field = added('textarea');
    expect(press(field, 'Enter', true)).toBe(false);
    expect(press(field, ' ', true)).toBe(false);
  });
});

function tappable(attributes: Record<string, string> = {}) {
  const element = document.createElement('button');
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  element.append(document.createElement('span'));
  document.body.append(element);
  const clicks = vi.fn<() => void>();
  element.addEventListener('click', clicks);
  return { element, clicks };
}

/** A touch from one point to another. Returns whether the guard cancelled the end. */
function touch(target: Element, from: [number, number], to: [number, number], between?: () => void): boolean {
  const point = ([clientX, clientY]: [number, number]) => ({ identifier: 1, clientX, clientY, target });
  fireEvent.touchStart(target, { changedTouches: [point(from)] });
  between?.();
  return !fireEvent.touchEnd(target, { changedTouches: [point(to)] });
}

describe('a finger tap that drifts', () => {
  it('is left alone when what is under it used the slide, such as to turn a page', () => {
    const { element, clicks } = tappable();
    element.addEventListener('touchend', (event) => event.preventDefault());
    touch(element, [10, 10], [90, 10]);
    expect(clicks).not.toHaveBeenCalled();
  });

  it('still counts when it ends on the button it started on', () => {
    const { element, clicks } = tappable();
    const picture = element.firstElementChild ?? element;
    // Cancelling the end stops the browser from clicking a second time.
    expect(touch(picture, [10, 10], [40, 30])).toBe(true);
    expect(clicks).toHaveBeenCalledOnce();
  });

  it('is left to the browser when the finger barely moved', () => {
    const { element, clicks } = tappable();
    expect(touch(element, [10, 10], [14, 12])).toBe(false);
    expect(clicks).not.toHaveBeenCalled();
  });

  it.each([
    ['ends off the button', {}, [160, 20], undefined],
    ['scrolled the page', {}, [40, 40], () => document.dispatchEvent(new Event('scroll'))],
    ['is on an item the activity kit carries', { 'data-carry-item': 'a' }, [40, 40], undefined],
    ['is on a disabled button', { disabled: '' }, [40, 40], undefined],
  ] as const)('does nothing when it %s', (_case, attributes, to, between) => {
    const { element, clicks } = tappable(attributes);
    expect(touch(element, [10, 10], [to[0], to[1]], between)).toBe(false);
    expect(clicks).not.toHaveBeenCalled();
  });
});
