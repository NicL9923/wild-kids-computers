import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useAudio } from '../../audio/AudioProvider.tsx';
import type { ActivityDefinition, AreaId } from '../../core/activityKit/defineActivity.ts';
import type { Band } from '../../core/bands.ts';
import { getActiveLocale, setActiveLocale, subscribeActiveLocale } from '../../core/strings/defineStrings.ts';
import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from '../../core/strings/locale.ts';
import { useAppDocument, useSessionStatus } from '../session/sessionHooks.ts';
import {
  ensureLocaleLoaded,
  getLoadedNamespaces,
  namespacesForActivity,
  resolvePlaceLocaleFromCache,
} from './loadLocale.ts';

export { namespacesForActivity };

interface LocaleContextValue {
  /** The whole-app language saved in `app.json`. */
  readonly appLocale: Locale;
  /** The effective language inside the current scope (may be `'en'` for English-only areas). */
  readonly locale: Locale;
  /** Namespaces fully translated in `appLocale`. Empty for English. */
  readonly translatedNamespaces: ReadonlySet<string>;
  /** Changes the whole-app language after loading its bundle, persisting it in `app.json`. */
  readonly changeLanguage: (locale: Locale) => Promise<void>;
}

const EMPTY_NAMESPACES: ReadonlySet<string> = new Set();

const LocaleContext = createContext<LocaleContextValue>({
  appLocale: DEFAULT_LOCALE,
  locale: DEFAULT_LOCALE,
  translatedNamespaces: EMPTY_NAMESPACES,
  changeLanguage: () => Promise.resolve(),
});

/**
 * Provides the whole-app language from `app.json`, lazily loading Spanish only when chosen.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const { app, updateApp } = useAppDocument();
  const status = useSessionStatus();
  const audio = useAudio();
  const requested: Locale = status === 'loading' ? DEFAULT_LOCALE : app.language;
  const [loaded, setLoaded] = useState<{ locale: Locale; namespaces: ReadonlySet<string> }>(() => ({
    locale: DEFAULT_LOCALE,
    namespaces: EMPTY_NAMESPACES,
  }));

  useEffect(() => {
    if (requested === 'en') return undefined;
    let active = true;
    void ensureLocaleLoaded(requested).then((namespaces) => {
      if (!active) return undefined;
      setActiveLocale(requested);
      audio.setLocale(requested);
      document.documentElement.lang = LOCALE_TAGS[requested];
      setLoaded({ locale: requested, namespaces });
      return undefined;
    });
    return () => {
      active = false;
    };
  }, [requested, audio]);

  const cachedNamespaces = requested === 'en' ? EMPTY_NAMESPACES : getLoadedNamespaces(requested);
  const ready =
    requested === 'en' || (loaded.locale === requested && cachedNamespaces.size > 0) || cachedNamespaces.size > 0;
  const effectiveLocale: Locale = requested === 'en' ? 'en' : ready ? requested : 'en';
  const namespaces =
    effectiveLocale === 'en'
      ? EMPTY_NAMESPACES
      : loaded.locale === effectiveLocale && cachedNamespaces.size > 0
        ? loaded.namespaces
        : cachedNamespaces;

  useLayoutEffect(() => {
    if (requested !== 'en' && !ready) return;
    setActiveLocale(effectiveLocale);
    audio.setLocale(effectiveLocale);
    document.documentElement.lang = LOCALE_TAGS[effectiveLocale];
  }, [requested, ready, effectiveLocale, audio]);

  const changeLanguage = useCallback(
    async (next: Locale) => {
      audio.cancelSpeech();
      const loadedNamespaces = await ensureLocaleLoaded(next);
      setActiveLocale(next);
      audio.setLocale(next);
      document.documentElement.lang = LOCALE_TAGS[next];
      setLoaded({ locale: next, namespaces: loadedNamespaces });
      updateApp({ language: next });
    },
    [audio, updateApp],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      appLocale: effectiveLocale,
      locale: effectiveLocale,
      translatedNamespaces: namespaces,
      changeLanguage,
    }),
    [effectiveLocale, namespaces, changeLanguage],
  );

  // Hold rendering only while a non-English saved language finishes its single local lazy load.
  if (requested !== 'en' && !ready) return null;

  return (
    <LocaleContext value={value}>
      <div className='wk-locale-root' style={{ display: 'contents' }}>
        {children}
      </div>
    </LocaleContext>
  );
}

/** The active language context. */
export function useLocale(): LocaleContextValue {
  return use(LocaleContext);
}

/** Standalone place namespaces (non-activity areas on the home map). */

/**
 * Forces a subtree (such as an English-only area or activity inside a Spanish app) to run
 * completely in `locale`, including `t`, speech, captions, and the DOM `lang` attribute.
 */
export function ScopedLocale({ locale, children }: { locale: Locale; children: ReactNode }) {
  const parent = use(LocaleContext);
  const audio = useAudio();
  const currentActive = useSyncExternalStore(subscribeActiveLocale, getActiveLocale, () => DEFAULT_LOCALE);

  const switching = locale !== parent.locale;

  useLayoutEffect(() => {
    if (!switching) return undefined;
    const prevLocale = getActiveLocale();
    const prevAudioLocale = audio.locale;
    setActiveLocale(locale);
    audio.setLocale(locale);
    return () => {
      setActiveLocale(prevLocale);
      audio.setLocale(prevAudioLocale);
    };
  }, [switching, locale, audio]);

  const value = useMemo<LocaleContextValue>(() => ({ ...parent, locale }), [parent, locale]);

  if (!switching) return children;
  if (currentActive !== locale) return null;

  return (
    <LocaleContext value={value}>
      <div lang={LOCALE_TAGS[locale]} data-locale={locale} style={{ display: 'contents' }}>
        {children}
      </div>
    </LocaleContext>
  );
}

/**
 * Effective locale for a home map place (`computer-skills`, `toy-desktop`, `early-learning`,
 * `robot-painter`, `paint-studio`, or `field-guide`) for the active band.
 */
export function resolvePlaceLocale(
  place: AreaId | 'paint-studio' | 'field-guide',
  band: Band,
  appLocale: Locale,
  translatedNamespaces: ReadonlySet<string>,
  activities?: readonly ActivityDefinition[],
): Locale {
  if (activities === undefined) {
    return resolvePlaceLocaleFromCache(place, band, appLocale, translatedNamespaces);
  }
  if (appLocale === 'en') return 'en';
  if (place === 'paint-studio') return translatedNamespaces.has('paint-studio') ? appLocale : 'en';
  if (place === 'field-guide') return translatedNamespaces.has('field-guide') ? appLocale : 'en';
  const matched = activities.filter((def) => def.area === place && def.bands.includes(band));
  return matched.some((def) => namespacesForActivity(def).every((ns) => translatedNamespaces.has(ns)))
    ? appLocale
    : 'en';
}

export function usePlaceLocale(place: AreaId | 'paint-studio' | 'field-guide', band: Band): Locale {
  const { appLocale, translatedNamespaces } = useLocale();
  return resolvePlaceLocale(place, band, appLocale, translatedNamespaces);
}
