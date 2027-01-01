import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { sayable } from './sayable.ts';

const runFile = promisify(execFile);

/**
 * The Kokoro-82M v1.0 speech model through kokoro-js, on the CPU.
 *
 * kokoro-js and its model runtime live only in tools/voice/node_modules. The imports below use a
 * variable specifier so the app's type check and dependency checks never resolve them; the small
 * interfaces here describe the part of the API the generator uses.
 */

/** Where every run on this machine caches downloaded models, so later runs reuse them. */
const MODEL_CACHE_DIR = path.join(os.homedir(), '.cache', 'wkc', 'transformers');

/**
 * CPU threads for the speech model and the recognizers, so other work keeps running.
 * `WKC_VOICE_THREADS` lowers it. The threads wait for each other, so on a busy machine 4 are
 * faster than 12, and several `--shard` runs with 4 each are faster still.
 */
export const MODEL_THREADS = Math.min(Number(process.env.WKC_VOICE_THREADS) || 12, os.availableParallelism());

const MODEL_REPOSITORIES: Readonly<Record<string, string>> = {
  'kokoro-82m-v1.0': 'onnx-community/Kokoro-82M-v1.0-ONNX',
};

/** The same model, exported so that it also says how long each phoneme lasts. */
const TIMED_MODEL = {
  repository: 'onnx-community/Kokoro-82M-v1.0-ONNX-timestamped',
  revision: 'dd4401a9add81ac692d20e240d22ec9dda82cc29',
};
const SAMPLE_RATE = 24_000;
/** One voice file holds a style of this many numbers for each length of input. */
const STYLE_SIZE = 256;
const LONGEST_STYLE = 509;

interface RawAudioLike {
  readonly audio: Float32Array;
  readonly sampling_rate: number;
}

interface KokoroLike {
  generate_from_ids(ids: unknown, options: { voice: string; speed: number }): Promise<RawAudioLike>;
  tokenizer(text: string, options: { truncation: boolean }): { input_ids: unknown };
}

interface KokoroModule {
  KokoroTTS: new (model: unknown, tokenizer: unknown) => KokoroLike;
}

interface PhonemizerModule {
  phonemize(text: string, language: string): Promise<string[]>;
}

function isPhonemizer(value: unknown): value is PhonemizerModule {
  return typeof value === 'object' && value !== null && 'phonemize' in value && typeof value.phonemize === 'function';
}

interface PretrainedLoader {
  from_pretrained(repository: string, options?: object): Promise<unknown>;
}

interface TransformersModule {
  env: { cacheDir: string };
  StyleTextToSpeech2Model: PretrainedLoader;
  AutoTokenizer: PretrainedLoader;
}

function isLoader(value: unknown): value is PretrainedLoader {
  return typeof value === 'function' && 'from_pretrained' in value && typeof value.from_pretrained === 'function';
}

function isTransformers(value: unknown): value is TransformersModule {
  return (
    typeof value === 'object' &&
    value !== null &&
    'env' in value &&
    typeof value.env === 'object' &&
    value.env !== null &&
    'StyleTextToSpeech2Model' in value &&
    isLoader(value.StyleTextToSpeech2Model) &&
    'AutoTokenizer' in value &&
    isLoader(value.AutoTokenizer)
  );
}

function isKokoro(value: unknown): value is KokoroModule {
  return typeof value === 'object' && value !== null && 'KokoroTTS' in value && typeof value.KokoroTTS === 'function';
}

export interface Synthesizer {
  /** Mono PCM samples and their rate, still starting with the lead-in. */
  synthesize(speech: string, leadIn?: string, speed?: number): Promise<{ samples: Float32Array; sampleRate: number }>;
}

/**
 * A speech text wrapped in slashes, such as `/bə/`, is read as Kokoro phonemes and skips the
 * text-to-phoneme step. Letter sounds use it, because a word like "buh" is spelled for a reader,
 * not for the phonemizer.
 */
export function phonemesOf(speech: string): string | undefined {
  const match = /^\/(.+)\/$/u.exec(speech.trim());
  return match?.[1];
}

