/**
 * Draws a short, steady stretch of one consonant out into a held sound, the way a teacher says
 * "mmmm". It overlaps 40 ms grains of the stretch. A voiced sound keeps its pitch because each
 * grain is the one that best continues the last. Hiss has no pitch, so its grains are picked at
 * random, which avoids the buzz of a repeated loop.
 */

const GRAIN_MS = 40;
const ATTACK_MS = 60;
const RELEASE_MS = 200;

export interface SustainOptions {
  readonly sampleRate: number;
  /** The length of the held sound. */
  readonly lengthMs: number;
  /** True for a sound with a pitch, such as m or z; false for hiss, such as s. */
  readonly voiced: boolean;
  /** How long it takes to reach full level, 60 ms by default. */
  readonly attackMs?: number;
}

/** A small seeded generator, so one stretch always makes the same clip. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function rms(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

/** Where the grain that best continues `wanted` starts. */
function bestMatch(source: Float32Array, wanted: Float32Array, lastStart: number): number {
  let best = 0;
  let bestScore = -Infinity;
  for (let start = 0; start <= lastStart; start += 1) {
    let product = 0;
    let energy = 0;
    for (let index = 0; index < wanted.length; index += 2) {
      const sample = source[start + index] ?? 0;
      product += sample * (wanted[index] ?? 0);
      energy += sample * sample;
    }
    const score = energy > 0 ? product / Math.sqrt(energy) : -Infinity;
    if (score > bestScore) {
      bestScore = score;
      best = start;
    }
  }
  return best;
}

export function sustain(stretch: Float32Array, options: SustainOptions): Float32Array {
  const grain = Math.round((GRAIN_MS / 1000) * options.sampleRate);
  const hop = grain / 2;
  if (stretch.length < grain * 2) {
    throw new Error(`A held sound needs at least ${String(GRAIN_MS * 2)} ms of steady sound to draw out.`);
  }
  const length = Math.round((options.lengthMs / 1000) * options.sampleRate);
  const lastStart = stretch.length - grain;
  const out = new Float32Array(length + grain);
  const level = rms(stretch);
  const random = randomFrom(1);
  // Two half-overlapped grains must add to one: in amplitude when they are in step, and in power
  // when they are unrelated noise.
  const window = Float32Array.from({ length: grain }, (_, index) => {
    const amplitude = 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / grain);
    return options.voiced ? amplitude : Math.sqrt(amplitude);
  });

  let start = 0;
  for (let at = 0; at < length; at += hop) {
    if (at > 0) {
      const continuation = start + hop;
      if (!options.voiced) start = Math.floor(random() * (lastStart + 1));
      else if (continuation <= lastStart) start = continuation;
      else start = bestMatch(stretch, stretch.subarray(continuation, continuation + hop), lastStart - hop);
    }
    const piece = stretch.subarray(start, start + grain);
    const gain = level / Math.max(1e-6, rms(piece));
    for (let index = 0; index < grain; index += 1) {
      out[at + index] = (out[at + index] ?? 0) + (piece[index] ?? 0) * (window[index] ?? 0) * gain;
    }
  }

  const held = out.slice(0, length);
  const attack = Math.round(((options.attackMs ?? ATTACK_MS) / 1000) * options.sampleRate);
  const release = Math.round((RELEASE_MS / 1000) * options.sampleRate);
  for (let index = 0; index < attack; index += 1) {
    held[index] = (held[index] ?? 0) * Math.sin((Math.PI / 2) * (index / attack)) ** 2;
  }
  for (let index = 0; index < release; index += 1) {
    const at = length - 1 - index;
    held[at] = (held[at] ?? 0) * Math.sin((Math.PI / 2) * (index / release)) ** 2;
  }
  return held;
}
