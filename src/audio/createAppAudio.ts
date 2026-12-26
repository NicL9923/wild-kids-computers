import type { Locale } from '../core/strings/locale.ts';
import { voiceClipUrl } from '../registry/voiceClips.ts';
import { resolveNonEnglishClipUrl } from './clipRegistry.ts';
import { createAudioEngine, type AudioEngine, type AudioEnvironment, type VolumeSettings } from './audioEngine.ts';
import { CONTINUOUS } from './sfx/continuous.ts';
import { ONE_SHOTS } from './sfx/oneShots.ts';

function clipUrlFor(clip: string, locale: Locale = 'en'): string | undefined {
  return locale === 'en' ? voiceClipUrl(clip) : resolveNonEnglishClipUrl(locale, clip);
}

/** The real environment: Web Audio, the bundled clips, and fetch from the app's own origin. */
export const browserAudioEnvironment: AudioEnvironment = {
  createContext: () => (typeof AudioContext === 'function' ? new AudioContext({ latencyHint: 'interactive' }) : null),
  clipUrl: clipUrlFor,
  fetchClip: async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Clip ${url} answered ${String(response.status)}.`);
    return response.arrayBuffer();
  },
  now: () => performance.now(),
  // A phone call or sleep can leave the device suspended, and iOS only lets a touch or key resume
  // it, so both returning to the app and the next touch try.
  onWake: (listener) => {
    const stop = new AbortController();
    const options = { capture: true, passive: true, signal: stop.signal };
    const wake = (): void => {
      if (document.visibilityState === 'visible') listener();
    };
    document.addEventListener('visibilitychange', wake, options);
    for (const type of ['pageshow', 'focus', 'pointerdown', 'keydown']) window.addEventListener(type, wake, options);
    return () => stop.abort();
  },
};

export interface AppAudioOptions {
  /** True only when the bridge info says the app runs under test. Turns on the test log. */
  readonly underTest: boolean;
  readonly volume?: VolumeSettings;
}

/** The app's one audio engine. Create it once at startup and share it through AudioProvider. */
export function createAppAudio(options: AppAudioOptions): AudioEngine {
  return createAudioEngine({
    environment: browserAudioEnvironment,
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: options.underTest,
    volume: options.volume,
  });
}
