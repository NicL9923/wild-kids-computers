import { voicedRms } from './audioProcessing.ts';
import { analyze, median, medianBands, spectralDistance } from './spectrum.ts';

/**
 * The automated check on a held letter sound. A held sound is one steady consonant from start to
 * end: "ssss", never "suh". A vowel after it shows as a jump in level or a change of color, and
 * either one fails the clip. The generator refuses to write a clip that fails, and an end-to-end
 * test runs the same check on the committed clips.
 */

const HELD_LIMITS = Object.freeze({
  shortestMs: 450,
  longestMs: 1_000,
  quietestDb: -30,
  loudestDb: -16,
  /** A frame this far above the clip's middle level is a new sound, such as a vowel. */
  riseDb: 5,
  /** A frame this far below it, outside the fade at each end, breaks the hold. */
  dipDb: 7,
  /** How far a frame's color may stray from the clip's middle color. */
  colorDb: 7,
});

const HOP_MS = 20;
/** Frames this far below the loudest one are silence or the tail of the fade. */
const SILENT_BELOW_DB = 30;
/** A clip with no frame louder than this holds no sound at all. */
const NOTHING_DB = -80;
/** The fade in and fade out, where a level dip is expected. */
const FADE_IN_MS = 80;
const FADE_OUT_MS = 220;

/** Everything wrong with a held sound, in words. An empty list means it passes. */
export function heldSoundProblems(samples: Float32Array, sampleRate: number): string[] {
  const frames = analyze(samples, sampleRate, HOP_MS);
  const peak = Math.max(-120, ...frames.map((frame) => frame.db));
  const sounding = frames.map((frame) => frame.db > peak - SILENT_BELOW_DB);
  const first = sounding.indexOf(true);
  const last = sounding.lastIndexOf(true);
  if (peak < NOTHING_DB) return ['The clip is silent.'];

  const problems: string[] = [];
  const lengthMs = (last - first + 1) * HOP_MS;
  if (lengthMs < HELD_LIMITS.shortestMs || lengthMs > HELD_LIMITS.longestMs) {
    problems.push(
      `The sound lasts ${String(lengthMs)} ms; a held sound lasts ${String(HELD_LIMITS.shortestMs)} to ${String(HELD_LIMITS.longestMs)} ms.`,
    );
  }
  const loudness = 20 * Math.log10(voicedRms(samples, sampleRate) + 1e-12);
  if (loudness < HELD_LIMITS.quietestDb || loudness > HELD_LIMITS.loudestDb) {
    problems.push(
      `The sound is at ${loudness.toFixed(0)} dBFS; keep it between ${String(HELD_LIMITS.quietestDb)} and ${String(HELD_LIMITS.loudestDb)}.`,
    );
  }

  const sound = frames.slice(first, last + 1);
  const steadyFrom = Math.round(FADE_IN_MS / HOP_MS);
  const steadyTo = sound.length - Math.round(FADE_OUT_MS / HOP_MS);
  const steady = sound.slice(steadyFrom, Math.max(steadyFrom + 1, steadyTo));
  const level = median(steady.map((frame) => frame.db));
  const color = medianBands(steady);
  for (const [index, frame] of sound.entries()) {
    const at = `${String((first + index) * HOP_MS)} ms`;
    const inside = index >= steadyFrom && index < steadyTo;
    if (frame.db > level + HELD_LIMITS.riseDb) {
      problems.push(`The level jumps at ${at}, like a vowel after the sound.`);
    } else if (inside && frame.db < level - HELD_LIMITS.dipDb) {
      problems.push(`The sound breaks off at ${at}.`);
    } else if (frame.db > level - HELD_LIMITS.dipDb && spectralDistance(frame.bands, color) > HELD_LIMITS.colorDb) {
      problems.push(`The sound changes color at ${at}, like a vowel after the sound.`);
    } else {
      continue;
    }
    break;
  }
  return problems;
}
