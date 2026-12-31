// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityKit } from '../../../../activityShell/kit.ts';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { pressBeforeRender, type KeyPress } from '../../../../activityShell/testing/keys.ts';
import { resetBoardLayout } from '../../shared/boardLayout.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import { FRENCH, GERMAN, US, type EmulatedLayout } from '../../shared/testing/layouts.ts';
import { codeFor, fingerFor, LESSONS, LINE_DONE_PAUSE_MS } from './lessons.ts';
import { generateLevel } from './level.ts';
import { typingDefaults, type TypingState } from './state.ts';
import { FINGER_NAMES } from './speech.ts';
import { strings } from './strings.ts';
import TypingCourseActivity from './TypingCourseActivity.tsx';

beforeEach(() => {
  resetInputKind();
  resetBoardLayout();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The lesson that teaches Shift, so its lines have capitals, spaces, and full stops. */
const SHIFT_LESSON = LESSONS.findIndex((lesson) => lesson.id === 'shift');

function show(step = SHIFT_LESSON, missed = typingDefaults().missed) {
  const level = generateLevel(1, step, 'band-9-12');
  const saved: TypingState[] = [{ missed }];
  const solved = vi.fn<() => void>();
  const fake = createFakeKit<TypingState>({
    state: { value: { missed }, loaded: true, update: (change) => saved.push(change(saved.at(-1) ?? { missed })) },
  });
  /** As in the app, a change to the saved state gives the activity a new kit. */
  function Activity() {
    const [state, setState] = useState<TypingState>({ missed });
    const kit: ActivityKit<TypingState> = {
      ...fake.kit,
      stepSolved: solved,
      state: {
        ...fake.kit.state,
        value: state,
        loaded: true,
        update: (change) => {
          saved.push(change(state));
          setState(change);
        },
      },
    };
    return <TypingCourseActivity level={level} band={asLookBand('band-9-12')} kit={kit} />;
  }
  const view = render(<Activity />);
  const stage = view.container.querySelector<HTMLElement>('.tc-stage');
  if (stage === null) throw new Error('No typing course stage');
  const calls = (kind: 'correct' | 'hint' | 'round-complete' | 'instruction') =>
    fake.calls.filter((call) => call.call === kind);
  const line = () => [...view.container.querySelectorAll('.tc-char')].map((char) => char.textContent).join('');
  const marked = () =>
    [...view.container.querySelectorAll('[data-mark="target"]')].map((key) => key.getAttribute('data-key'));
  const pause = () => act(() => fake.scheduler.advance(LINE_DONE_PAUSE_MS));
  const choice = (name: 'next' | 'more') => view.container.querySelector<HTMLButtonElement>(`[data-choice="${name}"]`);
  return { level, fake, stage, calls, view, line, marked, pause, saved, solved, choice };
}

/** The press a typist makes for one character, with Shift held for a capital. */
const pressFor = (char: string): KeyPress => ({
  key: char,
  code: codeFor(char),
  shiftKey: char !== char.toLowerCase(),
});

/** Types every line the lesson shows, with a real keyboard of the given layout. */
function typeLesson(shown: ReturnType<typeof show>, layout: EmulatedLayout = US): number {
  let lines = 0;
  while (shown.stage.dataset.done === 'false' && lines < 10) {
    const fix = shown.level.fixLines?.[lines];
    const erasePresses: KeyPress[] = fix
      ? Array.from({ length: fix.erase }, () => ({ key: 'Backspace', code: 'Backspace', shiftKey: false }))
      : [];
    const targetText = fix ? fix.rest : shown.line();
    const presses = Array.from(targetText, (char) => {
      if (char === '↵') return { key: 'Enter', code: 'Enter', shiftKey: false };
      const press = layout.pressFor(char);
      if (press === null) throw new Error(`${layout.name} cannot type ${char}`);
      return press;
    });
    pressBeforeRender([...erasePresses, ...presses]);
    shown.pause();
    lines += 1;
  }
  return lines;
}

describe('a lesson of several lines', () => {
  it('types every character of a fast, correct line once, with no hint, then shows the next', () => {
    const shown = show();
    const first = shown.line();
    // A trailing extra key lands after the line is whole.
    pressBeforeRender([...Array.from(first), 'x'].map(pressFor));
    expect(shown.stage.dataset.typed).toBe(String(first.length));
    expect(shown.calls('hint')).toEqual([]);
    expect(shown.calls('correct')).toEqual([{ call: 'correct', say: strings.lineDone.id }]);
    shown.pause();
    expect(shown.stage.dataset.line).toBe('1');
    expect(shown.stage.dataset.typed).toBe('0');
    expect(shown.line()).toBe(shown.level.lines[1]);
  });

  it('opens the next lesson and lets the child choose it, suggested after careful typing', () => {
    const shown = show();
    expect(typeLesson(shown)).toBe(shown.level.lines.length);
    expect(shown.solved).toHaveBeenCalledTimes(1);
    expect(shown.calls('round-complete')).toHaveLength(0);
    expect(shown.choice('next')?.dataset.suggested).toBe('true');
    expect(shown.choice('more')?.dataset.suggested).toBe('false');
    const next = shown.choice('next');
    if (next === null) throw new Error('No next button');
    fireEvent.click(next);
    fireEvent.click(next);
    expect(shown.calls('round-complete')).toHaveLength(1);
  });

  it('ends with a line of the keys missed, and suggests more practice after many misses', () => {
    const shown = show(4);
    const first = shown.line();
    // Three wrong keys before every character.
    pressBeforeRender(Array.from(first).flatMap((char) => ['z', 'z', 'z', char].map((key) => pressFor(key))));
    shown.pause();
    expect(shown.saved.at(-1)?.missed.length).toBeGreaterThan(0);
    expect(typeLesson(shown)).toBe(shown.level.lines.length);
    expect(shown.choice('next')?.dataset.suggested).toBe('false');
    expect(shown.choice('more')?.dataset.suggested).toBe('true');
    // The child is still free to go on.
    expect(shown.choice('next')?.disabled).toBe(false);
    const more = shown.choice('more');
    if (more === null) throw new Error('No practice button');
    fireEvent.click(more);
    expect(shown.stage.dataset.done).toBe('false');
    expect(shown.line()).toBe(shown.level.extraLines[0]);
  });

  it('speaks the home-row bumps instruction on lesson 1 and updates replay after the first right key without interrupting', () => {
    const shown = show(0);
    expect(shown.calls('instruction')[0]).toMatchObject({ ids: [strings.instruction.id] });
    const first = shown.line()[0] ?? 'f';
    pressBeforeRender([pressFor(first)]);
    const last = shown.calls('instruction').at(-1);
    expect(last).toMatchObject({ speak: false });
  });

  it('practices keys missed in an earlier lesson in the review line', () => {
    const shown = show(4, 'kkk');
    for (const line of shown.level.lines) {
      pressBeforeRender(Array.from(line, pressFor));
      shown.pause();
    }
    expect(shown.stage.dataset.line).toBe(String(shown.level.lines.length));
    expect(shown.line()).toContain('k');
    pressBeforeRender(Array.from(shown.line(), pressFor));
    // Typed right, so forgiven.
    expect(shown.saved.at(-1)?.missed.length).toBeLessThan(3);
  });
});

describe('help', () => {
  it('says to hold Shift on the first small letter and names the finger on the second', () => {
    const { level, stage, calls } = show();
    const capital = level.lines[0]?.[0];
    if (capital === undefined || capital === capital.toLowerCase()) throw new Error('The line starts with a capital');
    pressBeforeRender([pressFor(capital.toLowerCase()), pressFor(capital.toLowerCase())]);
    expect(stage.dataset.typed).toBe('0');
    expect(calls('hint')).toEqual([
      { call: 'hint', say: strings.holdShift.id },
      { call: 'hint', say: FINGER_NAMES[fingerFor(capital)].id },
    ]);
  });

  it('hints to turn off Caps Lock and lights CapsLock when Caps Lock is on', () => {
    const { level, stage, calls } = show(0);
    const first = level.lines[0]?.[0] ?? '';
    act(() => {
      fireEvent.keyDown(window, { key: first.toUpperCase(), code: codeFor(first), modifierCapsLock: true });
    });
    expect(stage.dataset.capsLock).toBe('true');
    expect(calls('hint')).toEqual([{ call: 'hint', say: strings.capsLock.id }]);
  });

  it('brings out keys to tap when a character cannot be typed', () => {
    const { view } = show(0);
    pressBeforeRender(Array.from({ length: 5 }, () => pressFor('q')));
    expect(view.container.querySelector('button[data-key="KeyF"]')).not.toBeNull();
  });
});

describe('other layouts', () => {
  it.each([US, FRENCH, GERMAN])('finishes every drill lesson on a $name keyboard', (layout) => {
    for (let step = 0; step < LESSONS.length; step += 1) {
      if (LESSONS[step]?.writingPrompt !== undefined) continue;
      const shown = show(step);
      expect(typeLesson(shown, layout), LESSONS[step]?.id).toBeGreaterThanOrEqual(3);
      expect(shown.stage.dataset.done, LESSONS[step]?.id).toBe('true');
      cleanup();
    }
  });

  it('lights the French key and Shift for a full stop, with the finger for that place', () => {
    const shown = show(15);
    const press = FRENCH.pressFor('a');
    if (press === null) throw new Error('French types a');
    act(() => {
      fireEvent.keyDown(window, press);
    });
    // The first line starts with s; walk to its first full stop.
    const line = shown.line();
    const stop = line.indexOf('.');
    pressBeforeRender(Array.from(line.slice(0, stop), (char) => FRENCH.pressFor(char) ?? { key: char }));
    expect(shown.marked()).toContain('Comma');
    expect(shown.marked()).toContain('ShiftLeft');
    expect(shown.view.container.querySelector('.tc-finger-name')?.textContent).toContain(
      FINGER_NAMES['right-middle'].text,
    );
  });
});

describe('with a finger on a tablet', () => {
  it('can be finished by tapping the keys on screen, with no real keyboard', () => {
    pointerIsCoarse();
    const shown = show(0);
    const tap = (char: string) => {
      const code = char === ' ' ? 'Space' : codeFor(char);
      const key = shown.view.container.querySelector(`button[data-key="${code}"]`);
      if (key === null) throw new Error(`No screen key ${code}`);
      fireEvent.pointerDown(key, { pointerId: 1, pointerType: 'touch' });
      fireEvent.pointerUp(key, { pointerId: 1, pointerType: 'touch' });
    };
    let lines = 0;
    while (shown.stage.dataset.done === 'false' && lines < 10) {
      for (const char of shown.line()) tap(char);
      shown.pause();
      lines += 1;
    }
    expect(lines).toBe(shown.level.lines.length);
  });

  it('says to tap, and never to hold, for the Shift lesson', () => {
    pointerIsCoarse();
    const { calls, level } = show();
    expect(calls('instruction')[0]).toMatchObject({ ids: [strings.homeRowAgain.id, strings.newKeyShiftTouch.id] });
    const capital = level.lines[0]?.[0] ?? '';
    const view = document.querySelector('button[data-key="KeyA"]');
    if (view === null) throw new Error('No screen keys');
    fireEvent.pointerDown(view, { pointerId: 1, pointerType: 'touch' });
    expect(capital).toBe('A');
    expect(calls('hint')).toEqual([{ call: 'hint', say: strings.holdShiftTouch.id }]);
  });
});

describe('a keyboard that prints a sign on a key of its own', () => {
  /** The lesson that teaches the slash. */
  const SLASH_LESSON = LESSONS.findIndex((lesson) => lesson.id === 'z-and-slash');

  it.each(['IntlRo', 'IntlYen', 'IntlUnheardOf'])('keeps the lesson going with the slash on %s', (code) => {
    const shown = show(SLASH_LESSON);
    const line = Array.from(shown.line());
    const slash = line.indexOf('/');
    const own: KeyPress = { key: '/', code, shiftKey: false };
    // A press shows the app where this keyboard has the slash.
    pressBeforeRender([own]);
    pressBeforeRender(line.slice(0, slash).map(pressFor));
    expect(shown.stage.dataset.typed).toBe(String(slash));
    // Two other keys ask for the finger's name.
    pressBeforeRender([pressFor('q'), pressFor('q')]);
    expect(shown.calls('hint')).toEqual([{ call: 'hint', say: FINGER_NAMES['right-little'].id }]);
    pressBeforeRender([own]);
    expect(shown.stage.dataset.typed).toBe(String(slash + 1));
  });
});

describe('lessons that start with Backspace or Enter', () => {
  const BACKSPACE_LESSON = LESSONS.findIndex((lesson) => lesson.id === 'backspace');

  it('stays on the hardware keyboard picture and prompt before and after pressing Backspace', () => {
    const shown = show(BACKSPACE_LESSON);
    expect(shown.view.container.querySelector('.activity-keyboard')?.getAttribute('data-screen')).toBe('false');
    expect(shown.view.container.querySelector('button[data-key="Backspace"]')).toBeNull();
    const firstInstruction = shown.calls('instruction')[0];
    expect(firstInstruction && 'ids' in firstInstruction ? firstInstruction.ids : []).not.toContain(
      strings.newKeyBackspaceTouch.id,
    );

    pressBeforeRender([{ key: 'Backspace', code: 'Backspace', shiftKey: false }]);
    expect(shown.view.container.querySelector('.activity-keyboard')?.getAttribute('data-screen')).toBe('false');
  });
});

describe('own-words writing pad', () => {
  it('lets the child type two sentences freely with no scoring, then finishes the step', () => {
    const step = LESSONS.findIndex((lesson) => lesson.id === 'write-pond');
    const level = generateLevel(1, step, 'band-9-12');
    let saved: TypingState = typingDefaults();
    const solved = vi.fn<() => void>();
    const fake = createFakeKit<TypingState>({
      state: {
        value: saved,
        loaded: true,
        update: (change) => {
          saved = change(saved);
        },
      },
    });
    const kit: ActivityKit<TypingState> = { ...fake.kit, stepSolved: solved };
    const view = render(<TypingCourseActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);
    const pad = view.container.querySelector<HTMLTextAreaElement>('[data-testid="tc-own-words"]');
    const doneBtn = view.container.querySelector<HTMLButtonElement>('[data-action="done-writing"]');
    if (pad === null || doneBtn === null) throw new Error('Expected own-words notepad and Done writing button.');

    // One sentence gets a gentle reminder without counting a mistake.
    fireEvent.change(pad, { target: { value: 'A frog sits on a pad.' } });
    fireEvent.click(doneBtn);
    expect(fake.calls.filter((call) => call.call === 'wrong')).toEqual([]);
    expect(fake.calls.filter((call) => call.call === 'round-complete')).toEqual([]);

    // Two sentences finishes the step cleanly.
    fireEvent.change(pad, { target: { value: 'A frog sits on a pad. A duck splashes in the pond.' } });
    fireEvent.click(doneBtn);
    act(() => fake.scheduler.advance(LINE_DONE_PAUSE_MS));
    expect(solved).toHaveBeenCalledTimes(1);
    expect(fake.calls.filter((call) => call.call === 'round-complete')).toHaveLength(1);
    expect(saved.notes?.['write-pond']).toContain('duck splashes');
  });
});
