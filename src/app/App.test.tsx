// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryHistory } from '@tanstack/react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from '../audio/audioEngine.ts';
import { CONTINUOUS } from '../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../audio/sfx/oneShots.ts';
import { App } from './App.tsx';
import { createAppRouter } from './router.ts';
import { createSessionStore } from './session/sessionStore.ts';
import { createFakeBridge } from './session/testing/fakeBridge.ts';
import { strings } from './shell/strings.ts';

afterEach(cleanup);

describe('App', () => {
  it('shows the spoken try-again screen when the app cannot render, and starts it again', async () => {
    // React reports the caught error to the console; the screen is what this test is about.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const audio = createAudioEngine({
      environment: {
        createContext: () => null,
        clipUrl: () => undefined,
        fetchClip: () => Promise.reject(new Error('No clips in unit tests.')),
        now: () => 0,
      },
      sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
      testLog: true,
    });
    const session = createSessionStore({ bridge: createFakeBridge().bridge, audio });
    void session.start();
    let broken = true;
    const createRouter = () => {
      if (broken) throw new Error('A screen could not be drawn.');
      return createAppRouter(createMemoryHistory({ initialEntries: ['/nowhere'] }));
    };

    render(<App session={session} audio={audio} createRouter={createRouter} />);
    expect(screen.getByRole('heading', { name: strings.appNotOpened.text })).toBeTruthy();
    expect((audio.testLog ?? []).map((entry) => entry.name)).toContain(strings.appNotOpened.id);

    broken = false;
    fireEvent.click(screen.getByRole('button', { name: strings.tryAgain.text }));
    expect(await screen.findByRole('heading', { name: strings.notFound.text })).toBeTruthy();
    expect(screen.queryByRole('button', { name: strings.tryAgain.text })).toBeNull();
  });
});
