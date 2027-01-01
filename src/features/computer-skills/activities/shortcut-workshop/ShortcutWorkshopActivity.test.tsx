// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import { tapKey } from '../../shared/testing/screenKeys.ts';
import ShortcutWorkshopActivity from './ShortcutWorkshopActivity.tsx';
import { STEP_DONE_PAUSE_MS, STEPS } from './steps.ts';
import { strings } from './strings.ts';

beforeEach(resetInputKind);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Select all, which finishes the first step in one key press. */
const finishStep = () => fireEvent.keyDown(screen.getByRole('textbox'), { key: 'a', ctrlKey: true });
const startAgain = () => fireEvent.click(screen.getByRole('button', { name: t(strings.startOver) }));

/** The first step asks for select all. */
function setup() {
  const fake = createFakeKit();
  const [step] = STEPS;
  if (step === undefined) throw new Error('The workshop has steps');
  render(<ShortcutWorkshopActivity level={step} band={asLookBand('band-9-12')} kit={fake.kit} />);
  const completions = () => fake.calls.filter((call) => call.call === 'round-complete').length;
  return { fake, completions };
}

describe('ShortcutWorkshopActivity', () => {
  it('finishes the step a short pause after the shortcut works', () => {
    const { fake, completions } = setup();
    finishStep();
    act(() => fake.scheduler.advance(STEP_DONE_PAUSE_MS));
    expect(completions()).toBe(1);
  });

  it('lets a step started again finish only by its own shortcut, not the last attempt pause', () => {
    const { fake, completions } = setup();
    finishStep();
    startAgain();
    act(() => fake.scheduler.advance(STEP_DONE_PAUSE_MS * 2));
    expect(completions()).toBe(0);
    expect(document.querySelector('.sw-stage')?.getAttribute('data-done')).toBe('false');
    finishStep();
    act(() => fake.scheduler.advance(STEP_DONE_PAUSE_MS));
    expect(completions()).toBe(1);
  });

  it('does not finish the select-all step when the child deletes all text', () => {
    const { fake, completions } = setup();
    const textbox = screen.getByRole('textbox');
    const [step] = STEPS;
    if (step === undefined) throw new Error('The workshop has steps');
    for (let index = 0; index < step.text.length; index += 1) {
      fireEvent.keyDown(textbox, { key: 'Backspace' });
    }
    expect(textbox.textContent).toBe('');
    expect(document.querySelector('.sw-stage')?.getAttribute('data-done')).toBe('false');
    act(() => fake.scheduler.advance(STEP_DONE_PAUSE_MS * 2));
    expect(completions()).toBe(0);
  });
});

const mod = (letter: string) => () => {
  tapKey('ControlLeft');
  tapKey(letter);
};
const press =
  (code: string, times = 1) =>
  () => {
    for (let index = 0; index < times; index += 1) tapKey(code);
  };
const selectDown = () => {
  tapKey('ShiftLeft');
  tapKey('ArrowDown');
};

/** How a child with only a finger does each step, with the keys on screen. */
const BY_TOUCH: Readonly<Record<string, readonly (() => void)[]>> = {
  'select-all': [mod('KeyA')],
  copy: [mod('KeyC')],
  paste: [mod('KeyV')],
  cut: [mod('KeyX')],
  undo: [mod('KeyZ')],
  save: [mod('KeyS')],
  'copy-and-paste': [mod('KeyC'), press('ArrowDown', 3), mod('KeyV')],
  'cut-and-paste': [mod('KeyX'), press('ArrowUp', 3), mod('KeyV')],
  'undo-twice': [mod('KeyZ'), mod('KeyZ')],
  'all-together': [selectDown, mod('KeyC'), press('ArrowDown', 4), mod('KeyV'), mod('KeyS')],
};

describe('the shortcut workshop with a finger on a tablet', () => {
  it.each(STEPS)('can finish the $id step with the keys on screen', (step) => {
    pointerIsCoarse();
    const fake = createFakeKit();
    render(<ShortcutWorkshopActivity level={step} band={asLookBand('band-9-12')} kit={fake.kit} />);
    for (const action of BY_TOUCH[step.id] ?? []) act(action);
    expect(document.querySelector('.sw-stage')?.getAttribute('data-done')).toBe('true');
  });

  it('says to tap the keys, never to hold them', () => {
    pointerIsCoarse();
    const fake = createFakeKit();
    render(<ShortcutWorkshopActivity level={STEPS[0]} band={asLookBand('band-9-12')} kit={fake.kit} />);
    expect(fake.calls.filter((call) => call.call === 'instruction')).toEqual([
      { call: 'instruction', ids: [strings.stepSelectAll.id, strings.selectAllTapCtrl.id], speak: true },
    ]);
  });

  it('shows no keys on screen with a mouse and keyboard', () => {
    setup();
    expect(document.querySelector('.screen-keys')).toBeNull();
  });

  it('keeps the system keyboard away from the note', () => {
    pointerIsCoarse();
    setup();
    expect(screen.getByRole('textbox').getAttribute('inputmode')).toBe('none');
  });
});
