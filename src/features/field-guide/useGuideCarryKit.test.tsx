// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SfxName } from '../../audio/sfx/sfxNames.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { useGuideCarryKit } from './useGuideCarryKit.ts';

describe('useGuideCarryKit', () => {
  it('exposes scope, sound, speech, and idempotent checkpoint holds', () => {
    const speak = vi.fn<(handle: SpokenHandle) => void>();
    const speakLabel = vi.fn<(handle: SpokenHandle) => void>();
    const play = vi.fn<(name: SfxName) => void>();
    const { result } = renderHook(() => useGuideCarryKit({ speak, speakLabel, play }));

    expect(result.current.held).toBe(false);
    result.current.play('pick-up');
    expect(play).toHaveBeenCalledWith('pick-up');

    let releaseFirst: (() => void) | undefined;
    let releaseSecond: (() => void) | undefined;
    act(() => {
      releaseFirst = result.current.holdCheckpoint();
      releaseSecond = result.current.holdCheckpoint();
    });
    expect(result.current.held).toBe(true);

    // Releasing the same hold twice only decrements once.
    act(() => {
      releaseFirst?.();
      releaseFirst?.();
    });
    expect(result.current.held).toBe(true);

    act(() => {
      releaseSecond?.();
    });
    expect(result.current.held).toBe(false);
  });
});
