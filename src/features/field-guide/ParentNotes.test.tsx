// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { strings as profileStrings } from '../../app/profiles/strings.ts';
import { SessionProvider } from '../../app/session/SessionProvider.tsx';
import { createSessionStore } from '../../app/session/sessionStore.ts';
import { createFakeBridge } from '../../app/session/testing/fakeBridge.ts';
import { visibleActivitiesFor } from '../../core/activityKit/visibility.ts';
import { BridgeError } from '../../core/platform/bridge.ts';
import { documentNames } from '../../core/platform/names.ts';
import { appDocument, profilesDocument, settingsDocument, type Profile } from '../../core/storage/schemas.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { resolvedVisibilityFor } from '../../registry/activityVisibility.ts';
import { journalDocument } from '../../core/curriculum/journal.ts';
import { ParentNotes } from './ParentNotes.tsx';

afterEach(cleanup);

const CHILD: Profile = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8', name: 'Sam' };
const allDefinitions = allActivityModules.map((m) => m.definition);
const HIDDEN_FOR_YOUNG = allDefinitions
  .filter((d) => (d.area === 'robot-painter' || d.area === 'toy-desktop') && d.bands.includes('band-3-5'))
  .map((d) => d.id)
  .toSorted();

async function mountNotes(documents: Record<string, string>) {
  const fake = createFakeBridge({ documents });
  const store = createSessionStore({ bridge: fake.bridge });
  await store.start();
  store.chooseProfile(CHILD.id);
  await waitFor(() => expect(store.getSnapshot().activeProfile?.id).toBe(CHILD.id));
  render(
    <SessionProvider store={store}>
      <ParentNotes journal={journalDocument.defaults().state} update={(j) => j} />
    </SessionProvider>,
  );
  return { fake, store };
}

describe('ParentNotes band switching', () => {
  it('switches the band through updateProfile without writing settings, keeping every area non-empty after restart', async () => {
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
    const originalWrite = mounted.fake.bridge.documents.write.bind(mounted.fake.bridge.documents);
    mounted.fake.bridge.documents.write = async (name, text) => {
      if (name === settingsName) throw new BridgeError('io', 'write failed');
      return originalWrite(name, text);
    };

    const targetBtn = screen.getByRole('button', { name: profileStrings['band-band-3-5'].text });
    fireEvent.click(targetBtn);

    await waitFor(() => expect(mounted.store.getSnapshot().activeProfile?.band).toBe('band-3-5'));
    expect(targetBtn.getAttribute('aria-pressed')).toBe('true');
    await mounted.store.flush();

    // Restart from disk: band persisted, saved hiddenActivities stayed intact, and both areas have an open game.
    cleanup();
    const restarted = await mountNotes(Object.fromEntries(mounted.fake.documents.entries()));
    expect(restarted.store.getSnapshot().activeProfile?.band).toBe('band-3-5');
    expect(restarted.store.getSnapshot().settings.hiddenActivities).toEqual(HIDDEN_FOR_YOUNG);
    const resolved = resolvedVisibilityFor('band-3-5', restarted.store.getSnapshot().settings);
    expect(visibleActivitiesFor(allDefinitions, 'robot-painter', resolved)).toHaveLength(1);
    expect(visibleActivitiesFor(allDefinitions, 'toy-desktop', resolved)).toHaveLength(1);
  });
});
