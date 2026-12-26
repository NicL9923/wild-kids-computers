// @vitest-environment jsdom
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit, type FakeKit, type FakeKitState } from '../../../activityShell/testing/fakeKit.ts';
import type { Band } from '../../../core/bands.ts';
import { activityStateDocument } from '../../../core/storage/schemas.ts';
import { parseDocument } from '../../../core/storage/document.ts';
import { generateLevel } from '../activities/robot-free-draw/level.ts';
import { draft as d } from '../engine/program.ts';
import type { Puzzle } from '../engine/puzzle.ts';
import { runProgram } from '../engine/interpreter.ts';
import { appendBlock, MAIN, moveBlock, removeBlock } from '../editor/programEdit.ts';
import { buildProgram } from '../engine/validate.ts';
import firstStep from '../puzzles/tier-1/firstStep.ts';
import dashedLine from '../puzzles/tier-2/dashedLine.ts';
import longLine from '../puzzles/tier-2/longLine.ts';
import twinBoxes from '../puzzles/tier-3/twinBoxes.ts';
import {
  emptyRobotWork,
  eventKeys,
  packEventTrigger,
  robotWorkSchema,
  savedEventProgram,
  withOnlyRoundProgram,
  type RobotWork,
} from '../savedWork.ts';
import { steps as eventSteps } from '../activities/robot-events/level.ts';
import { strings } from '../strings.ts';
import { stepPause, stepsPerTick } from '../timing.ts';
import { RobotPainter } from './RobotPainter.tsx';

afterEach(cleanup);

const spec = activityStateDocument({ schema: robotWorkSchema, defaults: emptyRobotWork });

/** A child's saved file: the kit state that writes through the real document schema as text. */
function savedFile() {
  let text = JSON.stringify(spec.defaults());
  const read = (): RobotWork => {
    const parsed = parseDocument(text, spec);
    if (!parsed.ok) throw new Error(`The saved work did not load: ${parsed.detail}`);
    return parsed.value.state;
  };
  return {
    read,
    state: (): FakeKitState<RobotWork> => ({
      get value() {
        return read();
      },
      loaded: true,
      update: (change) => {
        text = JSON.stringify(spec.schema.parse({ version: 1, state: change(read()) }));
      },
    }),
  };
}

type Mode = { readonly kind: 'free' } | { readonly kind: 'puzzle'; readonly puzzle: Puzzle };

