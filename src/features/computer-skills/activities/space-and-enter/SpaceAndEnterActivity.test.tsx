// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { pressBeforeRender } from '../../../../activityShell/testing/keys.ts';
import type { OsFamily } from '../../../../core/platform/bridge.ts';
import { generateLevel, START_X, type JumpLevel } from './level.ts';
import SpaceAndEnterActivity from './SpaceAndEnterActivity.tsx';
import { strings } from './strings.ts';
import { OPEN_MS, standX } from './walk.ts';

let mockOs: OsFamily = 'linux';

vi.mock('../../../../platform/getBridge.ts', () => ({
  getBridge: () => ({
    info: () => Promise.resolve({ os: mockOs }),
  }),
}));

afterEach(() => {
  mockOs = 'linux';
  cleanup();
});

/** Difficulty 1: one jump, then home, and the critter waits at each stop. */
const LEVEL = generateLevel(3, 1, 'band-3-5');
const FIRST = LEVEL.stops[0];
if (FIRST === undefined) throw new Error('A path has a first stop');
/** Frames enough to walk from the start to the first stop, with room to spare. */
const FRAMES_TO_FIRST_STOP = Math.ceil(((standX(FIRST) - START_X) / LEVEL.speed) * 60) + 5;

function show() {
  const fake = createFakeKit();
  const view = render(<SpaceAndEnterActivity level={LEVEL} band={asLookBand('band-3-5')} kit={fake.kit} />);
  const stage = view.container.querySelector<HTMLElement>('.jump-stage');
  if (stage === null) throw new Error('No space and enter stage');
  const sounds = () => fake.calls.flatMap((call) => (call.call === 'play' ? [call.name] : []));
  return { fake, stage, sounds };
}

describe('space and enter when keys come faster than the screen draws', () => {
  it('jumps on Space that lands right after the frame that brought the critter to the log', () => {
    const { fake, stage, sounds } = show();
    act(() => {
      fake.scheduler.stepFrames(FRAMES_TO_FIRST_STOP);
      fireEvent.keyDown(document.activeElement ?? window, { key: ' ', code: 'Space' });
    });
    expect(stage.dataset.phase).toBe('jumping');
    expect(sounds()).toEqual(['whoosh']);
  });

  it('jumps once for two quick presses of Space at the log', () => {
    const { fake, stage, sounds } = show();
    act(() => fake.scheduler.stepFrames(FRAMES_TO_FIRST_STOP));
    expect(stage.dataset.phase).toBe('waiting');
    pressBeforeRender([' ', ' ']);
    expect(sounds()).toEqual(['whoosh']);
  });

  it('counts both other keys at a stop and says the instruction after the second', () => {
    const { fake, stage } = show();
    act(() => fake.scheduler.stepFrames(FRAMES_TO_FIRST_STOP));
    expect(stage.dataset.phase).toBe('waiting');
    pressBeforeRender(['q', 'w']);
    expect(fake.calls.filter((call) => call.call === 'hint')).toEqual([{ call: 'hint', say: strings.pressSpace.id }]);
  });

  it('uses Return wording on macOS at gates and home', async () => {
    mockOs = 'mac';
    const gateLevel: JumpLevel = {
      critter: 'frog',
      walk: 'waits',
      speed: 160,
      stops: [
        { id: 'stop-0', kind: 'gate', thing: null, x: 240 },
        { id: 'stop-1', kind: 'home', thing: null, x: 400 },
      ],
    };
    const fake = createFakeKit();
    const view = render(<SpaceAndEnterActivity level={gateLevel} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const stage = view.container.querySelector<HTMLElement>('.jump-stage');
    if (stage === null) throw new Error('No space and enter stage');
    await waitFor(() => expect(fake.calls).toContainEqual({ call: 'instruction', ids: [strings.instructionMac.id] }));
    act(() => fake.scheduler.stepFrames(FRAMES_TO_FIRST_STOP));
    expect(stage.dataset.phase).toBe('waiting');
    await waitFor(() =>
      expect(fake.calls).toContainEqual({
        call: 'instruction',
        ids: [strings.pressEnterGateMac.id],
        speak: false,
      }),
    );
    pressBeforeRender([' ']);
    expect(fake.calls.filter((call) => call.call === 'wrong')).toEqual([
      { call: 'wrong', say: strings.enterIsBigMac.id },
    ]);
    pressBeforeRender(['Enter']);
    const framesToHome = Math.ceil((OPEN_MS / 1000) * 60) + Math.ceil((160 / gateLevel.speed) * 60) + 10;
    act(() => fake.scheduler.stepFrames(framesToHome));
    await waitFor(() =>
      expect(fake.calls).toContainEqual({
        call: 'instruction',
        ids: [strings.pressEnterHomeMac.id],
        speak: true,
      }),
    );
    expect(
      fake.calls.filter((call) => call.call === 'instruction' && call.ids[0] === strings.instructionMac.id),
    ).toHaveLength(1);
  });

  it('still sets Return opening instruction on macOS when the first stop starts inside the acceptance window', async () => {
    mockOs = 'mac';
    const immediateGateLevel: JumpLevel = {
      critter: 'frog',
      walk: 'keeps-walking',
      speed: 220,
      stops: [
        { id: 'stop-0', kind: 'gate', thing: null, x: 130 },
        { id: 'stop-1', kind: 'home', thing: null, x: 400 },
      ],
    };
    const fake = createFakeKit();
    render(<SpaceAndEnterActivity level={immediateGateLevel} band={asLookBand('band-6-8')} kit={fake.kit} />);
    await waitFor(() => expect(fake.calls).toContainEqual({ call: 'instruction', ids: [strings.instructionMac.id] }));
    await waitFor(() =>
      expect(fake.calls).toContainEqual({
        call: 'instruction',
        ids: [strings.pressEnterGateMac.id],
        speak: false,
      }),
    );
  });
});
