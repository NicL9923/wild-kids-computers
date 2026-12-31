import { Music, Volume2 } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useAudio } from '../../audio/AudioProvider.tsx';
import { CaptionsControl } from '../captions/CaptionsControl.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { SegmentedChoice } from '../../components/ui/SegmentedChoice.tsx';
import { Slider } from '../../components/ui/Slider.tsx';
import { Switch } from '../../components/ui/Switch.tsx';
import { visualBand } from '../../core/bands.ts';
import { getActiveLocale, t } from '../../core/strings/defineStrings.ts';
import { LOCALE_TAGS } from '../../core/strings/locale.ts';
import type { Profile, Settings } from '../../core/storage/schemas.ts';
import { useSessionStore } from '../session/sessionHooks.ts';
import { usePlatform } from '../shell/shellPlatform.tsx';
import { GamesVisibilitySection } from './GamesVisibilitySection.tsx';
import { GrowingUpLessonsSection } from './GrowingUpLessonsSection.tsx';
import { OneButtonSection } from './OneButtonSection.tsx';
import { ProfileBadge } from './ProfilesSection.tsx';
import { ReachSection } from './ReachSection.tsx';
import { strings } from './strings.ts';

const TEXT_SIZES = ['standard', 'large', 'larger'] as const satisfies readonly Settings['textSize'][];
const LETTER_SPACINGS = ['standard', 'wide', 'wider'] as const satisfies readonly Settings['letterSpacing'][];
const MOTION = ['system', 'on', 'off'] as const satisfies readonly Settings['reducedMotion'][];
const POINTER_SIZES = ['normal', 'big', 'biggest'] as const satisfies readonly Settings['pointerSize'][];
/** Session length choices in minutes. Off is the default. */
const SESSION_MINUTES = [15, 30, 45, 60, 90] as const;
/** `custom` is a saved length that is not one of the choices, so no choice shows as picked. */
type SessionChoice = 'off' | 'custom' | `${(typeof SESSION_MINUTES)[number]}`;

const percentEn = new Intl.NumberFormat(undefined, { style: 'percent' });
const percentEs = new Intl.NumberFormat(LOCALE_TAGS.es, { style: 'percent' });
const formatPercent = (value: number) => (getActiveLocale() === 'es' ? percentEs : percentEn).format(value);

function sessionChoice(minutes: number | null): SessionChoice {
  if (minutes === null) return 'off';
  const choice = SESSION_MINUTES.find((known) => known === minutes);
  return choice === undefined ? 'custom' : `${choice}`;
}

