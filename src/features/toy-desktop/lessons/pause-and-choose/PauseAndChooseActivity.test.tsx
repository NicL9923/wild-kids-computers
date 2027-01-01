// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createKit, createTally } from '../../../../activityShell/kit.ts';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../../core/activityKit/scope.ts';
import { asContentBand, asLookBand, type Band } from '../../../../core/bands.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { screenKit } from '../harness/screenKit.ts';
import { generateLevel, TOY_CLIPS } from './level.ts';
import PauseAndChooseActivity, { FINISH_PAUSE_MS } from './PauseAndChooseActivity.tsx';
import { strings } from './strings.ts';

function clickEl(selector: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`Missing ${selector}`);
  fireEvent.click(el);
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function controllableKit(band: Band) {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  const events: string[] = [];
  let pending: ReturnType<typeof deferred> | null = null;
  let wrong = 0;

  const kit = createKit<never>({
    lookBand: asLookBand(band),
    contentBand: asContentBand(band),
    scope: createScope(scheduler),
    tally: createTally(),
    state: null,
    reducedMotion: false,
    pictures: {
      list: () => Promise.reject(new Error('no pictures')),
      read: () => Promise.reject(new Error('no pictures')),
    },
    onRoundComplete: () => {
      events.push('roundComplete');
    },
    onStepSolved: () => undefined,
    onCheckpoint: () => undefined,
    onHoldCheckpoint: () => () => undefined,
    host: {
      clock: { now: () => 0, monotonic: () => 0 },
      activityId: 'pause-and-choose',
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
      onFeedback: (kind, options) => {
        if (kind === 'wrong') wrong += 1;
        if (options.say !== undefined) events.push(`feedback:${options.say.id}`);
      },
    },
  });

  return {
    kit,
    scheduler,
    events,
    get wrong() {
      return wrong;
    },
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

describe('PauseAndChooseActivity', () => {
  afterEach(() => {
    cleanup();
  });

  it('draws the clip scene, switches pulls off in Settings, and completes the round', async () => {
    const level = generateLevel(7, 1, 'band-6-8');
    const { kit, heard, scheduler } = screenKit('pause-and-choose', {
      lookBand: 'band-6-8',
      contentBand: 'band-6-8',
    });
    render(<PauseAndChooseActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    expect(document.querySelector(`[data-clip-scene="${level.clip.id}"]`)).not.toBeNull();
    for (const pull of level.activePulls) {
      clickEl(`[data-pull="${pull}"]`);
    }
    await act(async () => {
      scheduler.advance(FINISH_PAUSE_MS);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.pac-stage')?.getAttribute('data-phase')).toBe('switch');

    clickEl('[data-action="open-settings"]');
    expect(document.querySelector('[data-testid="pac-settings"]')).not.toBeNull();

    for (const pull of level.activePulls) {
      clickEl(`[data-setting="${pull}"]`);
    }
    expect(document.querySelector('[data-testid="pac-calm-banner"]')).not.toBeNull();

    await act(async () => {
      scheduler.advance(FINISH_PAUSE_MS + 100);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(heard.rounds).toBe(1);
  });

  it('lets the last pull reason finish before switching phase and blocks extra taps while waiting', async () => {
    const base = generateLevel(7, 1, 'band-6-8');
    const level = { ...base, activePulls: ['autoplay'] as const, askReflect: true };
    const ctrl = controllableKit('band-6-8');
    render(<PauseAndChooseActivity level={level} band={asLookBand('band-6-8')} kit={ctrl.kit} />);

    // Clear initial instruction event.
    ctrl.events.length = 0;

    clickEl('[data-pull="autoplay"]');
    expect(document.querySelector('.pac-stage')?.getAttribute('data-phase')).toBe('spot');
    expect(ctrl.events).toEqual([`speak:${strings.whyAutoplay.id}`]);

    // Extra taps on helpful controls or Settings while waiting are ignored.
    clickEl('[data-helpful="pause"]');
    clickEl('[data-action="open-settings"]');
    expect(ctrl.wrong).toBe(0);
    expect(document.querySelector('[data-testid="pac-settings"]')).toBeNull();

    // Even after the minimum pause passes, phase waits until the reason clip resolves.
    await act(async () => {
      ctrl.scheduler.advance(FINISH_PAUSE_MS + 500);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.pac-stage')?.getAttribute('data-phase')).toBe('spot');

    await act(async () => {
      await ctrl.resolveSpeech();
    });
    expect(document.querySelector('.pac-stage')?.getAttribute('data-phase')).toBe('switch');
    expect(ctrl.events).toContain(`instruction:${strings.switchInstruction.id}`);

    // Turning off the last pull waits for calmBanner before moving to reflect.
    clickEl('[data-action="open-settings"]');
    ctrl.events.length = 0;
    clickEl('[data-setting="autoplay"]');
    expect(document.querySelector('.pac-stage')?.getAttribute('data-phase')).toBe('switch');
    expect(ctrl.events).toEqual([`speak:${strings.calmBanner.id}`]);

    await act(async () => {
      ctrl.scheduler.advance(FINISH_PAUSE_MS + 500);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelector('.pac-stage')?.getAttribute('data-phase')).toBe('switch');

    await act(async () => {
      await ctrl.resolveSpeech();
    });
    expect(document.querySelector('.pac-stage')?.getAttribute('data-phase')).toBe('reflect');
    expect(ctrl.events).toContain(`instruction:${strings.reflectInstruction.id}`);
  });

  it('renders a distinct drawn scene for every toy clip', () => {
    for (const clip of TOY_CLIPS) {
      const base = generateLevel(1, 2, 'band-9-12');
      const level = { ...base, clip };
      const { kit } = screenKit('pause-and-choose', {
        lookBand: 'band-9-12',
        contentBand: 'band-9-12',
      });
      render(<PauseAndChooseActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);
      const scene = document.querySelector(`[data-clip-scene="${clip.id}"]`);
      expect(scene).not.toBeNull();
      expect(scene?.children.length).toBeGreaterThan(2);
      cleanup();
    }
  });
});
