import type { Locale } from '../core/strings/locale.ts';

/**
 * Per-locale voice clip URL resolvers for non-English languages loaded lazily on demand.
 * English stays directly wired through `src/registry/voiceClips.ts` so startup loads nothing extra.
 */
type ClipUrlResolver = (clip: string) => string | undefined;

const resolvers = new Map<Exclude<Locale, 'en'>, ClipUrlResolver>();

export function registerClipUrlResolver(locale: Exclude<Locale, 'en'>, resolver: ClipUrlResolver): void {
  resolvers.set(locale, resolver);
}

export function resolveNonEnglishClipUrl(locale: Exclude<Locale, 'en'>, clip: string): string | undefined {
  return resolvers.get(locale)?.(clip);
}
