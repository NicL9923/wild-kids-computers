// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from '../audio/audioEngine.ts';
import { AudioProvider } from '../audio/AudioProvider.tsx';
import { CONTINUOUS } from '../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../audio/sfx/oneShots.ts';
import { ParentGateProvider } from '../app/parent-gate/ParentGate.tsx';
import { strings as labels } from '../app/profiles/strings.ts';
import { SessionProvider } from '../app/session/SessionProvider.tsx';
import { createSessionStore } from '../app/session/sessionStore.ts';
import { createFakeBridge } from '../app/session/testing/fakeBridge.ts';
import { savedProfiles, wordGateAnswer } from '../app/testing/shellHarness.tsx';
import { BridgeError } from '../core/platform/bridge.ts';
import type { Profile } from '../core/storage/schemas.ts';
import { strings } from '../features/field-guide/strings.ts';
import { Players } from './Players.tsx';
import { strings as controls } from '../core/strings/shared/controls.ts';

function createHarness(profiles: readonly Profile[]) {
  const fake = createFakeBridge({ documents: savedProfiles(profiles, null) });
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
  const store = createSessionStore({ bridge: fake.bridge, audio });
  return { fake, store, audio };
}

async function mountPlayers(profiles: readonly Profile[]) {
  const harness = createHarness(profiles);
  await harness.store.start();
  render(
    <SessionProvider store={harness.store}>
      <AudioProvider engine={harness.audio}>
        <ParentGateProvider>
          <Players />
        </ParentGateProvider>
      </AudioProvider>
    </SessionProvider>,
  );
  return harness;
}

afterEach(() => {
  cleanup();
});

describe('touch Players', () => {
  it('renders a saved profile name and falls back to the avatar name when unnamed', async () => {
    await mountPlayers([
      { id: 'p1', avatarId: 'fox', colorId: 'sky', band: 'band-3-5', name: 'Milo' },
      { id: 'p2', avatarId: 'bear', colorId: 'fern', band: 'band-6-8' },
    ]);

    expect(screen.getByRole('button', { name: 'Milo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: labels['avatar-bear'].text })).toBeTruthy();
  });

  it('announces save failure as an alert and clears it on retry', async () => {
    const harness = await mountPlayers([]);

    // Fail the first profiles write at the bridge boundary; hold the second in flight.
    let resolveSecondWrite: (() => void) | undefined;
    const originalWrite = harness.fake.bridge.documents.write.bind(harness.fake.bridge.documents);
    const writeSpy = vi
      .spyOn(harness.fake.bridge.documents, 'write')
      .mockImplementationOnce(async (name, text) => {
        if (name === 'profiles') throw new BridgeError('io', 'disk full');
        return originalWrite(name, text);
      })
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveSecondWrite = resolve;
          }),
      );

    fireEvent.click(screen.getByRole('button', { name: labels['band-band-3-5'].text }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(strings.trouble.text);

    // Retrying clears role="alert" immediately while the new request is still in flight.
    fireEvent.click(screen.getByRole('button', { name: labels['band-band-3-5'].text }));
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(writeSpy).toHaveBeenCalledTimes(2));

    await act(async () => {
      resolveSecondWrite?.();
    });

    await waitFor(() => {
      expect(harness.store.getSnapshot().profiles).toHaveLength(1);
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('clears save failure alert when clicking Back', async () => {
    const harness = await mountPlayers([{ id: 'p1', avatarId: 'fox', colorId: 'sky', band: 'band-3-5', name: 'Milo' }]);
    vi.spyOn(harness.fake.bridge.documents, 'write').mockRejectedValueOnce(new BridgeError('io', 'disk full'));

    // Open the parent gate and pass it using the digits from the word prompt.
    fireEvent.click(screen.getByRole('button', { name: strings.newPlayer.text }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: wordGateAnswer() } });
    const submit = dialog.querySelector('button[type="submit"]');
    if (submit === null) throw new Error('Expected submit button in parent gate dialog');
    fireEvent.click(submit);

    const bandButton = await screen.findByRole('button', { name: labels['band-band-3-5'].text });
    fireEvent.click(bandButton);
    expect((await screen.findByRole('alert')).textContent).toBe(strings.trouble.text);

    fireEvent.click(screen.getByRole('button', { name: controls.goBack.text }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText(strings.people.text)).toBeTruthy();
  });
});
