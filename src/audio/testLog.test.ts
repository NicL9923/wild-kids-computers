import { describe, expect, it } from 'vitest';
import { createAudioEngine } from './audioEngine.ts';
import { CONTINUOUS } from './sfx/continuous.ts';
import { ONE_SHOTS } from './sfx/oneShots.ts';
import { AUDIO_LOG_GLOBAL, exposeAudioTestLog, SPEECH_SETTLED_GLOBAL } from './testLog.ts';

function engineWith(testLog: boolean) {
  return createAudioEngine({
    environment: {
      createContext: () => null,
      clipUrl: () => undefined,
      fetchClip: () => Promise.reject(new Error('No clips in this test.')),
      now: () => 0,
    },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog,
  });
}

describe('exposeAudioTestLog', () => {
  it('puts a live copy of the log on the target', () => {
    const engine = engineWith(true);
    const target = {};
    exposeAudioTestLog(engine, target);
    engine.play('tap');
    expect(Reflect.get(target, AUDIO_LOG_GLOBAL)).toEqual([{ kind: 'sfx', name: 'tap', at: 0 }]);
  });

  it('puts a wait for quiet on the target', async () => {
    const engine = engineWith(true);
    const target = {};
    exposeAudioTestLog(engine, target);
    const wait: unknown = Reflect.get(target, SPEECH_SETTLED_GLOBAL);
    if (typeof wait !== 'function') throw new Error('The wait is missing.');
    let quiet = false;
    engine.speechSettled = async () => {
      quiet = true;
    };
    await Reflect.apply(wait, undefined, []);
    expect(quiet).toBe(true);
  });

  it('refuses an engine that was not created with the log on', () => {
    expect(() => exposeAudioTestLog(engineWith(false), {})).toThrow(/testLog on/);
  });
});
