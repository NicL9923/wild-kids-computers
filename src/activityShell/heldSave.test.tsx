// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQuitWorkRegistry, quitWork } from '../app/kiosk/quitWork.ts';
import { createManualScheduler } from '../core/activityKit/scheduler.ts';
import { createHeldSave, useSaveSoon } from './heldSave.ts';
import { SAVE_PAUSE_MS } from './timing.ts';

afterEach(cleanup);

function setUp() {
  const scheduler = createManualScheduler({ wall: 0 });
  const work = createQuitWorkRegistry();
  const saves: string[] = [];
  const held = createHeldSave<string>((change) => saves.push(change('')), scheduler, work);
  const release = held.hold();
  const saved = vi.fn<() => void>();
  return { scheduler, work, saves, held, release, saved };
}

describe('a save that waits for the child to pause', () => {
  it('saves once after the last change, with the value as it is then', () => {
    const { scheduler, saves, held, saved } = setUp();
    let text = 'a';
    held.saveSoon(() => text, saved);
    scheduler.advance(SAVE_PAUSE_MS - 1);
    text = 'ab';
    held.saveSoon(() => text, saved);
    scheduler.advance(SAVE_PAUSE_MS - 1);
    expect(saves).toEqual([]);
    text = 'abc';
    scheduler.advance(1);
    expect(saves).toEqual(['abc']);
    expect(saved).toHaveBeenCalledOnce();
  });

  it('is finished by a quit or app hide, and not saved again', async () => {
    const { scheduler, work, saves, held, saved } = setUp();
    expect(work.pending()).toBe(false);
    held.saveSoon(() => 'a', saved);
    expect(work.pending()).toBe(true);
    await expect(work.finish()).resolves.toBe(true);
    expect(saves).toEqual(['a']);
    expect(work.pending()).toBe(false);
    scheduler.advance(SAVE_PAUSE_MS);
    expect(saves).toEqual(['a']);
    expect(saved).not.toHaveBeenCalled();
  });

  it('is saved on release, which also lets the quit flow go', () => {
    const { work, saves, held, release } = setUp();
    held.saveSoon(() => 'a');
    release();
    expect(saves).toEqual(['a']);
    expect(work.pending()).toBe(false);
  });
});

describe('useSaveSoon', () => {
  it('holds the waiting save for the app to finish, and saves it on leaving', async () => {
    const saves: string[] = [];
    const update = (change: (current: string) => string) => void saves.push(change(''));
    const { result, unmount } = renderHook(() => useSaveSoon<string>(update));
    result.current(() => 'quit');
    await quitWork.finish();
    expect(saves).toEqual(['quit']);
    result.current(() => 'leave');
    unmount();
    expect(saves).toEqual(['quit', 'leave']);
    expect(quitWork.pending()).toBe(false);
  });
});
