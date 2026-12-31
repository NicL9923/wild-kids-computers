// @vitest-environment jsdom
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioProvider } from '../audio/AudioProvider.tsx';
import type { AudioEngine } from '../audio/audioEngine.ts';
import type { Band } from '../core/bands.ts';
import { t } from '../core/strings/defineStrings.ts';
import { strings as controls } from '../core/strings/shared/controls.ts';
import { strings as feedback } from '../core/strings/shared/feedback.ts';
import countTheFlowers from '../features/early-learning/activities/count-the-flowers/activity.ts';
import { strings as earlyFinish } from '../features/early-learning/finish/strings.ts';
import { strings as earlyTogether } from '../features/early-learning/together/strings.ts';
import { FinishScreen } from './FinishScreen.tsx';
import { strings as shellStrings } from './strings.ts';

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

function renderFinish(band?: Band) {
  const { audio, spoken } = makeAudio();
  const onPlayAgain = vi.fn<() => void>();
  const root = createRootRoute({
    component: () => (
      <AudioProvider engine={audio}>
        <FinishScreen
          definition={countTheFlowers}
          onPlayAgain={onPlayAgain}
          {...(band === undefined ? {} : { band })}
        />
      </AudioProvider>
    ),
  });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ['/finish'] }) });
  render(<RouterProvider router={router} />);
  return { spoken, onPlayAgain, router };
}

describe('FinishScreen', () => {
  it('shows the game icon and plain finish line, speaks it after All done, and lets replay repeat it', async () => {
    const { spoken } = renderFinish('band-6-8');

    expect(await screen.findByText(feedback.allDone.text)).toBeTruthy();
    expect(screen.getByText(earlyFinish['count-the-flowers'].text)).toBeTruthy();
    expect(document.querySelector('.wk-finish-game-icon')).not.toBeNull();
    expect(document.querySelector('[data-finish-together]')).toBeNull();
    expect(spoken).toEqual([[feedback.allDone.id, earlyFinish['count-the-flowers'].id]]);

    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(spoken).toEqual([
      [feedback.allDone.id, earlyFinish['count-the-flowers'].id],
      [feedback.allDone.id, earlyFinish['count-the-flowers'].id],
    ]);
  });

  it('speaks and quietly shows the try-together line for ages 3 to 5 without blocking leaving', async () => {
    const { spoken, onPlayAgain } = renderFinish('band-3-5');

    expect(await screen.findByText(feedback.allDone.text)).toBeTruthy();
    const together = document.querySelector('[data-finish-together="true"]');
    expect(together).not.toBeNull();
    expect(together?.textContent).toContain(shellStrings.tryWithGrownUp.text);
    expect(together?.textContent).toContain(earlyTogether['count-the-flowers'].text);
    expect(spoken).toEqual([
      [
        feedback.allDone.id,
        earlyFinish['count-the-flowers'].id,
        shellStrings.tryWithGrownUp.id,
        earlyTogether['count-the-flowers'].id,
      ],
    ]);

    // Replay repeats the whole sequence, including the try-together line.
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(spoken).toHaveLength(2);
    expect(spoken[1]).toEqual(spoken[0]);

    // Both Play again and Go back are immediately clickable, never delayed by the try-together line.
    const playAgain = screen.getByRole<HTMLButtonElement>('button', { name: shellStrings.playAgain.text });
    const goBack = screen.getByRole<HTMLButtonElement>('button', { name: shellStrings.goBack.text });
    expect(playAgain.disabled).toBe(false);
    expect(goBack.disabled).toBe(false);
    fireEvent.click(playAgain);
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
  });

  it.each(['band-6-8', 'band-9-12', 'band-13-17'] as const)('omits the try-together line for %s', async (band) => {
    const { spoken } = renderFinish(band);
    expect(await screen.findByText(feedback.allDone.text)).toBeTruthy();
    expect(document.querySelector('[data-finish-together]')).toBeNull();
    expect(spoken).toEqual([[feedback.allDone.id, earlyFinish['count-the-flowers'].id]]);
  });
});
