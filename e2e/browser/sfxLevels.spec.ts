import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { build } from 'vite';

/**
 * How loud each synthesized effect is next to speech, both as the app plays them by default. The
 * effects are rendered by the browser's own Web Audio, so filters and oscillators are the real
 * ones. Loudness is BS.1770 momentary loudness, which weighs a sound as an ear does.
 */

const RATE = 48_000;
/** The default volume of effects and of speech. */
const EFFECTS_VOLUME = 0.6;
/** An effect stays at least this far under speech, so it never covers an instruction. */
const UNDER_SPEECH_DB = 8;
/** An effect further under speech than this is lost on a laptop or tablet speaker. */
const AUDIBLE_DB = 27;
/** Committed clips measured for the level of speech. */
const SPEECH_SAMPLE = 40;

/** K-weighting at 48 kHz: the two biquads of ITU-R BS.1770, as feedforward then feedback. */
const K_WEIGHTING = [
  [
    [1.535_124_859_586_97, -2.691_696_189_406_38, 1.198_392_810_852_85],
    [-1.690_659_293_182_41, 0.732_480_774_215_85],
  ],
  [
    [1, -2, 1],
    [-1.990_047_454_833_98, 0.990_072_250_366_21],
  ],
] as const;

/** The loudest 400 ms of a sound, in LUFS. A shorter sound is measured with silence after it. */
function loudness(samples: readonly number[]): number {
  const window = RATE * 0.4;
  let filtered = [...samples, ...Array<number>(Math.max(0, window - samples.length)).fill(0)];
  for (const [[b0, b1, b2], [a1, a2]] of K_WEIGHTING) {
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    filtered = filtered.map((x) => {
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      [x2, x1, y2, y1] = [x1, x, y1, y];
      return y;
    });
  }
  let loudest = 0;
  for (let start = 0; start + window <= filtered.length; start += RATE / 100) {
    let energy = 0;
    for (let at = start; at < start + window; at += 1) energy += (filtered[at] ?? 0) ** 2;
    loudest = Math.max(loudest, energy / window);
  }
  return -0.691 + 10 * Math.log10(loudest);
}

async function speechLoudness(page: Page): Promise<number> {
  const directory = path.resolve('assets/voice/en');
  const clips = (await readdir(directory)).filter((file) => file.endsWith('.ogg')).toSorted();
  const step = Math.floor(clips.length / SPEECH_SAMPLE);
  const levels: number[] = [];
  for (let index = 0; index < SPEECH_SAMPLE; index += 1) {
    const bytes = await readFile(path.join(directory, clips[index * step] ?? ''));
    const samples = await page.evaluate(
      async ({ data, rate }) => {
        const encoded = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
        const audio = await new OfflineAudioContext(1, 1, rate).decodeAudioData(encoded.buffer);
        return Array.from(audio.getChannelData(0));
      },
      { data: bytes.toString('base64'), rate: RATE },
    );
    levels.push(loudness(samples));
  }
  return levels.toSorted((a, b) => a - b)[Math.floor(levels.length / 2)] ?? 0;
}

/** The effect recipes as one script, so a blank page can run them. */
async function effectsScript(): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      lib: { entry: path.resolve('src/audio/sfx/oneShots.ts'), formats: ['iife'], name: 'wkcSfx' },
    },
  });
  const [bundle] = Array.isArray(result) ? result : [result];
  if (bundle === undefined || !('output' in bundle)) throw new Error('Vite built no bundle.');
  return bundle.output[0].code;
}

test('every effect is heard next to speech and stays well under it', async ({ page }) => {
  await page.addScriptTag({ content: await effectsScript() });
  const rendered = await page.evaluate(
    async ({ rate, volume }) => {
      const bundle: unknown = Reflect.get(window, 'wkcSfx');
      const recipes: unknown = typeof bundle === 'object' && bundle !== null && Reflect.get(bundle, 'ONE_SHOTS');
      if (typeof recipes !== 'object' || recipes === null) throw new Error('The effect recipes did not load.');
      const out: [string, number[]][] = [];
      for (const name of Object.keys(recipes)) {
        const play: unknown = Reflect.get(recipes, name);
        const context = new OfflineAudioContext(1, rate, rate);
        const gain = context.createGain();
        gain.gain.value = volume;
        gain.connect(context.destination);
        if (typeof play !== 'function') throw new Error(`${name} is not a recipe.`);
        Reflect.apply(play, undefined, [context, gain]);
        out.push([name, Array.from((await context.startRendering()).getChannelData(0))]);
      }
      return out;
    },
    { rate: RATE, volume: EFFECTS_VOLUME },
  );
  const speech = await speechLoudness(page);

  const levels = rendered.map(([name, samples]) => ({ name, underSpeech: speech - loudness(samples) }));
  expect(levels.length).toBeGreaterThan(0);
  expect(levels.filter((level) => !(level.underSpeech >= UNDER_SPEECH_DB))).toEqual([]);
  expect(levels.filter((level) => !(level.underSpeech <= AUDIBLE_DB))).toEqual([]);
});
