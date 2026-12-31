// @vitest-environment jsdom
/**
 * A lesson never goes quiet: a step left unfinished gets its hint, and the slips children make,
 * such as keeping a ready-made name or closing the window the lesson needs, find their way back.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler, type ManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { toyClipboard } from '../../../../app/inputGuards.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { generateLevel as filesLevel } from '../files-and-folders/level.ts';
import { filesFoldersSteps } from '../files-and-folders/steps.ts';
import { generateLevel as partsLevel } from '../parts-of-a-computer/level.ts';
import PartsOfAComputerActivity from '../parts-of-a-computer/PartsOfAComputerActivity.tsx';
import { binOf, FACTS, generateLevel as secretsLevel } from '../secrets-stay-secret/level.ts';
import SecretsStaySecretActivity from '../secrets-stay-secret/SecretsStaySecretActivity.tsx';
import { generateLevel as openCloseLevel } from '../open-and-close/level.ts';
import { openCloseSteps } from '../open-and-close/steps.ts';
import { generateLevel as saveLevel } from '../save-and-open/level.ts';
import { saveOpenSteps } from '../save-and-open/steps.ts';
import { generateLevel as undoLevel } from '../undo-and-redo/level.ts';
import { undoRedoSteps } from '../undo-and-redo/steps.ts';
import { fakeLessonKit } from './fakeLessonKit.ts';
import { LessonDesktop, type LessonKit } from './LessonDesktop.tsx';
import { STALL_HINT_MS } from './useStallHint.ts';
import type { LessonLevel, LessonStep } from './lesson.ts';

let scheduler: ManualScheduler;

beforeEach(() => {
  scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  toyClipboard.clear();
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

function start(level: LessonLevel, steps: readonly LessonStep[]) {
  const hints: (string | null)[] = [];
  const fake = fakeLessonKit(scheduler);
  const kit: LessonKit = { ...fake.kit, hint: (say) => hints.push(say?.id ?? null) };
  const view = render(<LessonDesktop level={level} band={asLookBand('band-6-8')} kit={kit} steps={steps} />);
  const find = (selector: string) => view.container.querySelector<HTMLElement>(selector);
  const get = (selector: string) => {
    const found = find(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  const click = (selector: string) => fireEvent.click(get(selector));
  const step = () => get('[data-lesson-step]').dataset.lessonStep;
  const lit = () => [...view.container.querySelectorAll<HTMLElement>('[data-highlight="true"]')];
  const wait = (ms: number) => act(() => scheduler.advance(ms));
  return { find, get, click, step, lit, wait, hints };
}

describe('a step left unfinished', () => {
  const level = openCloseLevel(31, 4, 'band-6-8');

  it('gets its hint once, after a quiet spell', () => {
    const lesson = start(level, openCloseSteps(level));
    lesson.wait(STALL_HINT_MS - 1);
    expect(lesson.lit()).toEqual([]);
    lesson.wait(1);
    expect(lesson.hints).toEqual([feedback.hereItIs.id]);
    expect(lesson.lit()).toEqual([lesson.get(`[data-desktop-icon="app:${level.app}"]`)]);
    lesson.wait(STALL_HINT_MS * 3);
    expect(lesson.hints).toHaveLength(1);
  });

  it('waits afresh for each step', () => {
    const lesson = start(level, openCloseSteps(level));
    lesson.wait(STALL_HINT_MS - 1);
    lesson.click(`[data-desktop-icon="app:${level.app}"]`);
    lesson.wait(STALL_HINT_MS - 1);
    expect(lesson.hints).toEqual([]);
    lesson.wait(1);
    expect(lesson.lit()).toEqual([lesson.get(`[data-app="${level.app}"] [data-window-control="close"]`)]);
  });
});

describe('the files and folders lesson', () => {
  const level = filesLevel(2, 1, 'band-6-8');

  /** Plays up to the naming step: the file moved, its folder opened, and New folder clicked. */
  function upToNaming() {
    const lesson = start(level, filesFoldersSteps(level));
    const name = (nodeId: string) => level.desktop.fs.nodes[nodeId]?.name ?? '';
    const folder = `[data-item="${name(level.folderId)}"]`;
    // jsdom lays nothing out, so the grip and the folder each get a box of their own.
    const press = (selector: string, top: number) => {
      const element = lesson.get(selector);
      const at = { clientX: 50, clientY: top + 50 };
      Object.defineProperty(element, 'getBoundingClientRect', {
        configurable: true,
        value: () => new DOMRect(0, top, 100, 100),
      });
      fireEvent.pointerDown(element, { ...at, button: 0, buttons: 1, pointerId: 1 });
      fireEvent.pointerUp(element, { ...at, button: 0, buttons: 0, pointerId: 1 });
      fireEvent.click(element, { ...at, detail: 1 });
    };
    press(`[data-item="${name(level.fileId)}"] .td-item-grip`, 400);
    press(folder, 200);
    expect(lesson.find(`[data-item="${name(level.fileId)}"]`)).toBeNull();
    lesson.click(`${folder} .td-item-open`);
    lesson.click('[data-explorer-command="new-folder"]');
    return lesson;
  }

  it('takes the ready-made folder name as a name', () => {
    const lesson = upToNaming();
    const before = Number(lesson.step());
    fireEvent.keyDown(lesson.get('.td-rename'), { key: 'Enter' });
    expect(Number(lesson.step())).toBe(before + 1);
  });
});

