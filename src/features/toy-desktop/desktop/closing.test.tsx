// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asLookBand, type Band } from '../../../core/bands.ts';
import { buildDesktop, picture } from '../model/build.ts';
import { fakeLessonKit } from '../lessons/harness/fakeLessonKit.ts';
import { LessonDesktop } from '../lessons/harness/LessonDesktop.tsx';
import type { DesktopState } from '../model/state.ts';
import { strings } from './strings.ts';

const notepad = buildDesktop({ windows: [{ app: 'notepad', text: 'I like frogs.' }] });

function show(desktop: DesktopState, band: Band) {
  const fake = fakeLessonKit();
  const view = render(
    <LessonDesktop level={{ desktop }} band={asLookBand(band)} kit={fake.kit} steps={[{ done: () => false }]} />,
  );
  const find = (selector: string) => view.container.querySelector<HTMLElement>(selector);
  const get = (selector: string) => {
    const found = find(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  return { ...fake, find, get };
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('closing a notepad with something new in it', () => {
  it('asks out loud, with Save ready for the keyboard', () => {
    const { get, find, spoken } = show(notepad, 'band-6-8');
    fireEvent.click(get('[data-window-control="close"]'));
    expect(spoken).toContain(strings.saveQuestion.id);
    expect(find('textarea')).not.toBeNull();
    expect(document.activeElement).toBe(get('[data-ask-action="save"]'));
  });

  it.each([
    ['cancel', true],
    ['discard', false],
  ])('answers %s', (answer, stays) => {
    const { get, find } = show(notepad, 'band-9-12');
    fireEvent.click(get('[data-window-control="close"]'));
    fireEvent.click(get(`[data-ask-action="${answer}"]`));
    expect(find('[data-ask-action]')).toBeNull();
    expect(find('textarea') !== null).toBe(stays);
  });

  it('cancels on Escape', () => {
    const { get, find } = show(notepad, 'band-6-8');
    fireEvent.click(get('[data-window-control="close"]'));
    fireEvent.keyDown(get('[data-ask-action="save"]'), { key: 'Escape' });
    expect(find('[data-ask-action]')).toBeNull();
    expect(find('textarea')).not.toBeNull();
  });

  it('keeps the youngest child\u2019s note without a question', () => {
    const { get, find } = show(notepad, 'band-3-5');
    fireEvent.click(get('[data-window-control="close"]'));
    expect(find('[data-ask-action]')).toBeNull();
    expect(find('textarea')).toBeNull();
    fireEvent.click(get('[data-desktop-icon="app:notepad"]'));
    expect(get('textarea')).toHaveProperty('value', 'I like frogs.');
  });
});

describe('closing a music box with a new tune', () => {
  it.each(['band-6-8', 'band-9-12'] as const)('asks about the tune out loud, in %s', (band) => {
    const { get, find, spoken } = show(buildDesktop({ windows: [{ app: 'music-box' }] }), band);
    fireEvent.click(get('.td-music-cell'));
    expect(get('.td-music-cell').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(get('[data-window-control="close"]'));
    expect(spoken).toContain(strings.saveTuneQuestion.id);
    expect(spoken).not.toContain(strings.saveQuestion.id);
    expect(get('[data-file-dialog="save-changes"] h2').textContent).toBe(strings.saveTuneQuestion.text);
    fireEvent.click(get('[data-ask-action="discard"]'));
    expect(find('[data-window]')).toBeNull();
  });
});

describe('clicking away from a rename', () => {
  const files = buildDesktop({ files: { Fox: picture('fox') }, windows: [{ app: 'file-explorer', folder: '' }] });

  function renaming(name: string) {
    const screen = show(files, 'band-9-12');
    fireEvent.click(screen.get('[data-item="Fox"] .td-item-select'));
    fireEvent.click(screen.get('[data-explorer-command="rename"]'));
    const field = screen.get('.td-rename');
    for (const key of name) fireEvent.keyDown(field, { key });
    return { ...screen, field };
  }

  it('keeps the name typed', () => {
    const { field, find } = renaming('Den');
    fireEvent.focusOut(field);
    expect(find('.td-rename')).toBeNull();
    expect(find('[data-item="Den"]')).not.toBeNull();
  });

  it('drops the change on Escape', () => {
    const { field, find } = renaming('Den');
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(find('[data-item="Fox"]')).not.toBeNull();
  });
});
