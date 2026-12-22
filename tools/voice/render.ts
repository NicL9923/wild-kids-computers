import { cutAfterLead, DEFAULT_PROCESS_OPTIONS, finishSound, processSpeech } from './audioProcessing.ts';
import type { Synthesizer } from './kokoro.ts';
import { HELD_MS, LETTER_RECIPES, type LetterRecipe, type Stretch } from './letterSounds.ts';
import { sustain } from './sustain.ts';

/**
 * Turns one spoken string into the samples of its clip: synthesis, the cut after the lead-in, the
 * letter-sound recipe when the string has one, and loudness. The generator and the audit share it,
 * so both make the same clip.
 */

export interface RenderedClip {
  readonly samples: Float32Array;
  readonly sampleRate: number;
}

export interface ClipRequest {
  readonly speech: string;
  readonly ids: readonly string[];
}

/** The recipe of the first id that has one. Letters that sound alike, such as c and k, agree. */
export function recipeFor(ids: readonly string[]): LetterRecipe | undefined {
  return ids.map((id) => LETTER_RECIPES[id]).find((recipe) => recipe !== undefined);
}

const RATE = DEFAULT_PROCESS_OPTIONS.sampleRate;
/** The held part of an x, after the k. */
const X_HISS_MS = 320;

function toSamples(ms: number): number {
  return Math.round((ms / 1000) * RATE);
}

/** The stretch of a longer speech that holds the consonant. */
async function stretchOf(stretch: Stretch, synthesizer: Synthesizer): Promise<Float32Array> {
  const { samples } = await synthesizer.synthesize(stretch.source, undefined, stretch.speed);
  const spoken = cutAfterLead(samples);
  const end = toSamples(stretch.toMs);
  if (spoken.length < end) throw new Error(`"${stretch.source}" is too short for its ${String(stretch.toMs)} ms span.`);
  return spoken.slice(toSamples(stretch.fromMs), end);
}

async function held(stretch: Stretch, synthesizer: Synthesizer, lengthMs = HELD_MS, attackMs?: number) {
  return sustain(await stretchOf(stretch, synthesizer), {
    sampleRate: RATE,
    lengthMs,
    voiced: stretch.voiced,
    ...(attackMs === undefined ? {} : { attackMs }),
  });
}

function rms(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

/**
 * Cuts a spoken stop or glide `keepMs` after its vowel begins, so "buh" says little more than
 * "b". The vowel begins at the first 10 ms within 6 dB of the loudest one.
 */
export function clipVowel(samples: Float32Array, keepMs: number): Float32Array {
  const frame = toSamples(10);
  const levels: number[] = [];
  for (let start = 0; start < samples.length; start += frame) levels.push(rms(samples.subarray(start, start + frame)));
  const loud = Math.max(0, ...levels) / 2;
  const onset = levels.findIndex((level) => level >= loud);
  const end = Math.min(samples.length, onset * frame + toSamples(keepMs));
  const clipped = samples.slice(0, end);
  const fade = Math.min(toSamples(40), clipped.length);
  for (let index = 0; index < fade; index += 1) {
    const at = clipped.length - 1 - index;
    clipped[at] = (clipped[at] ?? 0) * (index / fade);
  }
  return clipped;
}

export async function renderClip(
  request: ClipRequest,
  synthesizer: Synthesizer,
  leadIn: string | undefined,
): Promise<RenderedClip> {
  const recipe = recipeFor(request.ids);
  if (recipe === undefined || recipe.kind === 'clipped') {
    const { samples, sampleRate } = await synthesizer.synthesize(request.speech, leadIn);
    const spoken = cutAfterLead(samples);
    const said = recipe === undefined ? spoken : clipVowel(spoken, recipe.keepMs);
    return { samples: processSpeech(said, DEFAULT_PROCESS_OPTIONS), sampleRate };
  }

  let sound: Float32Array;
  if (recipe.kind === 'held') sound = await held(recipe.stretch, synthesizer);
  else if (recipe.kind === 'buzz') {
    const hiss = await held(recipe.hiss, synthesizer);
    const hum = await held(recipe.hum, synthesizer);
    const gain = (rms(hiss) / rms(hum)) * 10 ** (recipe.humDb / 20);
    sound = hiss.map((sample, index) => sample + (hum[index] ?? 0) * gain);
  } else {
    const burst = await stretchOf(recipe.burst, synthesizer);
    const hiss = await held(recipe.hiss, synthesizer, X_HISS_MS, 10);
    // The burst keeps its own level against the hiss, which the loudness step then sets together.
    const gain = rms(hiss) / Math.max(1e-6, rms(burst));
    sound = new Float32Array(burst.length + hiss.length);
    sound.set(
      burst.map((sample) => sample * gain),
      0,
    );
    sound.set(hiss, burst.length);
  }
  return { samples: finishSound(sound, { ...DEFAULT_PROCESS_OPTIONS, targetRmsDb: recipe.levelDb }), sampleRate: RATE };
}
