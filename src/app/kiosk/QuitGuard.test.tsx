// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { strings as homeStrings } from '../home/strings.ts';
import { HOME_PATH } from '../paths.ts';
import { renderShell, savedProfiles } from '../testing/shellHarness.tsx';
import { quitWork } from './quitWork.ts';

const FOX = { id: 'fox-kid', avatarId: 'fox', colorId: 'sun', band: 'band-6-8' } as const;

let release = () => undefined as unknown;

afterEach(() => {
  release();
  cleanup();
});

/** A picture changed since it was last saved. */
function paint(): void {
  release();
  let unsaved = true;
  release = quitWork.hold({
    pending: () => unsaved,
    finish: async () => {
      unsaved = false;
      return true;
    },
  });
}

/** Whether the page asked the browser to hold the close. */
async function closeTab(): Promise<boolean> {
  const unload = new Event('beforeunload', { cancelable: true });
  await act(async () => {
    window.dispatchEvent(unload);
  });
  return unload.defaultPrevented;
}

describe('closing a browser tab', () => {
  it('protects newer work after the adult stayed on the page', async () => {
    const documents = savedProfiles([FOX], FOX.id);
    const harness = await renderShell(HOME_PATH, { documents, isElectron: false });
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    paint();
    expect(await closeTab()).toBe(true);
    paint();
    expect(await closeTab()).toBe(true);
    expect(harness.windowCalls).not.toContain('quit');
  });
});
