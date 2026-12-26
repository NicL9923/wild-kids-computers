import { useNavigate } from '@tanstack/react-router';
import { useLocale, useT } from '../app/i18n/LocaleProvider.tsx';
import { LocaleSpans } from '../app/i18n/LocaleSpans.tsx';
import { useAudio, useMute } from '../audio/AudioProvider.tsx';
import type { SpokenHandle, StringHandle } from '../core/strings/defineStrings.ts';
import { LOCALE_TAGS } from '../core/strings/locale.ts';
import { IconButton } from '../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../components/ui/InterfaceIcon.tsx';
import { strings as controls } from '../core/strings/shared/controls.ts';

/**
 * The way out, top left on every activity and area screen. The next screen's exit is in the same
 * place, so only the first click of a double click counts.
 */
export function ExitControl({ to, label }: { to: string; label: SpokenHandle }) {
  const navigate = useNavigate();
  const tr = useT();
  return (
    <IconButton
      label={tr(label)}
      icon={<InterfaceIcon name='exit' />}
      data-control='exit'
      onClick={(event) => {
        if (event.detail <= 1) void navigate({ to });
      }}
    />
  );
}

/** The always-visible mute control, top right. The session saves the choice to the profile. */
export function MuteControl() {
  const [muted, toggle] = useMute();
  const tr = useT();
  return (
    <IconButton
      label={tr(controls.soundOff)}
      pressed={muted}
      icon={<InterfaceIcon name={muted ? 'sound-off' : 'sound-on'} />}
      data-control='mute'
      onClick={toggle}
    />
  );
}

/**
 * The replay control, top center, and from band-6-8 up the instruction's text beside it. It is
 * always there, so a child can hear the instruction again at any moment.
 */
export function InstructionControl({
  instruction,
  onReplay,
}: {
  instruction: readonly StringHandle[];
  onReplay: () => void;
}) {
  const audio = useAudio();
  const { locale } = useLocale();
  const tr = useT();
  const resolved = audio.resolveLine(instruction, { locale });
  return (
    <div className='wk-instruction'>
      <IconButton
        label={tr(controls.replay)}
        icon={<InterfaceIcon name='replay' />}
        variant='primary'
        data-control='replay'
        onClick={onReplay}
      />
      <p className='wk-instruction-text wk-reading-text' lang={LOCALE_TAGS[resolved.locale]} aria-live='polite'>
        <LocaleSpans line={resolved} />
      </p>
    </div>
  );
}