/**
 * Said before every clip and cut off afterwards by cutAfterLead. See there for why. Before a word,
 * a question gave the longest and steadiest pause of the leads tried: at least 210 ms in every
 * test clip. Before a bare sound, "Say." and an empty sentence gave cleaner onsets: the phoneme
 * recognizer heard f, g, v, z, and the short vowels start right after it, and not after "Ready?".
 */
const LEAD_BEFORE_WORDS = 'ɹˈɛdi? ';
const LEAD_BEFORE_SOUNDS = 'sˈA. . ';
/**
 * The same question with a longer break. Kokoro sometimes runs "Ready?" straight into the speech,
 * and then a stop inside the first word looks like the break.
 */
const LONG_LEAD_BEFORE_WORDS = 'ɹˈɛdi? . . ';

/**
 * The lead-ins to try for a speech, best first. The generator moves to the next one when the cut
 * finds no clear break or the recognizer does not hear the whole speech. Spanish has its own way,
 * in spanishVoice.ts, because Kokoro leaves almost no break after a Spanish lead-in.
 */
export function leadInsFor(speech: string): readonly string[] {
  return phonemesOf(speech) === undefined
    ? [LEAD_BEFORE_WORDS, LONG_LEAD_BEFORE_WORDS, LEAD_BEFORE_SOUNDS]
    : [LEAD_BEFORE_SOUNDS, LONG_LEAD_BEFORE_WORDS];
}

/** Turns English text into espeak-ng phonemes, one string per input. */
export type Phonemize = (text: string) => Promise<string>;

