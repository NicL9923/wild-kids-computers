// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { generateLevel } from './level.ts';
import PlantFairTestActivity, { PHASE_PAUSE_MS } from './PlantFairTestActivity.tsx';
import { runScenarioById } from './scenarios.ts';
import { strings } from './strings.ts';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function makeKit() {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  const events: string[] = [];
  let pending: ReturnType<typeof deferred> | null = null;

  const kit = createKit<never>({
    lookBand: asLookBand('band-6-8'),
    contentBand: asContentBand('band-6-8'),
    scope: createScope(scheduler),
    tally: createTally(),
    state: null,
    reducedMotion: false,
    pictures: {
      list: () => Promise.reject(new Error('no pictures')),
      read: () => Promise.reject(new Error('no pictures')),
    },
    onRoundComplete: () => undefined,
    onStepSolved: () => undefined,
    onCheckpoint: () => undefined,
    onHoldCheckpoint: () => () => undefined,
    host: {
      clock: { now: () => 0, monotonic: () => 0 },
      activityId: 'plant-fair-test',
      audio: {
        speak: (handle: SpokenHandle) => {
          events.push(`speak:${handle.id}`);
          pending = deferred();
          return pending.promise;
        },
        speakSequence: (handles: readonly SpokenHandle[]) => {
          events.push(`seq:${handles.map((h) => h.id).join(',')}`);
          pending = deferred();
          return pending.promise;
        },
        speakLabel: () => Promise.resolve(),
        cancelSpeech: () => undefined,
        play: () => undefined,
        startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
        speechSettled: () => pending?.promise ?? Promise.resolve(),
      },
      onInstruction: (handles, speak) => {
        if (speak) events.push(`instruction:${handles.map((h) => h.id).join(',')}`);
      },
      onFeedback: () => undefined,
    },
  });

  return {
    kit,
    scheduler,
    events,
    resolveSpeech: async () => {
      const current = pending;
      pending = null;
      current?.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    },
  };
}

describe('PlantFairTestActivity speech transitions', () => {
  afterEach(cleanup);

  it('waits for fairSetupOk and predictionHeard to finish before advancing phase and blocks extra taps', async () => {
    const level = generateLevel(42, 1, 'band-6-8');
    if (level.mode !== 'run') throw new Error('Expected run mode at difficulty 1');
    const scenario = runScenarioById(level.scenarioId);
    const ctrl = makeKit();

    render(<PlantFairTestActivity level={level} band={asLookBand('band-6-8')} kit={ctrl.kit} />);

    // Make Plant B a fair test by toggling only scenario.testVar (if needed) and matching others to Plant A.
    for (const variable of level.variables) {
      const want = variable === scenario.testVar ? !level.plantA[variable] : level.plantA[variable];
      if (level.initialB[variable] !== want) {
        const btn = document.querySelector<HTMLElement>(`[data-toggle="${variable}"]`);
        if (btn === null) throw new Error(`Missing toggle ${variable}`);
        fireEvent.click(btn);
        await act(async () => {
          await ctrl.resolveSpeech();
        });
      }
    }

    ctrl.events.length = 0;
    const runBtn = document.querySelector<HTMLElement>('[data-action="run-test"]');
    if (runBtn === null) throw new Error('Missing run-test button');
    fireEvent.click(runBtn);

    expect(document.querySelector('.pft-stage')?.getAttribute('data-phase')).toBe('setup');
    expect(ctrl.events).toEqual([`speak:${strings.fairSetupOk.id}`]);

    // Extra click on run-test while waiting does nothing.
    fireEvent.click(runBtn);
    expect(ctrl.events).toEqual([`speak:${strings.fairSetupOk.id}`]);

    await act(async () => {
      ctrl.scheduler.advance(PHASE_PAUSE_MS + 500);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.pft-stage')?.getAttribute('data-phase')).toBe('setup');

    await act(async () => {
      await ctrl.resolveSpeech();
    });
    expect(document.querySelector('.pft-stage')?.getAttribute('data-phase')).toBe('predict');
    expect(ctrl.events).toContain(`instruction:${strings.predictInstruction.id}`);

    // Now pick a prediction and confirm predictionHeard finishes before concludeInstruction.
    ctrl.events.length = 0;
    const predBtn = document.querySelector<HTMLElement>('[data-predict="a-taller"]');
    if (predBtn === null) throw new Error('Missing prediction button');
    fireEvent.click(predBtn);

    expect(document.querySelector('.pft-stage')?.getAttribute('data-phase')).toBe('predict');
    expect(ctrl.events).toEqual([`speak:${strings.predictionHeard.id}`]);

    // Second prediction tap while waiting is ignored.
    const predBtn2 = document.querySelector<HTMLElement>('[data-predict="b-taller"]');
    if (predBtn2 !== null) fireEvent.click(predBtn2);
    expect(ctrl.events).toEqual([`speak:${strings.predictionHeard.id}`]);

    await act(async () => {
      ctrl.scheduler.advance(PHASE_PAUSE_MS + 500);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.pft-stage')?.getAttribute('data-phase')).toBe('predict');

    await act(async () => {
      await ctrl.resolveSpeech();
    });
    expect(document.querySelector('.pft-stage')?.getAttribute('data-phase')).toBe('conclude');
    expect(ctrl.events).toContain(`instruction:${strings.concludeInstruction.id}`);
  });
});
