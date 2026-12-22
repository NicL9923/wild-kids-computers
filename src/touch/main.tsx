import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CaptionLine } from '../app/captions/CaptionLine.tsx';
import { installInputGuards } from '../app/inputGuards.ts';
import { ParentGateProvider } from '../app/parent-gate/ParentGate.tsx';
import { SessionProvider } from '../app/session/SessionProvider.tsx';
import { useActiveProfile, useProfiles, useSessionStatus, useThemeSettings } from '../app/session/sessionHooks.ts';
import { createSessionStore } from '../app/session/sessionStore.ts';
import { ThemeRoot } from '../app/theme/ThemeRoot.tsx';
import { AudioProvider } from '../audio/AudioProvider.tsx';
import { createAppAudio } from '../audio/createAppAudio.ts';
import { FieldGuide } from '../features/field-guide/FieldGuide.tsx';
import { getBridge } from '../platform/getBridge.ts';
import '../styles/index.css';
import { Players } from './Players.tsx';
import './touch.css';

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
        <CaptionLine />
      </ParentGateProvider>
    </ThemeRoot>
  );
}

const container = document.getElementById('root');
if (!container) throw new Error('Missing root');
installInputGuards(document);
const audio = createAppAudio({ underTest: false });
const session = createSessionStore({ bridge: getBridge(), audio });
void session.start();
window.addEventListener('pagehide', () => void session.flush());
createRoot(container).render(
  <StrictMode>
    <SessionProvider store={session}>
      <AudioProvider engine={audio}>
        <TouchApp />
      </AudioProvider>
    </SessionProvider>
  </StrictMode>,
);