const PUNCTUATION = /((?:\s*[;:,.!?¡¿—…"«»“”(){}[\]]+\s*)+)/u;

/**
 * Kokoro v1.0 was trained on misaki phonemes, which write each diphthong and affricate as one
 * symbol. kokoro-js passes espeak's two-symbol forms through, and the model then reads "boy" as
 * "bye" and "eighty" as "eirei". This applies the same espeak-to-misaki mapping that Kokoro's own
 * Python pipeline uses for its espeak fallback, which fixed those words in the round trip.
 */
export function toKokoroPhonemes(espeak: string): string {
  return espeak
    .replaceAll('ʲ', 'j')
    .replaceAll('r', 'ɹ')
    .replaceAll('x', 'k')
    .replaceAll('ɬ', 'l')
    .replaceAll('aɪ', 'I')
    .replaceAll('aʊ', 'W')
    .replaceAll('eɪ', 'A')
    .replaceAll('oʊ', 'O')
    .replaceAll('ɔɪ', 'Y')
    .replaceAll('dʒ', 'ʤ')
    .replaceAll('tʃ', 'ʧ')
    .replaceAll('ɐ', 'ə')
    // misaki writes the vowel of "girl" with its r. Dropping only the length mark lost the r, and
    // "shirt" was heard as "shot".
    .replaceAll('ɜːɹ', 'ɜɹ')
    .replaceAll('ɜː', 'ɜɹ')
    .replaceAll('ː', '');
}

/** A piece of text that opens with the word "I", alone or in a contraction such as "I'm". */
const OPENS_WITH_I = /^\s*I(?![\p{L}\p{N}])/u;

/**
 * Kokoro skips an "I" with no stress mark at the start of a sentence: "I see a bee" came out as
 * "See a bee". espeak writes that "I" unstressed, so give it a secondary stress. A lone "I" is
 * already stressed, and an "I" inside a sentence is spoken as it is.
 */
function keepOpeningI(text: string, phonemes: string): string {
  return OPENS_WITH_I.test(text) && phonemes.startsWith('I') ? `ˌ${phonemes}` : phonemes;
}

/** The letter "Z" said after another word, as in "press Z". */
const SPOKEN_Z = /\S[^\S\n]+Z(?![\p{L}\p{N}])/u;

/**
 * Run into the word before it, the "z" loses its voice, and "press Z" was heard as "press C". A
 * short pause and a long vowel keep it a "Z".
 */
function voiceSpokenZ(text: string, phonemes: string): string {
  return SPOKEN_Z.test(text) ? phonemes.replace(/ zˈi(?!\p{L})/u, ', zˈiː') : phonemes;
}

/** A phrase that ends in an article, such as "find the", which a name said next finishes. */
const OPEN_PHRASE = /\S\s+(?:a|an|the)$/iu;

/** A "pull", "pulls", or "pulling" with another word after it. */
const PULL_BEFORE_A_WORD = /\bpull\p{L}*[^\S\n]+\p{L}/iu;

/**
 * With a word after it, the model says espeak's "pull" as "pole", which two recognizers heard. The
 * vowel of "dull", which many Americans use before an l, comes out as "pull" there. At the end of
 * a phrase it comes out as "Paul", and espeak's own vowel is right.
 */
function keepPull(text: string, phonemes: string): string {
  return PULL_BEFORE_A_WORD.test(text) ? phonemes.replaceAll(/p([ˈˌ])ʊl/gu, 'p$1ʌl') : phonemes;
}

/**
 * Before the "d" of "deferens", the model says the "s" of espeak's "vas" as "vast", which two
 * recognizers heard. The other dictionary way to say it ends in a "z", which runs into the "d".
 */
function keepVas(text: string, phonemes: string): string {
  return /\bvas deferens\b/iu.test(text) ? phonemes.replace(/v([ˈˌ]?)æs(?= d)/u, 'v$1æz') : phonemes;
}

/**
 * Calls the system `espeak-ng` binary for Latin American Spanish (`es-419`) IPA phonemes.
 * The bundled npm `phonemizer` package ships an English-only build of espeak-ng, so Spanish
 * synthesis requires system `espeak-ng` (just as encoding requires system `ffmpeg`).
 */
export async function phonemizeSpanish(text: string): Promise<string> {
  try {
    const { stdout } = await runFile('espeak-ng', ['-v', 'es-419', '-q', '--ipa', '--', text]);
    return stdout.trim().replaceAll(/\s+/g, ' ');
  } catch (error) {
    throw new Error(
      'Spanish voice synthesis requires system espeak-ng with the es-419 voice (the npm phonemizer package is English-only).',
      { cause: error },
    );
  }
}

/**
 * Maps espeak-ng Spanish phonemes to Kokoro's alphabet while preserving Spanish consonants such as
 * tapped `ɾ`, trilled `r`, and velar `x` (which the English mapper rewrites to `ɹ` and `k`).
 */
export function toKokoroSpanishPhonemes(espeak: string): string {
  return espeak
    .replaceAll(BORROWED_SOUNDS, (sounds) => BORROWED.get(sounds) ?? sounds)
    .replaceAll('tʃ', 'ʧ')
    .replaceAll('dʒ', 'ʤ')
    .replaceAll('ː', '');
}

export function toKokoroPhonemesFor(lang: 'en' | 'es', espeak: string): string {
  return lang === 'es' ? toKokoroSpanishPhonemes(espeak) : toKokoroPhonemes(espeak);
}

/**
 * Words from English that espeak-ng reads letter by letter in Spanish, as it writes them, and the
 * sounds that Spanish speakers in Latin America say. "Mouse" came out as "mow-seh". They are found
 * in the sounds of the whole text, because cutting the text there would change the words beside it.
 */
const BORROWED: ReadonlyMap<string, string> = new Map([
  ['mˈowse', 'mˈaʊs'],
  ['xˈeans', 'ʤˈins'],
  ['lapːtˈop', 'lˈaptop'],
  ['ˌiseβˈeɾɡ', 'ˈaɪsbeɾɡ'],
  ['ˌiseβˈeɾɣ', 'ˈaɪsbeɾɡ'],
  ['tʃˈef', 'ʃˈef'],
  ['wˈaffle', 'wˈafle'],
  ['ˈot ðˈoɡ', 'xˈot dˈoɡ'],
  ['ˈapp', 'ˈap'],
  ['ˈapps', 'ˈaps'],
]);
const BORROWED_SOUNDS = new RegExp(`(?<![^\\s¿¡])(${[...BORROWED.keys()].join('|')})(?![^\\s.,;:!?])`, 'gu');

/** The letter V by the name the letter game gives it. "Ve" sounds the same as "be", the name of B. */
const LETTER_V = /(?<!\p{L})V(?!\p{L})/gu;

async function phonemesForPiece(piece: string, phonemize: Phonemize, lang: 'en' | 'es'): Promise<string> {
  if (lang === 'es') return toKokoroSpanishPhonemes((await phonemize(piece.replaceAll(LETTER_V, 'uve'))).trim());
  const raw = (await phonemize(piece)).trim();
  const phonemes = toKokoroPhonemes(raw);
  return keepVas(piece, keepPull(piece, voiceSpokenZ(piece, keepOpeningI(piece, phonemes))));
}

/**
 * The phonemes Kokoro reads for a speech, lead-in included. English amounts, years, and emergency
 * numbers are first written the way a person says them (sayable.ts). Text is phonemized piece by piece
 * with its punctuation kept, as kokoro-js does, then mapped to Kokoro's alphabet. A speech in
 * slashes is already phonemes and is used as written. A speech without end punctuation gets a
 * period: without one Kokoro clips the last sound of a short word, and a recognizer hears "bed"
 * as "bad" and "worm" as "wham". A phrase left open for another clip gets a comma first. None of
 * this changes the clip name; make those clips again, or bump the profile revision.
 */
export async function synthesisInput(
  speech: string,
  phonemize: Phonemize,
  leadIn?: string,
  lang: 'en' | 'es' = 'en',
): Promise<string> {
  const given = phonemesOf(speech);
  let body: string;
  if (given === undefined) {
    const words = lang === 'en' ? sayable(speech) : speech;
    const pieces = words.trim().split(PUNCTUATION);
    const converted = await Promise.all(
      pieces.map(async (piece, index) =>
        index % 2 === 1 || piece.trim() === '' ? piece : phonemesForPiece(piece, phonemize, lang),
      ),
    );
    body = converted.join('').trim();
  } else {
    body = given.trim();
  }
  if (lang === 'en' && OPEN_PHRASE.test(speech.trim())) body = `${body},`;
  const ended = /[.!?…]$/u.test(body) ? body : `${body}.`;
  const defaultLead = lang === 'es' ? '' : given === undefined ? LEAD_BEFORE_WORDS : LEAD_BEFORE_SOUNDS;
  return `${leadIn ?? defaultLead}${ended}`;
}

export async function loadKokoro(profile: { model: string; voice: string; speed: number }): Promise<Synthesizer> {
  const repository = MODEL_REPOSITORIES[profile.model];
  if (repository === undefined) throw new Error(`No Kokoro repository for voice model "${profile.model}".`);

  const transformersName = '@huggingface/transformers';
  const kokoroName = 'kokoro-js';
  const phonemizerName = 'phonemizer';
  let transformers: unknown;
  let kokoro: unknown;
  let phonemizer: unknown;
  try {
    transformers = await import(transformersName);
    kokoro = await import(kokoroName);
    phonemizer = await import(phonemizerName);
  } catch {
    throw new Error('Run `npm ci --prefix tools/voice` first. It installs the speech model runtime.');
  }
  if (!isTransformers(transformers) || !isKokoro(kokoro) || !isPhonemizer(phonemizer)) {
    throw new Error('tools/voice has a kokoro-js, phonemizer, or transformers.js with an unexpected API.');
  }
  const toPhonemes: Phonemize = async (text) => (await phonemizer.phonemize(text, 'en-us')).join(' ');
  transformers.env.cacheDir = MODEL_CACHE_DIR;
  // Built by hand because KokoroTTS.from_pretrained passes no session options, and the runtime
  // otherwise takes every core of the machine.
  const model = await transformers.StyleTextToSpeech2Model.from_pretrained(repository, {
    dtype: 'fp32',
    device: 'cpu',
    session_options: { intraOpNumThreads: MODEL_THREADS },
  });
  const tts = new kokoro.KokoroTTS(model, await transformers.AutoTokenizer.from_pretrained(repository));

  return {
    async synthesize(speech, leadIn, speed = profile.speed) {
      const input = await synthesisInput(speech, toPhonemes, leadIn);
      const ids = tts.tokenizer(input, { truncation: true }).input_ids;
      const audio = await tts.generate_from_ids(ids, { voice: profile.voice, speed });
      return { samples: audio.audio, sampleRate: audio.sampling_rate };
    },
  };
}

export interface TimedKokoro {
  readonly sampleRate: number;
  /** The model's tokens for phonemes, one for each. */
  tokens(phonemes: string): number[];
  /** The samples, and for each token, with one added at each end, how many steps it lasts. */
  generate(tokens: readonly number[], speed?: number): Promise<{ samples: Float32Array; frames: number[] }>;
}

interface TensorLike {
  readonly data: Iterable<number | bigint>;
}

interface TimedModule extends TransformersModule {
  Tensor: new (type: string, data: BigInt64Array | Float32Array, dims: number[]) => unknown;
}

function isTimedModule(value: unknown): value is TimedModule {
  return isTransformers(value) && 'Tensor' in value && typeof value.Tensor === 'function';
}

function isTokenizer(value: unknown): value is (text: string) => { input_ids: TensorLike } {
  return typeof value === 'function';
}

function isTimedModel(
  value: unknown,
): value is (inputs: object) => Promise<{ waveform: { data: Float32Array }; durations: TensorLike }> {
  return typeof value === 'function';
}

/** Kokoro through its model alone, because kokoro-js drops the lengths of the phonemes. */
export async function loadTimedKokoro(profile: { voice: string; speed: number }): Promise<TimedKokoro> {
  const transformersName = '@huggingface/transformers';
  const transformers: unknown = await import(transformersName);
  if (!isTimedModule(transformers)) throw new Error('tools/voice has a transformers.js with an unexpected API.');
  transformers.env.cacheDir = MODEL_CACHE_DIR;
  const { repository, revision } = TIMED_MODEL;
  const model = await transformers.StyleTextToSpeech2Model.from_pretrained(repository, {
    revision,
    dtype: 'fp32',
    device: 'cpu',
    session_options: { intraOpNumThreads: MODEL_THREADS },
  });
  const tokenizer = await transformers.AutoTokenizer.from_pretrained(repository, { revision });
  if (!isTimedModel(model) || !isTokenizer(tokenizer)) throw new Error('The speech model has an unexpected API.');
  const voiceFile = path.join(import.meta.dirname, 'node_modules', 'kokoro-js', 'voices', `${profile.voice}.bin`);
  const styles = new Float32Array(new Uint8Array(readFileSync(voiceFile)).buffer);
  const { Tensor } = transformers;
  return {
    sampleRate: SAMPLE_RATE,
    // The tokenizer adds the model's own token at each end.
    tokens: (phonemes) => [...tokenizer(phonemes).input_ids.data].slice(1, -1).map(Number),
    async generate(tokens, speed = profile.speed) {
      if (tokens.length > LONGEST_STYLE) throw new Error('The speech is too long for the speech model.');
      const ids = BigInt64Array.from([0, ...tokens, 0], BigInt);
      const style = styles.slice(tokens.length * STYLE_SIZE, (tokens.length + 1) * STYLE_SIZE);
      const { waveform, durations } = await model({
        input_ids: new Tensor('int64', ids, [1, ids.length]),
        style: new Tensor('float32', style, [1, STYLE_SIZE]),
        speed: new Tensor('float32', Float32Array.of(speed), [1]),
      });
      return {
        samples: waveform.data,
        // The model itself rounds each length, to one step at least.
        frames: Array.from(durations.data, (length) => Math.max(1, Math.round(Number(length)))),
      };
    },
  };
}
