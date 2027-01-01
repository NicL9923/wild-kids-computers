// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { BETWEEN_ROUNDS_MS } from '../../../../activityShell/timing.ts';
import { asLookBand } from '../../../../core/bands.ts';
import { generateRobotSlip } from '../../engine/robotSlip.ts';
import { emptyRobotWork } from '../../savedWork.ts';
import { generateLevel } from './level.ts';
import RobotNewPicturesActivity from './RobotNewPicturesActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

function seedFromId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mustQuery(container: HTMLElement, selector: string): Element {
  const el = container.querySelector(selector);
  if (el === null) throw new Error(`Missing ${selector}`);
  return el;
}

describe('RobotNewPicturesActivity Find the slip mode', () => {
  it('stays on the slip tab, shows a new slip, and never finishes the drawing round or counts misses', async () => {
    let work = emptyRobotWork();
    const fake = createFakeKit({
      state: {
        get value() {
          return work;
        },
        loaded: true,
        update(change) {
          work = change(work);
        },
      },
    });
    const level = generateLevel(1001, 1, 'band-6-8');
    const view = render(<RobotNewPicturesActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);

    // Switch to Find the slip mode.
    fireEvent.click(mustQuery(view.container, '[data-deeper-mode="make"]'));
    expect(view.container.querySelector('[data-deeper="find-the-slip"]')).not.toBeNull();
    expect(view.container.querySelector('[data-slip-index="0"]')).not.toBeNull();

    const first = generateRobotSlip(seedFromId(level.id));
    const wrongStep = first.puzzle.steps.find((s) => s.id !== first.puzzle.slipStepId);
    if (wrongStep === undefined) throw new Error('Expected a non-slip step');

    // A miss in slip mode must not count against the drawing round's difficulty tally.
    fireEvent.click(mustQuery(view.container, `[data-slip-step="${wrongStep.id}"]`));
    expect(fake.calls.some((call) => call.call === 'wrong')).toBe(false);

    // Spot and fix the slip.
    fireEvent.click(mustQuery(view.container, `[data-slip-step="${first.puzzle.slipStepId}"]`));
    fireEvent.click(mustQuery(view.container, `[data-slip-fix="${first.puzzle.correctFixId}"]`));
    expect(view.container.querySelector('[data-slip-fixed="true"]')).not.toBeNull();

    // Advance past the between-rounds pause and settle microtasks.
    await act(async () => {
      fake.scheduler.advance(BETWEEN_ROUNDS_MS + 100);
      await Promise.resolve();
      await Promise.resolve();
    });

    // Must stay on the slip tab, show the next slip, record practice, check session limit, and
    // never complete the drawing round.
    expect(view.container.querySelector('[data-deeper="find-the-slip"]')).not.toBeNull();
    expect(view.container.querySelector('[data-slip-index="1"]')).not.toBeNull();
    expect(view.container.querySelector('[data-slip-phase="find"]')).not.toBeNull();
    expect(fake.calls.some((call) => call.call === 'round-complete')).toBe(false);
    expect(fake.calls.some((call) => call.call === 'checkpoint')).toBe(true);
  });

  it('never ends the session from a fixed slip once the child is back at the drawing', async () => {
    const fake = createFakeKit({
      state: { value: emptyRobotWork(), loaded: true, update: () => undefined },
    });
    const level = generateLevel(1001, 1, 'band-6-8');
    const view = render(<RobotNewPicturesActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const press = (selector: string) => fireEvent.click(mustQuery(view.container, selector));
    const { puzzle } = generateRobotSlip(seedFromId(level.id));

    press('[data-deeper-mode="make"]');
    press(`[data-slip-step="${puzzle.slipStepId}"]`);
    press(`[data-slip-fix="${puzzle.correctFixId}"]`);
    press('[data-deeper-mode="play"]');
    await act(async () => {
      fake.scheduler.advance(BETWEEN_ROUNDS_MS + 100);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fake.calls.some((call) => call.call === 'checkpoint')).toBe(false);
  });

  it('describes robot slips accurately for sideways as well as opposite turns', () => {
    expect(strings.slipInstruction.text).not.toMatch(/the other way/i);
  });
});
