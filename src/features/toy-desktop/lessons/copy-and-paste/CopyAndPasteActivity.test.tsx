// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { installInputGuards, toyClipboard } from '../../../../app/inputGuards.ts';
import { buildDesktop } from '../../model/build.ts';
import { hasEvent } from '../../model/goals.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import CopyAndPasteActivity from './CopyAndPasteActivity.tsx';
import { ANSWER_LEAD, generateLevel } from './level.ts';

describe('CopyAndPasteActivity clipboard and menu bar integration', () => {
  let uninstallGuards: () => void;

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
    uninstallGuards = installInputGuards(document);
    toyClipboard.clear();
  });

  afterEach(() => {
    uninstallGuards();
    cleanup();
    toyClipboard.clear();
    vi.unstubAllGlobals();
  });

  it('clears stale toyClipboard on mount and on round change', () => {
    toyClipboard.write({ kind: 'text', text: 'stale-secret' });
    const fake = createFakeKit();
    const first = generateLevel(10, 1, 'band-6-8');
    const view = render(<CopyAndPasteActivity level={first} band={asLookBand('band-6-8')} kit={fake.kit} />);
    expect(toyClipboard.read()).toBeNull();

    // Open Edit menu and confirm Paste starts disabled.
    const editButton = view.container.querySelector<HTMLElement>('[data-menu="edit"]');
    if (editButton === null) throw new Error('missing Edit menu');
    fireEvent.click(editButton);
    const pasteItem = view.container.querySelector<HTMLElement>('[data-command="paste"]');
    if (pasteItem === null) throw new Error('missing Paste menu item');
    expect(pasteItem.getAttribute('aria-disabled')).toBe('true');

    // A new round clears text left on the clipboard from the previous round.
    toyClipboard.write({ kind: 'text', text: 'leftover' });
    const second = generateLevel(11, 2, 'band-6-8');
    view.rerender(<CopyAndPasteActivity level={second} band={asLookBand('band-6-8')} kit={fake.kit} />);
    expect(toyClipboard.read()).toBeNull();
  });

  it('reactively enables MenuBar Paste and completes copied step on DOM copy via inputGuards', () => {
    const level = generateLevel(20, 2, 'band-6-8');
    expect(level.direction).toBe('note-to-calculator');
    expect(level.route).toBe('menu');
    const fake = createFakeKit();
    const { container } = render(<CopyAndPasteActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const get = (selector: string) => {
      const found = container.querySelector<HTMLElement>(selector);
      if (found === null) throw new Error(`nothing matches ${selector}`);
      return found;
    };

    // Open Edit menu and check Paste starts disabled.
    fireEvent.click(get('[data-menu="edit"]'));
    expect(get('[data-command="paste"]').getAttribute('aria-disabled')).toBe('true');

    // Select the number in Notepad (completes step 0: noteSelect).
    const textarea = container.querySelector<HTMLTextAreaElement>('textarea[data-text-field="document"]');
    if (textarea === null) throw new Error('missing notepad textarea');
    textarea.focus();
    textarea.setSelectionRange(0, level.number.length);
    fireEvent.select(textarea);
    expect(get('.td-lesson').dataset.lessonStep).toBe('1');

    // macOS Edit > Copy fires a DOM copy event handled by inputGuards + ToyTextField.
    fireEvent.copy(textarea);
    expect(toyClipboard.read()).toEqual({ kind: 'text', text: level.number });
    expect(get('[data-command="paste"]').getAttribute('aria-disabled')).toBe('false');
    expect(get('.td-lesson').dataset.lessonStep).toBe('2');
  });

  it('routes DOM paste via inputGuards through the paste command once without double-inserting', () => {
    const level = generateLevel(30, 1, 'band-6-8');
    expect(level.direction).toBe('calculator-to-note');
    expect(level.route).toBe('menu');
    const fake = createFakeKit();
    const { container } = render(<CopyAndPasteActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const get = (selector: string) => {
      const found = container.querySelector<HTMLElement>(selector);
      if (found === null) throw new Error(`nothing matches ${selector}`);
      return found;
    };

    // Copy the number from Calculator via Edit > Copy.
    fireEvent.click(get('[data-menu="edit"]'));
    fireEvent.click(get('[data-command="copy"]'));
    expect(toyClipboard.read()).toEqual({ kind: 'text', text: level.number });
    expect(get('.td-lesson').dataset.lessonStep).toBe('1');

    // Focus Notepad and fire DOM paste event (macOS Edit > Paste).
    const textarea = container.querySelector<HTMLTextAreaElement>('textarea[data-text-field="document"]');
    if (textarea === null) throw new Error('missing notepad textarea');
    fireEvent.pointerDown(textarea);
    textarea.focus();
    textarea.setSelectionRange(ANSWER_LEAD.length, ANSWER_LEAD.length);
    fireEvent.select(textarea);
    fireEvent.paste(textarea);

    expect(textarea.value).toBe(`${ANSWER_LEAD}${level.number}`);
    expect(get('.td-lesson').dataset.lessonStep).toBe('2');
  });

  it('routes DOM cut via inputGuards through the cut command without double-deleting', () => {
    const desktop = buildDesktop({ windows: [{ app: 'notepad', text: 'hello world' }] });
    const fake = createFakeKit();
    const { container } = render(
      <LessonDesktop
        level={{ desktop }}
        band={asLookBand('band-6-8')}
        kit={fake.kit}
        steps={[
          {
            done: (_state, events) =>
              hasEvent(events, 'cut', (event) => event.windowId === 'w1' && event.text === 'hello'),
          },
        ]}
      />,
    );
    const textarea = container.querySelector<HTMLTextAreaElement>('textarea[data-text-field="document"]');
    if (textarea === null) throw new Error('missing notepad textarea');

    textarea.focus();
    textarea.setSelectionRange(0, 5);
    fireEvent.select(textarea);
    fireEvent.cut(textarea);

    expect(toyClipboard.read()).toEqual({ kind: 'text', text: 'hello' });
    expect(textarea.value).toBe(' world');
    expect(container.querySelector<HTMLElement>('.td-lesson')?.dataset.lessonStep).toBe('1');
  });
});
