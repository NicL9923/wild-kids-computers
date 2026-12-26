import { useEffect } from 'react';
import { useAudio } from '../../audio/AudioProvider.tsx';
import { IconButton } from '../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../components/ui/InterfaceIcon.tsx';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { strings as controls } from '../../core/strings/shared/controls.ts';
import { useLocale, useT } from '../i18n/LocaleProvider.tsx';

/**
 * Speaks the strings when the screen or step appears, and again when the list changes. Pass a
 * list defined once, at module level, so a re-render does not speak it again.
 */
export function useSpeakOnShow(handles: readonly SpokenHandle[]): void {
  const audio = useAudio();
  const { locale } = useLocale();
  useEffect(() => {
    if (handles.length === 0) return undefined;
    void audio.speakSequence(handles, { locale });
    return () => audio.cancelSpeech();
  }, [audio, handles, locale]);
}

/** The replay control: plays the instruction again. Pressed twice, it never stacks voices. */
export function ReplayButton({ handles }: { handles: readonly SpokenHandle[] }) {
  const audio = useAudio();
  const { locale } = useLocale();
  const tr = useT();
  return (
    <IconButton
      label={tr(controls.replay)}
      icon={<InterfaceIcon name='replay' />}
      onClick={() => void audio.speakSequence(handles, { locale })}
    />
  );
}