/** Settings that belong to one child. Changing them never changes who is playing. */
export function ChildSettings({ profile, settings }: { profile: Profile; settings: Settings }) {
  const store = useSessionStore();
  const updateSettings = store.updateViewedSettings;
  const audio = useAudio();
  const { precisePointer } = usePlatform();
  const headingId = useId();

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.settings)}</h2>
      <p className='wk-parent-about'>{t(strings.settingsAbout)}</p>
      <ProfileBadge profile={profile} />

      <Group title={t(strings.sound)}>
        <Switch
          label={t(strings.muteSound)}
          description={t(strings.muteSoundAbout)}
          checked={settings.muted}
          onCheckedChange={(muted) => updateSettings({ muted })}
        />
        <Slider
          label={t(strings.voiceVolume)}
          min={0}
          max={100}
          step={10}
          value={Math.round(settings.voiceVolume * 100)}
          valueText={formatPercent(settings.voiceVolume)}
          onValueChange={(value) =>
            updateSettings(
              value > 0 && settings.muted ? { voiceVolume: value / 100, muted: false } : { voiceVolume: value / 100 },
            )
          }
        />
        <Slider
          label={t(strings.effectsVolume)}
          min={0}
          max={100}
          step={10}
          value={Math.round(settings.effectsVolume * 100)}
          valueText={formatPercent(settings.effectsVolume)}
          onValueChange={(value) =>
            updateSettings(
              value > 0 && settings.muted
                ? { effectsVolume: value / 100, muted: false }
                : { effectsVolume: value / 100 },
            )
          }
        />
        <div className='wk-parent-row'>
          <Button
            icon={<Volume2 className='wk-lucide' aria-hidden='true' />}
            onClick={() => {
              if (settings.muted) {
                updateSettings({ muted: false });
                audio.setVolume({ muted: false });
              }
              void audio.speak(strings.voiceSample);
            }}
          >
            {t(strings.playVoice)}
          </Button>
          <Button
            icon={<Music className='wk-lucide' aria-hidden='true' />}
            onClick={() => {
              if (settings.muted) {
                updateSettings({ muted: false });
                audio.setVolume({ muted: false });
              }
              audio.play('chime');
            }}
          >
            {t(strings.playEffect)}
          </Button>
        </div>
      </Group>

      <Group title={t(strings.reading)}>
        <SegmentedChoice
          label={t(strings.textSize)}
          options={TEXT_SIZES.map((value) => ({ value, label: t(strings[`text-size-${value}`]) }))}
          value={settings.textSize}
          onValueChange={(textSize) => updateSettings({ textSize })}
        />
        <SegmentedChoice
          label={t(strings.letterSpacing)}
          options={LETTER_SPACINGS.map((value) => ({ value, label: t(strings[`letter-spacing-${value}`]) }))}
          value={settings.letterSpacing}
          onValueChange={(letterSpacing) => updateSettings({ letterSpacing })}
        />
        <figure className='wk-parent-preview'>
          <figcaption className='wk-field-label'>{t(strings.preview)}</figcaption>
          {/* The child's own band, text size, spacing, and contrast, on this one element. */}
          <p
            className='wk-parent-preview-text'
            data-band={visualBand(profile.band)}
            data-age-band={profile.band}
            data-text-size={settings.textSize}
            data-letter-spacing={settings.letterSpacing}
            data-contrast={settings.highContrast ? 'high' : undefined}
          >
            {t(strings.previewText)}
          </p>
        </figure>
        <Switch
          label={t(strings.highContrast)}
          description={t(strings.highContrastAbout)}
          checked={settings.highContrast}
          onCheckedChange={(highContrast) => updateSettings({ highContrast })}
        />
        <CaptionsControl checked={settings.captions} onCheckedChange={(captions) => updateSettings({ captions })} />
      </Group>

      <Group title={t(strings.steadyHands)}>
        {precisePointer && (
          <SegmentedChoice
            label={t(strings.pointerSize)}
            options={POINTER_SIZES.map((value) => ({ value, label: t(strings[`pointer-${value}`]) }))}
            value={settings.pointerSize}
            onValueChange={(pointerSize) => updateSettings({ pointerSize })}
          />
        )}
        <Switch
          label={t(strings.ignoreExtraClicks)}
          description={t(strings.ignoreExtraClicksAbout)}
          checked={settings.ignoreExtraClicks}
          onCheckedChange={(ignoreExtraClicks) => updateSettings({ ignoreExtraClicks })}
        />
      </Group>

      <OneButtonSection settings={settings} onChange={updateSettings} />

      <Group title={t(strings.motion)}>
        <SegmentedChoice
          label={t(strings.reducedMotion)}
          options={MOTION.map((value) => ({ value, label: t(strings[`motion-${value}`]) }))}
          value={settings.reducedMotion}
          onValueChange={(reducedMotion) => updateSettings({ reducedMotion })}
        />
      </Group>

      <Group title={t(strings.playTime)}>
        <p className='wk-parent-about'>{t(strings.sessionLengthAbout)}</p>
        <p className='wk-parent-about'>{t(strings.sessionMoreAbout)}</p>
        <SegmentedChoice<SessionChoice>
          label={t(strings.sessionLength)}
          options={[
            { value: 'off', label: t(strings['session-off']) },
            ...SESSION_MINUTES.map((minutes) => ({
              value: `${minutes}` as const,
              label: t(strings[`session-${minutes}`]),
            })),
          ]}
          value={sessionChoice(settings.sessionLengthMinutes)}
          onValueChange={(choice) => updateSettings({ sessionLengthMinutes: choice === 'off' ? null : Number(choice) })}
        />
      </Group>

      <Group title={t(strings.pictures)}>
        <Switch
          label={t(strings.outputGate)}
          description={t(strings.outputGateAbout)}
          checked={settings.outputNeedsParentGate}
          onCheckedChange={(outputNeedsParentGate) => updateSettings({ outputNeedsParentGate })}
        />
      </Group>

      {profile.band === 'band-3-5' && (
        <Group title={t(strings.firstShelf)}>
          <p className='wk-parent-about'>{t(settings.firstShelf ? strings.firstShelfOn : strings.firstShelfOff)}</p>
          <Switch
            label={t(strings.firstShelfShowEverything)}
            description={t(strings.firstShelfShowEverythingAbout)}
            checked={!settings.firstShelf}
            onCheckedChange={(showAll) => updateSettings({ firstShelf: !showAll })}
          />
        </Group>
      )}

      <ReachSection settings={settings} onChange={updateSettings} />

      <GrowingUpLessonsSection profile={profile} settings={settings} onChange={updateSettings} />

      <GamesVisibilitySection profile={profile} settings={settings} onChange={updateSettings} />
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className='wk-parent-group'>
      <h3>{title}</h3>
      {children}
    </div>
  );
}
