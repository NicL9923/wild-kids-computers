import { useMemo, useRef, useState } from 'react';
import { useAudio } from '../../audio/AudioProvider.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { InterfaceIcon } from '../../components/ui/InterfaceIcon.tsx';
import { SegmentedChoice } from '../../components/ui/SegmentedChoice.tsx';
import { Switch } from '../../components/ui/Switch.tsx';
import { TextField } from '../../components/ui/TextField.tsx';
import { MAX_PROFILE_NAME_LENGTH } from '../../core/storage/schemas.ts';
import { t, tIn, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import {
  detectPreferredLocale,
  LOCALE_NAMES,
  LOCALE_TAGS,
  orderedLocales,
  type Locale,
} from '../../core/strings/locale.ts';
import { useLocale } from '../i18n/LocaleProvider.tsx';
import { ChoiceGroup } from '../profiles/ChoiceGroup.tsx';
import {
  avatarName,
  avatarOptions,
  bandAbout,
  bandName,
  bandOptions,
  colorName,
  colorOptions,
} from '../profiles/profileChoices.tsx';
import { strings as platformStrings } from '../../platform/strings.ts';
import { useAppDocument, useProfiles, useSessionStore } from '../session/sessionHooks.ts';
import { ReplayButton, useSpeakOnShow } from '../shell/Instruction.tsx';
import { usePlatform } from '../shell/shellPlatform.tsx';
import {
  EMPTY_DRAFT,
  firstLaunchSteps,
  missingChoice,
  profileFromDraft,
  type FirstLaunchStep,
  type ProfileDraft,
} from './steps.ts';
import { strings } from './strings.ts';
import '../shell/shell.css';
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';

const SESSION_MINUTES = [15, 30, 45, 60, 90] as const;
type SessionChoice = 'off' | `${(typeof SESSION_MINUTES)[number]}`;

const INSTRUCTION: Record<FirstLaunchStep, readonly SpokenHandle[]> = {
  language: [],
  animal: [strings.animalHeading],
  color: [strings.colorHeading],
  band: [strings.bandHeading, strings.bandIntro],
  session: [strings.sessionHeading, strings.sessionIntro],
  sound: [strings.soundHeading],
  kiosk: [strings.kioskHeading, strings.kioskAbout, strings.padlockAbout],
};

/** The last step on a device with no kiosk lock, such as an iPad: how to use Guided Access. */
const GUIDED_ACCESS: readonly SpokenHandle[] = [
  platformStrings.guidedHeading,
  platformStrings.guidedAbout,
  strings.padlockAbout,
];

const MISSING: Record<'animal' | 'color' | 'band', SpokenHandle> = {
  animal: strings.pickAnimalFirst,
  color: strings.pickColorFirst,
  band: strings.pickBandFirst,
};

type Hearing = 'not-tried' | 'played' | 'not-heard';

type StepStatus =
  | { readonly kind: 'idle' }
  | { readonly kind: 'missing'; readonly handle: SpokenHandle }
  | { readonly kind: 'saving' }
  | { readonly kind: 'save-failed' }
  | { readonly kind: 'finishing' };

/**
 * First launch, for a parent and child together: an animal and a color, an optional name, the
 * age band, a sound check, and keeping the child in the app. Every step is spoken and has a replay
 * control, and the last one shows the grown-ups' way back in. The start screen leaves this flow on
 * its own once `firstLaunchDone` is saved.
 */
export default function FirstLaunch() {
  const audio = useAudio();
  const { locale, changeLanguage } = useLocale();
  const { profiles, createProfile, updateProfile, chooseProfile } = useProfiles();
  const { updateApp, setKioskLock } = useAppDocument();
  const store = useSessionStore();
  // Decided once: a profile this flow saves must not turn the remaining steps into a resume.
  const [steps] = useState(() => firstLaunchSteps(profiles.length > 0));
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [showEverything, setShowEverything] = useState(false);
  const [sessionChoice, setSessionChoice] = useState<SessionChoice>('off');
  const [hearing, setHearing] = useState<Hearing>('not-tried');
  const [kiosk, setKiosk] = useState(false);
  const [status, setStatus] = useState<StepStatus>({ kind: 'idle' });
  const busyRef = useRef(false);
  const busy = status.kind === 'saving' || status.kind === 'finishing';
  const step = steps[index] ?? 'kiosk';
  const isLast = index === steps.length - 1;
  const platform = usePlatform();
  const instruction = step === 'kiosk' && !platform.kioskLock ? GUIDED_ACCESS : INSTRUCTION[step];
  useSpeakOnShow(instruction);
  const languageChoices = useMemo(() => {
    const languages =
      typeof navigator === 'undefined'
        ? undefined
        : navigator.languages.length > 0
          ? navigator.languages
          : [navigator.language];
    return orderedLocales(detectPreferredLocale(languages));
  }, []);
  const languageHeading = useMemo(
    () => languageChoices.map((code) => LOCALE_NAMES[code]).join(' / '),
    [languageChoices],
  );

  const pickLanguage = async (nextLocale: Locale) => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      await changeLanguage(nextLocale);
      setStatus({ kind: 'idle' });
      setIndex((current) => current + 1);
    } finally {
      busyRef.current = false;
    }
  };

  const change = (update: Partial<ProfileDraft>, spoken: readonly (SpokenHandle | null)[] = []) => {
    if (busyRef.current) return;
    setDraft((current) => ({ ...current, ...update }));
    setStatus({ kind: 'idle' });
    const say = spoken.filter((handle): handle is SpokenHandle => handle !== null);
    if (say.length > 0) void audio.speakSequence(say);
  };

  /** Whether the profile is saved. A new one exists only once the list that names it is saved. */
  const saveProfile = async (): Promise<boolean> => {
    const profile = profileFromDraft(draft);
    if (profile === null) return false;
    const firstShelf = profile.band === 'band-3-5' && !showEverything;
    if (profileId !== null) {
      // Back from a later step: change the saved profile instead of adding a second one.
      updateProfile(profileId, () => profile);
      store.updateSettingsFor(profileId, { firstShelf });
      return true;
    }
    busyRef.current = true;
    setStatus({ kind: 'saving' });
    try {
      const created = await createProfile(profile);
      if (!created.ok) {
        setStatus({ kind: 'save-failed' });
        return false;
      }
      setProfileId(created.value.id);
      chooseProfile(created.value.id);
      store.updateSettingsFor(created.value.id, { firstShelf });
      setStatus({ kind: 'idle' });
      return true;
    } catch {
      setStatus({ kind: 'save-failed' });
      return false;
    } finally {
      busyRef.current = false;
    }
  };

  const next = async () => {
    if (busyRef.current) return;
    const lacking = missingChoice(step, draft);
    if (lacking !== null) {
      setStatus({ kind: 'missing', handle: MISSING[lacking] });
      void audio.speak(MISSING[lacking]);
      return;
    }
    if (step === 'band' && !(await saveProfile())) return;
    if (step === 'session' && profileId !== null) {
      store.updateSettingsFor(profileId, {
        sessionLengthMinutes: sessionChoice === 'off' ? null : Number(sessionChoice),
      });
    }
    if (!isLast) {
      setStatus({ kind: 'idle' });
      setIndex((current) => current + 1);
      return;
    }
    busyRef.current = true;
    setStatus({ kind: 'finishing' });
    try {
      // Kiosk lock is best effort; the flow finishes even if the window refuses it.
      if (kiosk) await setKioskLock(true);
      updateApp({ firstLaunchDone: true });
    } finally {
      busyRef.current = false;
    }
  };

  const playSound = (spoken: readonly SpokenHandle[]) => {
    audio.play('chime');
    void audio.speakSequence(spoken);
  };

  const headingHandle = instruction[0] ?? strings.animalHeading;
  const headingLine = step === 'language' ? null : audio.resolveLine([headingHandle], { locale });
  const headingText = headingLine === null ? languageHeading : tIn(headingHandle, headingLine.locale);

  return (
    <div className='wk-setup'>
      <header className='wk-setup-head'>
        {step !== 'language' && <ReplayButton handles={instruction} />}
        {/* A new heading per step takes focus as it appears, so keyboard and screen reader users
            begin each step at its question. */}
        <ScreenHeading
          key={step}
          className='wk-setup-heading'
          lang={headingLine === null ? undefined : LOCALE_TAGS[headingLine.locale]}
        >
          {headingText}
        </ScreenHeading>
      </header>

      <main className='wk-setup-body'>
        {step === 'language' && (
          <div className='wk-setup-languages'>
            {languageChoices.map((code) => (
              <Button
                key={code}
                variant='primary'
                className='wk-setup-language-button'
                data-language-choice={code}
                lang={LOCALE_TAGS[code]}
                onClick={() => void pickLanguage(code)}
              >
                {LOCALE_NAMES[code]}
              </Button>
            ))}
          </div>
        )}

        {step === 'animal' && (
          <ChoiceGroup
            legend={t(strings.animalLabel)}
            legendHidden
            layout='pictures'
            labels='reading'
            options={avatarOptions('var(--wk-setup-avatar)')}
            value={draft.avatarId}
            onValueChange={(avatarId) => change({ avatarId }, [avatarName(avatarId)])}
          />
        )}

        {step === 'color' && (
          <div className='wk-setup-stack'>
            <ChoiceGroup
              legend={t(strings.colorLabel)}
              legendHidden
              layout='pictures'
              labels='reading'
              options={colorOptions('var(--wk-setup-swatch)')}
              value={draft.colorId}
              onValueChange={(colorId) => change({ colorId }, [colorName(colorId)])}
            />
            <TextField
              className='wk-setup-name'
              label={t(strings.nameLabel)}
              hint={t(strings.nameHint)}
              value={draft.name}
              maxLength={MAX_PROFILE_NAME_LENGTH}
              autoComplete='off'
              autoCorrect='off'
              spellCheck={false}
              onChange={(event) => change({ name: event.currentTarget.value })}
            />
          </div>
        )}

        {step === 'band' && (
          <div className='wk-setup-stack wk-setup-band'>
            <p className='wk-setup-intro'>{t(strings.bandIntro)}</p>
            <ChoiceGroup
              legend={t(strings.bandLabel)}
              legendHidden
              layout='cards'
              labels='always'
              options={bandOptions()}
              value={draft.band}
              onValueChange={(band) => change({ band }, [bandName(band), bandAbout(band)])}
            />
            {draft.band === 'band-3-5' && (
              <div className='wk-setup-first-shelf'>
                <Switch
                  label={t(strings.firstShelfShowEverything)}
                  description={t(strings.firstShelfAbout)}
                  checked={showEverything}
                  onCheckedChange={setShowEverything}
                />
              </div>
            )}
          </div>
        )}

        {step === 'session' && (
          <div className='wk-setup-stack wk-setup-session'>
            <p className='wk-setup-intro'>{t(strings.sessionIntro)}</p>
            <SegmentedChoice<SessionChoice>
              label={t(strings.sessionLabel)}
              options={[
                { value: 'off', label: t(strings['session-off']) },
                ...SESSION_MINUTES.map((minutes) => ({
                  value: `${minutes}` as const,
                  label: t(strings[`session-${minutes}`]),
                })),
              ]}
              value={sessionChoice}
              onValueChange={setSessionChoice}
            />
            <p className='wk-setup-detail'>{t(strings.sessionNote)}</p>
          </div>
        )}

        {step === 'sound' && (
          <div className='wk-setup-stack wk-setup-sound'>
            <Button
              variant='primary'
              icon={<InterfaceIcon name='sound-on' />}
              onClick={() => {
                setHearing((current) => (current === 'not-tried' ? 'played' : current));
                playSound([strings.testSentence, strings.heardQuestion]);
              }}
            >
              {t(strings.playSound)}
            </Button>
            {hearing !== 'not-tried' && (
              <fieldset className='wk-setup-question'>
                <legend className='wk-setup-question-text'>{t(strings.heardQuestion)}</legend>
                <div className='wk-setup-actions'>
                  <Button disabled={busy} onClick={() => void next()}>
                    {t(strings.heardYes)}
                  </Button>
                  <Button
                    onClick={() => {
                      setHearing('not-heard');
                      playSound([strings.volumeHint, strings.testSentence, strings.heardQuestion]);
                    }}
                  >
                    {t(strings.heardNo)}
                  </Button>
                </div>
              </fieldset>
            )}
            <output className='wk-setup-hint'>{hearing === 'not-heard' ? t(strings.volumeHint) : ''}</output>
          </div>
        )}

        {step === 'kiosk' && (
          <div className='wk-setup-stack wk-setup-kiosk'>
            {platform.kioskLock ? (
              <>
                <Switch
                  label={t(strings.kioskLabel)}
                  description={t(strings.kioskAbout)}
                  checked={kiosk}
                  onCheckedChange={setKiosk}
                />
                <p className='wk-setup-detail'>{t(strings.kioskLimit)}</p>
              </>
            ) : (
              <>
                <p className='wk-setup-intro'>{t(platformStrings.guidedAbout)}</p>
                <p className='wk-setup-detail'>{t(platformStrings.guidedSteps)}</p>
              </>
            )}
            <div className='wk-setup-grown-ups'>
              <InterfaceIcon name='parent-corner' />
              <div>
                <p className='wk-setup-hint'>{t(strings.padlockAbout)}</p>
                <p className='wk-setup-detail'>{t(strings.pinAdvice)}</p>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className='wk-setup-foot'>
        <div>
          {index > 0 && (
            <Button
              disabled={busy}
              onClick={() => {
                if (busyRef.current) return;
                setStatus({ kind: 'idle' });
                setIndex((current) => Math.max(0, current - 1));
              }}
            >
              {t(strings.back)}
            </Button>
          )}
        </div>
        <ol className='wk-setup-dots' aria-hidden='true'>
          {steps.map((name, position) => (
            <li key={name} data-state={position < index ? 'done' : position === index ? 'current' : 'next'} />
          ))}
        </ol>
        <div className='wk-setup-next'>
          <output className='wk-setup-missing'>
            {status.kind === 'missing' ? t(status.handle) : status.kind === 'save-failed' ? t(strings.saveProblem) : ''}
          </output>
          {step !== 'language' && (
            <Button variant='primary' disabled={busy} onClick={() => void next()}>
              {t(isLast ? strings.finish : strings.next)}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
