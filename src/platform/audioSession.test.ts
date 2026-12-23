import { describe, expect, it } from 'vitest';
import { playThroughSilentSwitch } from './audioSession.ts';

describe('playThroughSilentSwitch', () => {
  it('asks WebKit for the playback category, which a silenced iPhone still plays', () => {
    const audioSession = { type: 'auto' };
    playThroughSilentSwitch({ audioSession });
    expect(audioSession.type).toBe('playback');
  });

  it('does nothing where there is no audio session, or it cannot be set', () => {
    expect(() => playThroughSilentSwitch({})).not.toThrow();
    const locked = Object.freeze({ audioSession: Object.freeze({ type: 'auto' }) });
    expect(() => playThroughSilentSwitch(locked)).not.toThrow();
  });
});
