import { ArrowLeft, Plus, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { useParentGate } from '../app/parent-gate/ParentGate.tsx';
import { avatarName } from '../app/profiles/profileChoices.tsx';
import { strings as labels } from '../app/profiles/strings.ts';
import { useAppDocument, useProfiles, useSessionStatus, useSessionStore } from '../app/session/sessionHooks.ts';
import { useSpeakOnShow } from '../app/shell/Instruction.tsx';
import { useAudio, useMute } from '../audio/AudioProvider.tsx';
import { Avatar } from '../components/ui/Avatar.tsx';
import { AVATAR_IDS } from '../components/ui/avatars.ts';
import { Button } from '../components/ui/Button.tsx';
import { BANDS, type Band } from '../core/bands.ts';
import { t } from '../core/strings/defineStrings.ts';
import { strings } from '../features/field-guide/strings.ts';
import { ScreenHeading } from '../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../core/strings/shared/controls.ts';

const pick = [strings.people];
const help = [strings.trouble];
const setup = [strings.adult];

export function Players() {
  const sessionStore = useSessionStore();
  const status = useSessionStatus();
  const { profiles, chooseProfile, createProfile, notOpened } = useProfiles();
  const { updateApp } = useAppDocument();
  const [canAdd, setCanAdd] = useState(false);
  const adding = canAdd || (status === 'needs-first-launch' && profiles.length === 0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [muted, toggle] = useMute();
  const voice = useAudio();
  const gate = useParentGate();
  const unavailable = status === 'unavailable';
  const handles = unavailable || notOpened || failed ? help : adding ? setup : pick;
  useSpeakOnShow(handles);
  const avatarId = AVATAR_IDS.find((id) => !profiles.some((p) => p.avatarId === id));
  async function add(band: Band) {
    if (!adding || !avatarId || busy) return;
    setFailed(false);
    setBusy(true);
    try {
      const created = await createProfile({ avatarId, band, colorId: 'sun' });
      if (!created.ok) {
        setFailed(true);
        return;
      }
      setCanAdd(false);
      updateApp({ firstLaunchDone: true });
      chooseProfile(created.value.id);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className='fg'>
      <div className='fg-body fg-stack'>
        <header className='fg-bar'>
          {adding && profiles.length > 0 && (
            <Button
              aria-label={t(controls.goBack)}
              onClick={() => {
                setFailed(false);
                setCanAdd(false);
              }}
            >
              <ArrowLeft />
            </Button>
          )}
          <ScreenHeading>{t(strings.title)}</ScreenHeading>
          <Button aria-label={t(controls.replay)} onClick={() => void voice.speakSequence(handles)}>
            <RotateCcw />
          </Button>
          <Button aria-pressed={muted} aria-label={t(controls.soundOff)} onClick={toggle}>
            {muted ? <VolumeX /> : <Volume2 />}
          </Button>
        </header>
        <p role={failed ? 'alert' : undefined}>{t(handles[0] ?? strings.people)}</p>
        {unavailable ? (
          <Button onClick={() => void sessionStore.retryStart()}>{t(strings.reopen)}</Button>
        ) : adding ? (
          <div className='fg-stack'>
            {avatarId && <Avatar avatarId={avatarId} />}
            {BANDS.map((band) => (
              <Button key={band} disabled={busy} onClick={() => void add(band)}>
                {t(labels[`band-${band}`])}
              </Button>
            ))}
          </div>
        ) : (
          <div className='fg-tiles'>
            {profiles.map((p) => (
              <Button
                className='fg-tile'
                key={p.id}
                onClick={() => {
                  updateApp({ firstLaunchDone: true });
                  chooseProfile(p.id);
                }}
              >
                <Avatar avatarId={p.avatarId} />
                {p.name?.trim() || avatarName(p.avatarId)?.text}
              </Button>
            ))}
            {avatarId && (
              <Button
                onClick={() =>
                  void gate('field-guide').then((ok) => {
                    if (ok) {
                      setFailed(false);
                      setCanAdd(true);
                    }
                    return;
                  })
                }
              >
                <Plus />
                {t(strings.newPlayer)}
              </Button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
