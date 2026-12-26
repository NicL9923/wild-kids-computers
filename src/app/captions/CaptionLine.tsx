import { useCallback, useLayoutEffect, useSyncExternalStore } from 'react';
import { useAudio } from '../../audio/AudioProvider.tsx';
import { LOCALE_TAGS } from '../../core/strings/locale.ts';
import { LocaleSpans } from '../i18n/LocaleSpans.tsx';
import { useSettings } from '../session/sessionHooks.ts';
import './captions.css';

/**
 * The words of the instruction or feedback being spoken, for a child with "Show the words" on.
 * It has its own strip along the bottom, so it never covers what a child is using: while it is
 * shown, every screen is that much shorter. The strip stays when nothing is said, so nothing moves.
 */
export function CaptionLine() {
  const { settings } = useSettings();
  return settings.captions ? <Words /> : null;
}

function Words() {
  const audio = useAudio();
  const subscribe = useCallback((onChange: () => void) => audio.onCaptionChange(onChange), [audio]);
  const caption = useSyncExternalStore(subscribe, () => audio.caption);
  const captionLocale = useSyncExternalStore(subscribe, () => audio.captionLocale);
  const captionSpans = useSyncExternalStore(subscribe, () => audio.captionSpans);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute('data-captions', true);
    return () => {
      root.toggleAttribute('data-captions', false);
    };
  }, []);
  // Hidden from screen readers, which already have the instruction from the screen itself.
  return (
    <p className='wk-caption-line' lang={LOCALE_TAGS[captionLocale]} aria-hidden='true'>
      <LocaleSpans line={{ text: caption, locale: captionLocale, spans: captionSpans }} />
    </p>
  );
}
