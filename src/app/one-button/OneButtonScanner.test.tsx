// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import { documentNames } from '../../core/platform/names.ts';
import { appDocument, settingsDocument } from '../../core/storage/schemas.ts';
import { SessionProvider } from '../session/SessionProvider.tsx';
import { createSessionStore } from '../session/sessionStore.ts';
import { createFakeBridge } from '../session/testing/fakeBridge.ts';
import { OneButtonScanner } from './OneButtonScanner.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

describe('OneButtonScanner Done typing control', () => {
  it('shows Done typing while an editable field has focus and blurs it back into scanning when clicked', async () => {
    const profile = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' } as const;
    const fake = createFakeBridge({
      documents: {
        [documentNames.app]: JSON.stringify({
          ...appDocument.defaults(),
          firstLaunchDone: true,
          lastActiveProfileId: profile.id,
        }),
        [documentNames.profiles]: JSON.stringify({ version: 1, profiles: [profile] }),
        [documentNames.settings(profile.id)]: JSON.stringify({
          ...settingsDocument.defaults(),
          oneButtonPlay: true,
          oneButtonSpeed: 'fast',
        }),
      },
    });
    const audio = createAudioEngine({
      environment: {
        createContext: () => null,
        clipUrl: () => undefined,
        fetchClip: () => Promise.reject(new Error('no clips in unit tests')),
        now: () => 0,
      },
      sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
      testLog: false,
    });
    const store = createSessionStore({
      bridge: fake.bridge,
      audio,
      clock: { now: () => 0, monotonic: () => 0 },
    });
    await store.start();

    const { container, queryByRole } = render(
      <SessionProvider store={store}>
        <OneButtonScanner />
        <div className='wk-activity-screen' data-one-button='true'>
          <button type='button' data-control='exit'>
            Go back
          </button>
          <textarea aria-label='Note text' />
        </div>
      </SessionProvider>,
    );

    const textarea = container.querySelector('textarea');
    if (textarea === null) throw new Error('Missing textarea');
    expect(queryByRole('button', { name: strings.doneTyping.text })).toBeNull();

    act(() => {
      textarea.focus();
    });
    const doneTyping = await waitFor(() => {
      const btn = queryByRole('button', { name: strings.doneTyping.text });
      if (btn === null) throw new Error('Expected Done typing button');
      return btn;
    });
    expect(document.querySelector('[data-scan-current="true"]')).toBeNull();

    fireEvent.click(doneTyping);
    await waitFor(() => {
      expect(document.activeElement).not.toBe(textarea);
      expect(queryByRole('button', { name: strings.doneTyping.text })).toBeNull();
      expect(document.querySelector('[data-scan-current="true"]')?.getAttribute('data-control')).toBe('exit');
    });
  });
});
