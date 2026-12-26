import { DEFAULT_LOCALE, type Locale } from './locale.ts';
import type { ContentRuleId, SpanishContentRuleId } from './contentRules.ts';
import { voiceClipName, voiceProfileFor } from './voice.ts';

/**
 * @public
 * Why a string is never spoken. Every other string is spoken and needs a voice clip.
 * - `parent`: text in the parent corner or another adult-only place.
 * - `decorative`: text that only an older child reads and that repeats something already spoken.
 */
export type SilentReason = 'parent' | 'decorative';

/** One entry in a `defineStrings` call. */
export interface StringSpec {
  /** What the screen shows. Never empty. No placeholders: compose sentences with `speakSequence`. */
  readonly text: string;
  /** What the voice says when it must differ from `text`, such as a letter sound. */
  readonly speech?: string;
  /** Set only for a string that is never spoken, with the reason. */
  readonly silent?: SilentReason;
  /**
   * Content rules this string may break on purpose, such as `star` for the star shape.
   * The strings check fails when an allowed rule no longer matches, so the list cannot go stale.
   */
  readonly allow?: readonly ContentRuleId[];
}

interface HandleBase {
  /** `<namespace>.<key>`, unique across the app. */
  readonly id: string;
  readonly namespace: string;
  readonly key: string;
  readonly text: string;
  readonly allow: readonly ContentRuleId[];
  /** Language of the handle's own `text`/`speech` when not English (for Spanish-only marks). */
  readonly nativeLocale?: Locale;
}

/** A string that is spoken. `speak` accepts only this kind. */
export interface SpokenHandle extends HandleBase {
  readonly kind: 'spoken';
  /** The text the voice model reads: `speech` when given, otherwise `text`. */
  readonly speech: string;
}

/** @public A string that is never spoken. `t` accepts it; `speak` does not compile with it. */
export interface SilentHandle extends HandleBase {
  readonly kind: 'silent';
  readonly silent: SilentReason;
}

export type StringHandle = SpokenHandle | SilentHandle;

/** The typed handles `defineStrings` returns, one per key. */
export type Strings<S extends Readonly<Record<string, StringSpec>>> = {
  readonly [K in keyof S]: S[K] extends { readonly silent: SilentReason } ? SilentHandle : SpokenHandle;
};

/** One translated string stored in a lazy locale overlay, keyed by `handle.id`. */
export interface LocaleOverlayEntry {
  readonly id: string;
  readonly namespace: string;
  readonly key: string;
  readonly kind: 'spoken' | 'silent';
  readonly text: string;
  readonly speech?: string;
  readonly allow: readonly SpanishContentRuleId[];
}

const NAMESPACE_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SILENT_REASONS: readonly SilentReason[] = ['parent', 'decorative'];

let activeLocale: Locale = DEFAULT_LOCALE;
const activeLocaleListeners = new Set<() => void>();
const overlays = new Map<Locale, ReadonlyMap<string, LocaleOverlayEntry>>();

/** Sets the active display locale used by `t` when no locale is passed. */
export function setActiveLocale(locale: Locale): void {
  if (activeLocale === locale) return;
  activeLocale = locale;
  for (const listener of activeLocaleListeners) listener();
}

/** Subscribes to active locale changes. */
export function subscribeActiveLocale(listener: () => void): () => void {
  activeLocaleListeners.add(listener);
  return () => {
    activeLocaleListeners.delete(listener);
  };
}

/** The currently active locale. */
export function getActiveLocale(): Locale {
  return activeLocale;
}

/** Registers the loaded translation overlay for a non-English locale. */
export function setLocaleOverlay(
  locale: Exclude<Locale, 'en'>,
  entries: ReadonlyMap<string, LocaleOverlayEntry>,
): void {
  overlays.set(locale, entries);
}

/** Removes the loaded translation overlay for a locale (used by tests). */
export function clearLocaleOverlay(locale: Exclude<Locale, 'en'>): void {
  overlays.delete(locale);
}

/** Returns the loaded translation overlay for a locale, if any. */
export function getLocaleOverlay(locale: Locale): ReadonlyMap<string, LocaleOverlayEntry> | undefined {
  return overlays.get(locale);
}

/**
 * Declares the strings for one namespace and returns a typed handle per key.
 *
 * ```ts
 * export const strings = defineStrings('pop-the-seed-pods', {
 *   title: { text: 'Pop the seed pods' },
 *   goal: { text: 'Click a large target that stays still.', silent: 'parent' },
 *   instruction: { text: 'Click a seed pod to pop it.' },
 * });
 * ```
 *
 * Throws on a mistake that has no sensible runtime meaning: a malformed namespace or key, empty
 * text or speech, an unknown silent reason, or `speech` on a silent string. The registry imports
 * every catalog in the strings check, so these surface there before they reach a child.
 */
