import { useMemo } from 'react';
import { useLocale } from '../app/i18n/LocaleProvider.tsx';
import { useAudio } from '../audio/AudioProvider.tsx';
import type { SpokenHandle } from '../core/strings/defineStrings.ts';

/**
 * Speaks a choice's name when the pointer comes onto it or it gets keyboard focus, so a child who
 * cannot read hears what each picture is before choosing it. It never cuts off an instruction.
 */
export function useSpokenLabel(handle: SpokenHandle | readonly SpokenHandle[]): {
  onPointerEnter: () => void;
  onFocus: () => void;
} {
  const audio = useAudio();
  const { locale } = useLocale();
  return useMemo(() => {
    const say = () => void audio.speakLabel(handle, { locale });
    return { onPointerEnter: say, onFocus: say };
  }, [audio, handle, locale]);
}
