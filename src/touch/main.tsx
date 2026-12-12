import { ArrowLeft, Plus, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installInputGuards } from '../app/inputGuards.ts';
import { ParentGateProvider, useParentGate } from '../app/parent-gate/ParentGate.tsx';
import { avatarName } from '../app/profiles/profileChoices.tsx';
import { strings as labels } from '../app/profiles/strings.ts';
import { SessionProvider } from '../app/session/SessionProvider.tsx';
import {
  useActiveProfile,
  useAppDocument,
  useProfiles,
  useSessionStatus,
  useThemeSettings,
} from '../app/session/sessionHooks.ts';
import { createSessionStore } from '../app/session/sessionStore.ts';
import { useSpeakOnShow } from '../app/shell/Instruction.tsx';
import { strings as shell } from '../app/shell/strings.ts';
import { ThemeRoot } from '../app/theme/ThemeRoot.tsx';
import { AudioProvider, useAudio, useMute } from '../audio/AudioProvider.tsx';
import { createAppAudio } from '../audio/createAppAudio.ts';
import { Avatar } from '../components/ui/Avatar.tsx';
import { AVATAR_IDS } from '../components/ui/avatars.ts';
import { Button } from '../components/ui/Button.tsx';
import { BANDS, type Band } from '../core/bands.ts';
import { t } from '../core/strings/defineStrings.ts';
import { FieldGuide } from '../features/field-guide/FieldGuide.tsx';
import { strings } from '../features/field-guide/strings.ts';
import { getBridge } from '../platform/getBridge.ts';
import '../styles/index.css';
import './touch.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing root');
installInputGuards(document);
const audio = createAppAudio({ underTest: false });
const session = createSessionStore({ bridge: getBridge(), audio });
void session.start();
window.addEventListener('pagehide', () => void session.flush());
const pick = [strings.people];
const help = [strings.trouble];
const setup = [strings.adult];

function Players() {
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
            <Button aria-label={t(strings.back)} onClick={() => setCanAdd(false)}>
              <ArrowLeft />
            </Button>
          )}
          <h1>{t(strings.title)}</h1>
          <Button aria-label={t(strings.listen)} onClick={() => void voice.speakSequence(handles)}>
            <RotateCcw />
          </Button>
          <Button aria-pressed={muted} aria-label={t(shell.mute)} onClick={toggle}>
            {muted ? <VolumeX /> : <Volume2 />}
          </Button>
        </header>
        <p>{t(handles[0] ?? strings.people)}</p>
        {unavailable ? (
          <Button onClick={() => void session.retryStart()}>{t(strings.reopen)}</Button>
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
                {avatarName(p.avatarId)?.text}
              </Button>
            ))}
            {avatarId && (
              <Button
                onClick={() =>
                  void gate('field-guide').then((ok) => {
                    if (ok) setCanAdd(true);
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

function TouchApp() {
  const theme = useThemeSettings();
  const status = useSessionStatus();
  const profile = useActiveProfile();
  const { chooseProfile } = useProfiles();
  if (status === 'loading') return null;
  return (
    <ThemeRoot settings={theme}>
      <ParentGateProvider>
        {status === 'ready' && profile ? (
          <FieldGuide profile={profile} key={profile.id} exit={() => chooseProfile(null)} />
        ) : (
          <Players />
        )}
      </ParentGateProvider>
    </ThemeRoot>
  );
}
createRoot(container).render(
  <StrictMode>
    <SessionProvider store={session}>
      <AudioProvider engine={audio}>
        <TouchApp />
      </AudioProvider>
    </SessionProvider>
  </StrictMode>,
);
