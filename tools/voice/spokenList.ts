import path from 'node:path';
import { z } from 'zod';
import { isLocale, type Locale } from '../../src/core/strings/locale.ts';

/**
 * The hand-off between the app and the generator. A Vitest task reads the string registry, which
 * only Vite can load, and writes this file. The generator reads it with plain Node.
 */

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
// Under node_modules so git ignores it without a new ignore rule.
const CACHE_ROOT = path.join(REPO_ROOT, 'node_modules', '.cache', 'wkc-voice');
export const SPOKEN_LIST_PATH = path.join(CACHE_ROOT, 'spoken.json');
/** New clips wait here until the recognizer has heard them. */
const STAGING_DIR = path.join(CACHE_ROOT, 'staging');
export const CLIP_DIR = path.join(REPO_ROOT, 'assets', 'voice', 'en');

export function spokenListPathFor(lang: Locale): string {
  return lang === 'en' ? SPOKEN_LIST_PATH : path.join(CACHE_ROOT, `spoken-${lang}.json`);
}

export function stagingDirFor(lang: Locale): string {
  return lang === 'en' ? STAGING_DIR : path.join(CACHE_ROOT, `staging-${lang}`);
}

export function clipDirFor(lang: Locale): string {
  return path.join(REPO_ROOT, 'assets', 'voice', lang);
}

export function parseVoiceLang(argv: readonly string[], envLang = process.env.WKC_VOICE_LANG): Locale {
  const index = argv.indexOf('--lang');
  const raw = index !== -1 ? argv[index + 1] : envLang;
  if (raw === undefined || raw === '') return 'en';
  if (!isLocale(raw)) throw new Error(`Unsupported voice language "${raw}". Expected "en" or "es".`);
  return raw;
}

export const spokenListSchema = z.object({
  lang: z.enum(['en', 'es']).optional(),
  profile: z.object({ model: z.string(), voice: z.string(), speed: z.number(), revision: z.number() }),
  clips: z.array(
    z.object({
      /** The clip file name, from voiceClipName. */
      clip: z.string().regex(/^[0-9a-f]{16}\.ogg$/),
      /** The normalized text the model reads. */
      speech: z.string().min(1),
      /** The display text of the first string sharing this clip, used by round-trip checks when speech is phonemes. */
      text: z.string().min(1).optional(),
      /** Every string id that says this, sorted. */
      ids: z.array(z.string()).min(1),
    }),
  ),
});

export type SpokenList = z.infer<typeof spokenListSchema>;
