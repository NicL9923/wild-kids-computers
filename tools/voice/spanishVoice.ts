import { DEFAULT_PROCESS_OPTIONS, processSpeech } from './audioProcessing.ts';
import { loadTimedKokoro, phonemizeSpanish, synthesisInput } from './kokoro.ts';

/**
 * Makes the Spanish clips. Kokoro garbles the edges of a lone short word: two recognizers heard
 * "hombre" as "sombre" and "once" as "bonse", whatever the lead-in, speed, or style. Said in the
 * middle of a longer line the same word is clean, so a short speech is said between other words
 * and cut out where the model says it starts and ends.
 */

/** The phonemes said around a speech. */
export interface Frame {
  readonly before: string;
  readonly after: string;
  /** A slower take of the same words, when the usual one is not clear. */
  readonly speed?: number;
}

/**
 * The frames to try, best first. The word before ends in a vowel, so no consonant runs into the
 * speech. A word after that starts with a stop leaves a silence to cut in, as the mouth closes.
 */
const FRAMES: readonly Frame[] = [
  { before: 'ˈesta ˈes la lˈetɾa ', after: ', la lˈetɾa, la lˈetɾa.' },
  { before: 'la lˈetɾa, la lˈetɾa, la lˈetɾa. ', after: '. la lˈetɾa, la lˈetɾa, la lˈetɾa.' },
  { before: 'ˈesta ˈes la lˈetɾa ', after: ', la lˈetɾa, la lˈetɾa.', speed: 0.7 },
  { before: 'la lˈetɾa, la lˈetɾa, la lˈetɾa. ', after: '. la lˈetɾa, la lˈetɾa, la lˈetɾa.', speed: 0.7 },
  { before: 'sˈopa, sˈopa, sˈopa. ', after: '. pˈaɾa, pˈaɾa, pˈaɾa.' },
  { before: 'mˈiɾa, mˈiɾa, mˈiɾa, ', after: ', pˈaɾa, pˈaɾa, pˈaɾa.' },
  { before: 'mˈiɾa, mˈiɾa, mˈiɾa. ', after: '. mˈiɾa, mˈiɾa, mˈiɾa.' },
  { before: 'mˈiɾa, mˈiɾa, mˈiɾa. ', after: '. pˈaɾa, pˈaɾa, pˈaɾa.' },
  { before: 'sˈopa, sˈopa, sˈopa. ', after: '. mˈiɾa, mˈiɾa, mˈiɾa.' },
  { before: 'sˈopa, sˈopa, sˈopa. ', after: '. pˈaɾa, pˈaɾa, pˈaɾa.', speed: 0.8 },
  { before: 'aˈoɾa, aˈoɾa, aˈoɾa. ', after: '. pˈaɾa, pˈaɾa, pˈaɾa.' },
  { before: 'sˈopa, sˈopa, sˈopa, sˈopa, sˈopa. ', after: '. kˈopa, kˈopa, kˈopa, kˈopa, kˈopa.' },
  { before: 'la pˈapa, la pˈapa, la pˈapa, ', after: ', la pˈapa, la pˈapa, la pˈapa.' },
];

/** A longer speech has clean edges of its own. */
const SHORT_WORDS = 3;

/** How to say a speech, best first. `null` says it on its own. */
export function spanishTakes(speech: string): readonly (Frame | null)[] {
  return speech.trim().split(/\s+/u).length <= SHORT_WORDS ? [...FRAMES, null] : [null, ...FRAMES];
}

/** How far a cut may move from where the model puts it, to find the quietest moment. */
const REACH_MS = 25;
const QUIET_WINDOW_MS = 10;
/** Long enough that no click or start of the next word is left at the cut. */
const CUT_FADE_MS = 60;

/** The middle of the quietest stretch between two samples, and of equal ones the most central. */
function quietest(samples: Float32Array, from: number, to: number, window: number): number {
  const first = Math.max(0, from);
  const middle = (first + Math.min(samples.length, to)) / 2;
  let best = first;
  let lowest = Infinity;
  for (let start = first; start + window <= Math.min(samples.length, to); start += Math.ceil(window / 4)) {
    let energy = 0;
    for (const sample of samples.subarray(start, start + window)) energy += sample * sample;
    const center = start + Math.floor(window / 2);
    if (energy < lowest || (energy === lowest && Math.abs(center - middle) < Math.abs(best - middle))) {
      lowest = energy;
      best = center;
    }
  }
  return best;
}

export interface Span {
  /** The first token of the speech, and the first one after it. */
  readonly start: number;
  readonly end: number;
}

/**
 * Cuts the speech out of a longer line. `frames` is how many equal steps of the audio each token
 * lasts. The two tokens on each side of the speech are the mark and the space between it and the
 * next word, and the cut goes to the quietest moment there.
 */
export function cutSpan(
  samples: Float32Array,
  frames: readonly number[],
  span: Span,
  sampleRate: number,
): Float32Array {
  const total = frames.reduce((sum, count) => sum + count, 0);
  const at = (token: number) =>
    Math.round((frames.slice(0, Math.max(0, token)).reduce((sum, count) => sum + count, 0) / total) * samples.length);
  const toSamples = (ms: number) => Math.round((ms / 1000) * sampleRate);
  const reach = toSamples(REACH_MS);
  const window = toSamples(QUIET_WINDOW_MS);
  const from = quietest(samples, at(span.start - 2) - reach, at(span.start) + reach, window);
  const to = quietest(samples, at(span.end) - reach, at(span.end + 2) + reach, window);
  if (to <= from) throw new Error('The speech has no length between its cuts.');
  const cut = samples.slice(from, to);
  const fade = Math.min(toSamples(CUT_FADE_MS), cut.length);
  for (let index = 0; index < fade; index += 1) {
    const last = cut.length - 1 - index;
    cut[last] = (cut[last] ?? 0) * (index / fade);
  }
  return cut;
}

export interface SpanishVoice {
  /** The finished samples of a clip. */
  say(speech: string, take: Frame | null): Promise<{ samples: Float32Array; sampleRate: number }>;
}

export async function loadSpanishVoice(profile: { voice: string; speed: number }): Promise<SpanishVoice> {
  const kokoro = await loadTimedKokoro(profile);
  const { sampleRate } = kokoro;
  return {
    async say(speech, take) {
      const said = await synthesisInput(speech, phonemizeSpanish, '', 'es');
      const finish = (samples: Float32Array) => ({
        samples: processSpeech(samples, { ...DEFAULT_PROCESS_OPTIONS, sampleRate }),
        sampleRate,
      });
      if (take === null) return finish((await kokoro.generate(kokoro.tokens(said))).samples);
      // The frame brings its own mark, except after a question or an exclamation.
      const body = kokoro.tokens(said.replace(/\.$/u, ''));
      const after = kokoro.tokens(/[!?]$/u.test(said) ? take.after.replace(/^[.,]/u, '') : take.after);
      const before = kokoro.tokens(take.before);
      const { samples, frames } = await kokoro.generate([...before, ...body, ...after], take.speed);
      // The model puts a token of its own before the first one.
      const start = 1 + before.length;
      return finish(cutSpan(samples, frames, { start, end: start + body.length }, sampleRate));
    },
  };
}
