// @vitest-environment jsdom
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioProvider } from '../audio/AudioProvider.tsx';
import type { AudioEngine } from '../audio/audioEngine.ts';
import { t } from '../core/strings/defineStrings.ts';
import { strings as controls } from '../core/strings/shared/controls.ts';
import { strings as feedback } from '../core/strings/shared/feedback.ts';
import countTheFlowers from '../features/early-learning/activities/count-the-flowers/activity.ts';
import { strings as earlyFinish } from '../features/early-learning/finish/strings.ts';
import { FinishScreen } from './FinishScreen.tsx';

afterEach(cleanup);

function makeAudio() {
  const spoken: string[][] = [];
  const audio: AudioEngine = {
    speak: async (handle) => {
      spoken.push([handle.id]);
    },
    speakSequence: async (handles) => {
      spoken.push(handles.map((handle) => handle.id));
    },
    speakLabel: async () => undefined,
    cancelSpeech: () => undefined,
    locale: 'en',
    setLocale: () => undefined,
    captionLocale: 'en',
    captionSpans: [],
    resolveLine: (handles) => ({ text: handles.map((h) => t(h)).join(' '), locale: 'en', spans: [] }),
    caption: '',
    onCaptionChange: () => () => undefined,
    isSpeaking: false,
    onSpeakingChange: () => () => undefined,
    speechSettled: async () => undefined,
    play: () => undefined,
    startContinuous: () => ({ set: () => undefined, stop: () => undefined }),
    setVolume: () => undefined,
    volume: { voice: 1, effects: 0.6, muted: false },
    onVolumeChange: () => () => undefined,
    testLog: undefined,
    dispose: async () => undefined,
  };
  return { audio, spoken };
}

describe('FinishScreen', () => {
  it('shows the game icon and plain finish line, speaks it after All done, and lets replay repeat it', async () => {
    const { audio, spoken } = makeAudio();
    const onPlayAgain = vi.fn<() => void>();
    const root = createRootRoute({
      component: () => (
        <AudioProvider engine={audio}>
          <FinishScreen definition={countTheFlowers} onPlayAgain={onPlayAgain} />
        </AudioProvider>
      ),
    });
    const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ['/finish'] }) });
    render(<RouterProvider router={router} />);

    expect(await screen.findByText(feedback.allDone.text)).toBeTruthy();
    expect(screen.getByText(earlyFinish['count-the-flowers'].text)).toBeTruthy();
    expect(document.querySelector('.wk-finish-game-icon')).not.toBeNull();
    expect(spoken).toEqual([[feedback.allDone.id, earlyFinish['count-the-flowers'].id]]);

    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(spoken).toEqual([
      [feedback.allDone.id, earlyFinish['count-the-flowers'].id],
      [feedback.allDone.id, earlyFinish['count-the-flowers'].id],
    ]);
  });
});
