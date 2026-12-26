// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { strings as parentStrings } from '../../app/parent-corner/strings.ts';
import { strings as profileStrings } from '../../app/profiles/strings.ts';
import { SessionProvider } from '../../app/session/SessionProvider.tsx';
import { createSessionStore } from '../../app/session/sessionStore.ts';
import { createFakeBridge } from '../../app/session/testing/fakeBridge.ts';
import { BridgeError } from '../../core/platform/bridge.ts';
import { documentNames } from '../../core/platform/names.ts';
import { appDocument, profilesDocument, settingsDocument, type Profile } from '../../core/storage/schemas.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { ParentNotes } from './ParentNotes.tsx';

afterEach(cleanup);

const CHILD: Profile = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8', name: 'Sam' };
const HIDDEN_FOR_YOUNG = allActivityModules
  .map((m) => m.definition)
  .filter((d) => (d.area === 'robot-painter' || d.area === 'toy-desktop') && d.bands.includes('band-3-5'))
  .map((d) => d.id);

async function mountNotes(documents: Record<string, string>) {
  const fake = createFakeBridge({ documents });
  const store = createSessionStore({ bridge: fake.bridge });
  await store.start();
  store.chooseProfile(CHILD.id);
  await waitFor(() => expect(store.getSnapshot().activeProfile?.id).toBe(CHILD.id));
  render(
    <SessionProvider store={store}>
      <ParentNotes journal={{ completed: [], confirmed: [], days: {}, pages: {} }} update={(j) => j} />
    </SessionProvider>,
  );
  return { fake, store };
}

describe('ParentNotes band switching', () => {
  it.each(['settings', 'profiles'] as const)(
    'saves visibility before band and keeps the old band on %s write failure across restart',
    async (failingDoc) => {
      const settingsName = documentNames.settings(CHILD.id);
      const initialDocs: Record<string, string> = {
        [documentNames.app]: JSON.stringify({
          ...appDocument.defaults(),
          firstLaunchDone: true,
          lastActiveProfileId: CHILD.id,
        }),
        [documentNames.profiles]: JSON.stringify({ ...profilesDocument.defaults(), profiles: [CHILD] }),
        [settingsName]: JSON.stringify({
          ...settingsDocument.defaults(),
          hiddenActivities: HIDDEN_FOR_YOUNG,
          shownActivities: [],
        }),
      };
      const mounted = await mountNotes(initialDocs);
      const events: string[] = [];
      const failTarget = failingDoc === 'settings' ? settingsName : documentNames.profiles;
      const originalWrite = mounted.fake.bridge.documents.write.bind(mounted.fake.bridge.documents);
      mounted.fake.bridge.documents.write = async (name, text) => {
        events.push(name);
        if (name === failTarget) throw new BridgeError('io', 'write failed');
        return originalWrite(name, text);
      };

      const targetBtn = screen.getByRole('button', { name: profileStrings['band-band-3-5'].text });
      fireEvent.click(targetBtn);

      await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(parentStrings.saveProblem.text));
      expect(mounted.store.getSnapshot().activeProfile?.band).toBe('band-6-8');
      expect(
        screen.getByRole('button', { name: profileStrings['band-band-6-8'].text }).getAttribute('aria-pressed'),
      ).toBe('true');
      expect(events).toEqual(failingDoc === 'settings' ? [settingsName] : [settingsName, documentNames.profiles]);

      // Restart from disk and verify old band persisted.
      cleanup();
      const restarted = await mountNotes(Object.fromEntries(mounted.fake.documents.entries()));
      expect(restarted.store.getSnapshot().activeProfile?.band).toBe('band-6-8');
    },
  );
});