describe('the save and open lesson', () => {
  const level = saveLevel(3, 1, 'band-6-8');

  it('brings the note back when the notepad is closed before saving', () => {
    const lesson = start(level, saveOpenSteps(level));
    const text = lesson.get('textarea').textContent;
    lesson.click('[data-window-control="close"]');
    // A closing question, if asked, answered with "do not save".
    const discard = lesson.find('[data-ask-action="discard"]');
    if (discard !== null) fireEvent.click(discard);
    expect(lesson.get('textarea')).toHaveProperty('value', text);
    expect(lesson.step()).toBe('0');
  });
});

describe('the undo and redo lesson', () => {
  // Notepad then music box, from the Edit menu.
  const level = undoLevel(3, 3, 'band-9-12');

  it('brings a change back when it was undone before its turn', () => {
    const lesson = start(level, undoRedoSteps(level, 'linux'));
    const dot = () => lesson.get(`.td-music-cell[aria-pressed="true"]`);
    const dots = () =>
      lesson.get('[data-app="music-box"]').querySelectorAll('.td-music-cell[aria-pressed="true"]').length;
    expect(dot()).toBeDefined();
    const full = dots();
    const undoIn = (app: string) => {
      fireEvent.pointerDown(lesson.get(`[data-app="${app}"]`), { button: 0 });
      lesson.click('[data-menu="edit"]');
      lesson.click('[data-command="undo"]');
    };
    undoIn('music-box');
    expect(dots()).toBe(full - 1);
    undoIn('notepad');
    lesson.click('[data-menu="edit"]');
    lesson.click('[data-command="redo"]');
    // The music box's turn: its dot is there to undo again.
    expect(lesson.step()).toBe('2');
    expect(dots()).toBe(full);
  });
});

/** A real kit over silent audio, for the two lessons that draw no desktop. */
function activityKit() {
  const tally = createTally();
  const kit = createKit<never>({
    lookBand: asLookBand('band-6-8'),
    contentBand: asContentBand('band-6-8'),
    scope: createScope(scheduler),
    tally,
    state: null,
    reducedMotion: false,
    pictures: fakeLessonKit(scheduler).kit.pictures,
    onRoundComplete: () => undefined,
    onStepSolved: () => undefined,
    onCheckpoint: () => undefined,
    onHoldCheckpoint: () => () => undefined,
    host: {
      clock: { now: () => 0, monotonic: () => 0 },
      activityId: 'parts-of-a-computer',
      audio: {
        speak: () => Promise.resolve(),
        speakSequence: () => Promise.resolve(),
        speakLabel: () => Promise.resolve(),
        cancelSpeech: () => undefined,
        play: () => undefined,
        startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
      },
      onInstruction: () => undefined,
      onFeedback: () => undefined,
    },
  });
  return { kit, tally };
}

describe('the lessons without a desktop, left alone', () => {
  it('lights the part that was asked for', () => {
    const level = partsLevel(5, 1, 'band-3-5');
    const { kit, tally } = activityKit();
    const view = render(<PartsOfAComputerActivity level={level} band={asLookBand('band-3-5')} kit={kit} />);
    act(() => scheduler.advance(STALL_HINT_MS));
    expect(view.container.querySelector('[data-hint="true"]')?.getAttribute('data-part')).toBe(level.target);
    expect(tally.hintsUsed).toBe(1);
  });

  it('lights a password piece, then, once the cards are out, a card and its box', () => {
    const level = secretsLevel(31, 1, 'band-6-8');
    const { kit, tally } = activityKit();
    const view = render(<SecretsStaySecretActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);
    const lit = () => [...view.container.querySelectorAll<HTMLElement>('[data-hint="true"]')];
    act(() => scheduler.advance(STALL_HINT_MS));
    expect(lit().map((element) => element.hasAttribute('data-piece'))).toEqual([true]);
    for (const piece of view.container.querySelectorAll<HTMLElement>('[data-piece]')) fireEvent.click(piece);
    expect(lit()).toEqual([]);
    act(() => scheduler.advance(STALL_HINT_MS));
    const [card, bin] = [lit().find((element) => element.dataset.fact), lit().find((element) => element.dataset.bin)];
    const fact = FACTS.find((each) => each.id === card?.dataset.fact);
    expect(bin?.dataset.bin).toBe(fact === undefined ? 'no card' : binOf(fact.id));
    expect(tally.hintsUsed).toBe(2);
  });
});
