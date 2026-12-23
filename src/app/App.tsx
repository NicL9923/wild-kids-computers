import { RouterProvider } from '@tanstack/react-router';
import { useState } from 'react';
import { AudioProvider } from '../audio/AudioProvider.tsx';
import type { AudioEngine } from '../audio/audioEngine.ts';
import { RootBoundary } from './RootBoundary.tsx';
import type { createAppRouter } from './router.ts';
import { SessionProvider } from './session/SessionProvider.tsx';
import type { SessionStore } from './session/sessionStore.ts';

interface AppProps {
  session: SessionStore;
  audio: AudioEngine;
  createRouter: () => ReturnType<typeof createAppRouter>;
}

/** The whole app, the same on every device. main.tsx builds its parts and renders this once. */
export function App({ session, audio, createRouter }: AppProps) {
  return (
    <SessionProvider store={session}>
      <AudioProvider engine={audio}>
        <RootBoundary>
          <Screens createRouter={createRouter} />
        </RootBoundary>
      </AudioProvider>
    </SessionProvider>
  );
}

/** Makes its router when it mounts, so a restart after an error gets a fresh one. */
function Screens({ createRouter }: Pick<AppProps, 'createRouter'>) {
  const [router] = useState(createRouter);
  return <RouterProvider router={router} />;
}