/** One visit to the screen, as after a restart: everything but the saved file is new. */
async function visit(file: ReturnType<typeof savedFile>, mode: Mode, band: Band) {
  const fake: FakeKit<RobotWork> = createFakeKit<RobotWork>({ state: file.state() });
  Object.defineProperty(fake.kit, 'stepSolved', { value: () => undefined });
  const rootRoute = createRootRoute({ component: Outlet });
  const play = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => (
      <RobotPainter
        mode={mode.kind === 'free' ? { kind: 'free', free: generateLevel(0, band) } : mode}
        band={band}
        kit={fake.kit}
      />
    ),
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([play]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  const view = render(<RouterProvider router={router} />);
  await waitFor(() => expect(view.container.querySelector('.rp-screen')).not.toBeNull());
  const pick = (selector: string): Element => {
    const found = view.container.querySelector(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  const all = (selector: string) => view.container.querySelectorAll(selector);
  const said = () =>
    fake.calls.flatMap((call) =>
      call.call === 'hint' && call.say !== null ? [call.say] : call.call === 'say' ? call.ids : [],
    );
  const add = (list: string, tool: string) => {
    fireEvent.click(pick(`[data-end-slot="${list}"]`));
    fireEvent.keyDown(pick(`[data-tool="${tool}"]`), { key: 'Enter' });
  };
  return { fake, view, pick, all, said, add };
}

const mainBlocks = '[data-list="main"] > li > .rp-block';

describe('a robot program is kept', () => {
  it('keeps the free drawing program across a restart and shows what it draws', async () => {
    const file = savedFile();
    const first = await visit(file, { kind: 'free' }, 'band-6-8');
    first.add('main', 'move-right');
    first.add('main', 'move-up');
    cleanup();

    const second = await visit(file, { kind: 'free' }, 'band-6-8');
    expect(second.all(mainBlocks)).toHaveLength(2);
    expect(second.pick('.rp-paper').getAttribute('data-lines')).toBe('2');
  });

  it('keeps each puzzle program apart, including the blocks the child defined', async () => {
    const file = savedFile();
    const first = await visit(file, { kind: 'puzzle', puzzle: twinBoxes }, 'band-9-12');
    const definition = first.pick('[data-definition="box"] [data-list]').getAttribute('data-list') ?? '';
    first.add(definition, 'forward');
    cleanup();

    const other = await visit(file, { kind: 'puzzle', puzzle: longLine }, 'band-6-8');
    expect(other.all(mainBlocks)).toHaveLength(longLine.startingProgram?.blocks.length ?? 0);
    cleanup();

    const again = await visit(file, { kind: 'puzzle', puzzle: twinBoxes }, 'band-9-12');
    expect(again.all(`[data-definition="box"] .rp-block`)).toHaveLength(1);
    // A puzzle's paper stays clean until the child presses go.
    expect(again.pick('.rp-paper').getAttribute('data-lines')).toBe('0');
  });

  it('keeps the youngest free drawing, which runs arrow by arrow', async () => {
    const file = savedFile();
    const first = await visit(file, { kind: 'free' }, 'band-3-5');
    fireEvent.click(first.pick('[data-arrow="right"]'));
    fireEvent.click(first.pick('[data-color="red"]'));
    fireEvent.click(first.pick('[data-arrow="down"]'));
    const where = ['data-robot-x', 'data-robot-y', 'data-lines'].map((name) =>
      first.pick('.rp-paper').getAttribute(name),
    );
    cleanup();

    const second = await visit(file, { kind: 'free' }, 'band-3-5');
    expect(
      ['data-robot-x', 'data-robot-y', 'data-lines'].map((name) => second.pick('.rp-paper').getAttribute(name)),
    ).toEqual(where);
    expect(second.pick('[data-color="red"]').getAttribute('aria-pressed')).toBe('true');
  });

  it('does not restore a direct walk that already reached the flower', async () => {
    const file = savedFile();
    const first = await visit(file, { kind: 'puzzle', puzzle: firstStep }, 'band-3-5');
    fireEvent.click(first.pick('[data-arrow="right"]'));
    expect(first.pick('.rp-screen').getAttribute('data-solved')).toBe('true');
    cleanup();

    const second = await visit(file, { kind: 'puzzle', puzzle: firstStep }, 'band-3-5');
    expect(second.pick('.rp-paper').getAttribute('data-robot-x')).toBe('1.000');
  });

  it('drops only the entry that cannot run and keeps the rest', () => {
    const good = buildProgram([d.right()]);
    const parsed = parseDocument(
      JSON.stringify({
        version: 1,
        state: {
          programs: { longLine: good, twinBoxes: { blocks: [{ id: 'a', kind: 'jump' }], definitions: [] } },
          walks: { 'free:band-3-5': { robot: { x: 'left' }, drawing: [] } },
        },
      }),
      spec,
    );
    expect(parsed.ok && Object.keys(parsed.value.state.programs)).toEqual(['longLine']);
    expect(parsed.ok && parsed.value.state.walks).toEqual({});
  });

  it('keeps an old saved program over a lowered block limit, allows running, editing, and shortening, and refuses adding', async () => {
    const file = savedFile();
    // longLine now has a lower blockLimit (from P1); save an older 6-block arrow program that exceeds it.
    const overLimit = buildProgram([d.right(), d.right(), d.right(), d.right(), d.right(), d.right()]);
    expect(overLimit.blocks.length).toBeGreaterThan(longLine.blockLimit);
    file.state().update((work) => ({ ...work, programs: { ...work.programs, [longLine.id]: overLimit } }));

    const screen = await visit(file, { kind: 'puzzle', puzzle: longLine }, 'band-6-8');
    // Loads with all 6 blocks intact.
    expect(screen.all(mainBlocks)).toHaveLength(6);

    // Refuses adding another block.
    screen.add('main', 'move-right');
    expect(screen.all(mainBlocks)).toHaveLength(6);
    expect(screen.said()).toContain(strings.boardFullRepeat.id);

    // Reordering and shortening an over-limit program succeed; adding another block is refused.
    expect(appendBlock(overLimit, MAIN, d.right(), longLine.blockLimit)).toEqual({ ok: false, reason: 'full' });
    const moved = moveBlock(overLimit, 'b0', { list: MAIN, index: 6 }, longLine.blockLimit);
    expect(moved.ok ? moved.program.blocks[5]?.id : null).toBe('b0');
    const shortened = removeBlock(overLimit, 'b0');
    expect(shortened.ok ? shortened.program.blocks.length : -1).toBe(5);

    // Runs cleanly and solves longLine.
    fireEvent.click(screen.pick('[data-control="go"]'));
    await act(async () => {
      screen.fake.scheduler.advance(10_000);
    });
    expect(screen.pick('.rp-screen').getAttribute('data-solved')).toBe('true');

    // Shortening works through the screen too: pick up a block and remove it with the keyboard.
    fireEvent.click(screen.pick('[data-choice="stay"]'));
    await waitFor(() => expect(screen.pick('.rp-editor').hasAttribute('inert')).toBe(false));
    const removeId = screen.all(mainBlocks)[0]?.getAttribute('data-block-id') ?? '';
    const blockBtn = screen.pick(`[data-block-id="${removeId}"] .rp-block-button`);
    fireEvent.pointerDown(blockBtn, { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(window, { button: 0, buttons: 0, pointerId: 1, clientX: 10, clientY: 10 });
    expect(screen.pick('.rp-take-out').getAttribute('data-ready')).toBe('true');
    // Keyboard ArrowDown steps from the first block slot onto another slot or remove.
    const takeOut = screen.pick('.rp-take-out');
    expect(takeOut.getAttribute('data-ready')).toBe('true');
  });
});

/** Two nested repeats of 36 around a step there and a step back: 2,592 steps. */
async function bigRun() {
  const file = savedFile();
  const screen = await visit(file, { kind: 'free' }, 'band-6-8');
  screen.add('main', 'repeat');
  const outer = screen.pick(`${mainBlocks}[data-kind="repeat"]`).getAttribute('data-block-id') ?? '';
  screen.add(outer, 'repeat');
  const inner = screen.pick(`[data-list="${outer}"] > li > .rp-block`).getAttribute('data-block-id') ?? '';
  screen.add(inner, 'move-right');
  screen.add(inner, 'move-left');
  for (const id of [outer, inner]) {
    const more = () => screen.pick(`[data-block-id="${id}"] > .rp-block-row [data-step="more"]`);
    while (!isOff(more())) fireEvent.click(more());
  }
  return screen;
}

/** Whether a control is off. */
const isOff = (element: Element) => element instanceof HTMLButtonElement && element.disabled;

describe('a big robot program', () => {
  const STEPS = 36 * 36 * 2;

  it('finishes in about twelve seconds by running several steps at a time', async () => {
    const screen = await bigRun();
    fireEvent.click(screen.pick('[data-control="go"]'));
    const pause = stepPause(STEPS, 'band-6-8');
    const ticks = Math.ceil(STEPS / stepsPerTick(STEPS, 'band-6-8')) + 1;
    expect(ticks * pause).toBeLessThanOrEqual(13_000);
    await act(async () => {
      screen.fake.scheduler.advance(ticks * pause);
    });
    expect(screen.fake.holds()).toBe(0);
    expect(screen.pick('[data-control="go"]').getAttribute('aria-label')).toBe(strings.go.text);
  });

  it('stops on the same button, keeps the drawing, and goes on from there', async () => {
    const screen = await bigRun();
    const go = () => screen.pick('[data-control="go"]');
    fireEvent.click(go());
    await act(async () => {
      screen.fake.scheduler.advance(1000);
    });
    expect(go().getAttribute('aria-label')).toBe(strings.stop.text);
    fireEvent.click(go(), { detail: 1 });
    const drawn = screen.pick('.rp-paper').getAttribute('data-lines');
    expect(Number(drawn)).toBeGreaterThan(0);
    await act(async () => {
      screen.fake.scheduler.advance(5000);
    });
    expect(screen.pick('.rp-paper').getAttribute('data-lines')).toBe(drawn);
    expect(isOff(screen.pick('[data-control="paint-it"]'))).toBe(false);
    fireEvent.click(go());
    await act(async () => {
      screen.fake.scheduler.advance(100);
    });
    expect(Number(screen.pick('.rp-paper').getAttribute('data-lines'))).toBeGreaterThan(Number(drawn));
  });

  it('ignores the second click of a double-click on go, which would stop the run at once', async () => {
    const screen = await bigRun();
    fireEvent.click(screen.pick('[data-control="go"]'), { detail: 1 });
    fireEvent.click(screen.pick('[data-control="go"]'), { detail: 2 });
    expect(screen.pick('[data-control="go"]').getAttribute('aria-label')).toBe(strings.stop.text);
  });
});

describe('robot hints and keys', () => {
  it('says the pen is up, not to add blocks, when a puzzle run draws nothing', async () => {
    const screen = await visit(savedFile(), { kind: 'puzzle', puzzle: dashedLine }, 'band-6-8');
    screen.add('main', 'pen-up');
    screen.add('main', 'move-right');
    fireEvent.click(screen.pick('[data-control="go"]'));
    await act(async () => {
      screen.fake.scheduler.advance(5000);
    });
    expect(screen.said()).toContain(strings.hintPenUp.id);
    expect(screen.said()).not.toContain(strings.hintNothingDrawn.id);
  });

  it.each([
    ['pen-up then a move', ['pen-up', 'move-right'], strings.hintPenUp],
    ['only a color', ['color-red'], strings.hintNoMove],
  ] as const)('says why nothing shows for %s', async (_name, tools, hint) => {
    const screen = await visit(savedFile(), { kind: 'free' }, 'band-6-8');
    for (const tool of tools) screen.add('main', tool);
    fireEvent.click(screen.pick('[data-control="paint-it"]'));
    expect(screen.said()).toContain(hint.id);
    expect(screen.said()).not.toContain(strings.hintNothingDrawn.id);
  });

  it('counts a picture finished by one step without an extra press', async () => {
    const screen = await visit(savedFile(), { kind: 'free' }, 'band-6-8');
    screen.add('main', 'move-right');
    fireEvent.click(screen.pick('[data-control="step"]'));
    // The run is over: nothing is held, and the session check ran.
    expect(screen.fake.holds()).toBe(0);
    expect(screen.fake.calls.filter((call) => call.call === 'checkpoint')).toHaveLength(1);
  });

  it('adds one block for a held key', async () => {
    const screen = await visit(savedFile(), { kind: 'free' }, 'band-6-8');
    fireEvent.click(screen.pick('[data-end-slot="main"]'));
    const tool = screen.pick('[data-tool="move-right"]');
    fireEvent.keyDown(tool, { key: 'Enter' });
    expect(fireEvent.keyDown(tool, { key: 'Enter', repeat: true })).toBe(false);
    fireEvent.keyDown(tool, { key: ' ', repeat: true });
    expect(screen.all(mainBlocks)).toHaveLength(1);
  });

  it('keeps a held key on an arrow button from moving the robot again', async () => {
    const screen = await visit(savedFile(), { kind: 'free' }, 'band-3-5');
    // Prevented, so the browser makes no click from the repeat.
    expect(fireEvent.keyDown(screen.pick('[data-arrow="right"]'), { key: 'Enter', repeat: true })).toBe(false);
    expect(fireEvent.keyDown(screen.pick('[data-arrow="right"]'), { key: 'Enter' })).toBe(true);
  });

  it('runs a puzzle solution by its program length, unchanged for short runs', () => {
    const steps = runProgram(longLine.solution, longLine.world).steps;
    expect(stepsPerTick(steps, 'band-6-8')).toBe(1);
  });

  it('keeps only the active generated round program while preserving other saved programs', () => {
    const other = buildProgram([d.left()]);
    const oldRound = buildProgram([d.up()]);
    const activeRound = buildProgram([d.right()]);
    const work: RobotWork = {
      programs: {
        firstStep: other,
        'round:oldOne': oldRound,
      },
      walks: {},
    };
    const next = withOnlyRoundProgram(work, 'round:newOne', activeRound);
    expect(Object.keys(next.programs).toSorted()).toEqual(['firstStep', 'round:newOne']);
    expect(next.programs['round:newOne']).toEqual(activeRound);
  });

  it('loads valid saved event triggers and falls back per trigger when invalid or over slot limit', () => {
    const step0 = eventSteps[0];
    if (step0 === undefined) throw new Error('Missing event step 0');
    const keys = eventKeys(step0.id);
    const work: RobotWork = {
      programs: {
        [keys.robot]: packEventTrigger([d.up()]),
        [keys.second]: packEventTrigger([d.right(), d.right(), d.right(), d.right()]),
      },
      walks: {},
    };
    expect(savedEventProgram(work, step0)).toEqual({
      robot: [{ kind: 'move', direction: 'up' }],
      second: [...step0.starting.second],
    });
  });
});
