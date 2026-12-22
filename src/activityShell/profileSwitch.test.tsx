// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { quitWork } from '../app/kiosk/quitWork.ts';
import { json, renderShell, savedProfiles } from '../app/testing/shellHarness.tsx';
import { documentNames } from '../core/platform/names.ts';
import { buildDesktop } from '../features/toy-desktop/model/build.ts';
import { desktopStateSchema } from '../features/toy-desktop/model/schema.ts';
import { ACTIVITY_PATH } from './paths.ts';

/**
 * A save still waiting when the player changes. It belongs to the child who made the change,
 * whoever plays by the time it is written.
 */

const fox = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' } as const;
const owl = { id: 'owl-kid', avatarId: 'owl', colorId: 'leaf', band: 'band-6-8' } as const;
const ACTIVITY = 'toy-desktop-free-play';
const desktopOf = (id: string) => documentNames.activity(id, ACTIVITY);
const saved = (text: string) => json({ version: 1, state: buildDesktop({ windows: [{ app: 'notepad', text }] }) });
const savedDocument = z.object({ state: desktopStateSchema });
/** The notepad on screen, with either child's words. */
const textarea = () => screen.getByDisplayValue(/^(fox|owl)/);

beforeAll(async () => {
  await import('../features/toy-desktop/activities/toy-desktop-free-play/ToyDesktopFreePlayActivity.tsx');
}, 60_000);

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Fox is at the desktop with a letter typed that is still waiting to be saved. */
async function foxTyping() {
  const shell = await renderShell(ACTIVITY_PATH(ACTIVITY), {
    documents: {
      ...savedProfiles([fox, owl], fox.id),
      [desktopOf(fox.id)]: saved('fox'),
      [desktopOf(owl.id)]: saved('owl'),
    },
  });
  await waitFor(textarea);
  fireEvent.keyDown(textarea(), { key: 'A' });
  expect(quitWork.pending()).toBe(true);
  const noteOf = (id: string) => {
    const text = shell.fake.documents.get(desktopOf(id));
    if (text === undefined) return null;
    const app = savedDocument.parse(JSON.parse(text)).state.windows[0]?.app;
    return app?.kind === 'notepad' ? app.editor.text : null;
  };
  return { ...shell, noteOf };
}

describe('a save waiting when the player changes', () => {
  it('goes to the child who made the change, not to the next player', async () => {
    const { store, noteOf } = await foxTyping();
    await act(async () => store.chooseProfile(owl.id));
    await act(() => store.flush());
    expect(noteOf(fox.id)).toBe('foxA');
    expect(noteOf(owl.id)).toBe('owl');
  });

  it('goes to the child who made the change when the next one was already in view', async () => {
    const { store, noteOf } = await foxTyping();
    await act(async () => store.viewProfile(owl.id));
    await act(() => store.flush());
    await act(async () => store.chooseProfile(owl.id));
    // The next child gets a visit of their own, with their own desktop.
    await waitFor(() => expect(screen.getByDisplayValue('owl')).toBeDefined());
    await act(() => store.flush());
    expect(noteOf(fox.id)).toBe('foxA');
    expect(noteOf(owl.id)).toBe('owl');
  });

  it('is saved for its child when the player is cleared', async () => {
    const { store, noteOf } = await foxTyping();
    await act(async () => store.chooseProfile(null));
    await act(() => store.flush());
    expect(noteOf(fox.id)).toBe('foxA');
  });

  it('is dropped when its child is removed', async () => {
    const { store, fake, noteOf } = await foxTyping();
    await act(async () => expect((await store.deleteProfile(fox.id)).ok).toBe(true));
    await act(() => store.flush());
    await waitFor(() => expect(fake.calls).toContain(`documents.removeProfile ${fox.id}`));
    expect(noteOf(fox.id)).toBeNull();
    expect(noteOf(owl.id)).toBe('owl');
  });
});