export function defineStrings<const S extends Readonly<Record<string, StringSpec>>>(
  namespace: string,
  specs: S,
): Strings<S>;
export function defineStrings(
  namespace: string,
  specs: Readonly<Record<string, StringSpec>>,
): Readonly<Record<string, StringHandle>> {
  if (!NAMESPACE_PATTERN.test(namespace)) {
    throw new Error(`String namespace "${namespace}" must be kebab-case, such as "pop-the-seed-pods".`);
  }
  const entries = Object.entries(specs);
  if (entries.length === 0) throw new Error(`String namespace "${namespace}" has no strings.`);

  const handles: Record<string, StringHandle> = {};
  for (const [key, spec] of entries) {
    handles[key] = toHandle(namespace, key, spec);
  }
  return Object.freeze(handles);
}

function toHandle(namespace: string, key: string, spec: StringSpec): StringHandle {
  const id = `${namespace}.${key}`;
  if (!KEY_PATTERN.test(key)) throw new Error(`${id}: a key uses letters, digits, underscores, and hyphens.`);
  if (spec.text.trim() === '') throw new Error(`${id}: text is empty.`);
  if (/\{[^}]*\}|\$\{/.test(spec.text)) {
    throw new Error(`${id}: strings have no placeholders. Compose the sentence with speakSequence.`);
  }
  const base = { id, namespace, key, text: spec.text, allow: Object.freeze([...(spec.allow ?? [])]) };

  if (spec.silent !== undefined) {
    if (!SILENT_REASONS.includes(spec.silent)) {
      throw new Error(`${id}: silent must be one of ${SILENT_REASONS.join(', ')}.`);
    }
    if (spec.speech !== undefined) throw new Error(`${id}: a silent string has no speech.`);
    return Object.freeze({ ...base, kind: 'silent', silent: spec.silent });
  }
  if (spec.speech?.trim() === '') throw new Error(`${id}: speech is empty. Leave it out to speak the text.`);
  return Object.freeze({ ...base, kind: 'spoken', speech: spec.speech ?? spec.text });
}

/** The text to show for a string in the active locale. Keeps a 1-argument signature so `.map(t)` stays valid. */
export function t(handle: StringHandle): string {
  return tIn(handle, activeLocale);
}

/** The text to show for a string in an explicit locale. */
export function tIn(handle: StringHandle, locale: Locale): string {
  if (locale === 'en') return handle.text;
  return overlays.get(locale)?.get(handle.id)?.text ?? handle.text;
}

/**
 * The intrinsic English spelling of a handle. Use ONLY for English-only phonics logic (such as
 * reading the letters of an English word), never for UI text or captions.
 */
export function englishText(handle: StringHandle): string {
  return handle.text;
}

/** A single resolved spoken line: text, speech, language, clip file name, and URL decided together. */
export interface ResolvedSpoken {
  readonly text: string;
  readonly speech: string;
  readonly locale: Locale;
  readonly clip: string;
  readonly url: string | undefined;
}

/** One piece of caption text paired with the language it is actually written in. */
export interface CaptionSpan {
  readonly text: string;
  readonly locale: Locale;
}

/**
 * Resolves a spoken handle's display text, spoken text, language, clip name, and URL in one place
 * so speech, caption, and `lang` always agree.
 *
 * - A handle whose `nativeLocale` is `'es'` always resolves against the Spanish voice profile.
 * - A string with no translation in `requestedLocale` resolves to English in all fields.
 * - A translated string whose clip is missing falls back to English in all fields.
 */
export function resolveSpoken(
  handle: SpokenHandle,
  requestedLocale: Locale,
  clipUrl: (clip: string, locale: Locale) => string | undefined,
): ResolvedSpoken {
  if (handle.nativeLocale === 'es') {
    const clip = voiceClipName(handle.speech, voiceProfileFor('es'));
    return { text: handle.text, speech: handle.speech, locale: 'es', clip, url: clipUrl(clip, 'es') };
  }
  if (requestedLocale !== 'en') {
    const entry = overlays.get(requestedLocale)?.get(handle.id);
    if (entry !== undefined) {
      const speech = entry.speech ?? entry.text;
      const clip = voiceClipName(speech, voiceProfileFor(requestedLocale));
      const url = clipUrl(clip, requestedLocale);
      if (url !== undefined) {
        return { text: entry.text, speech, locale: requestedLocale, clip, url };
      }
    }
  }
  const clip = voiceClipName(handle.speech, voiceProfileFor('en'));
  return { text: handle.text, speech: handle.speech, locale: 'en', clip, url: clipUrl(clip, 'en') };
}

/**
 * Resolves one handle for a caption line using the exact same fallback rule as `resolveSpoken`.
 */
export function resolveCaptionHandle(
  handle: StringHandle,
  requestedLocale: Locale,
  clipUrl: (clip: string, locale: Locale) => string | undefined,
): CaptionSpan {
  if (handle.kind === 'spoken') {
    const resolved = resolveSpoken(handle, requestedLocale, clipUrl);
    return { text: resolved.text, locale: resolved.locale };
  }
  if (handle.nativeLocale === 'es') return { text: handle.text, locale: 'es' };
  if (requestedLocale !== 'en') {
    const entry = overlays.get(requestedLocale)?.get(handle.id);
    if (entry !== undefined) return { text: entry.text, locale: requestedLocale };
  }
  return { text: handle.text, locale: 'en' };
}
