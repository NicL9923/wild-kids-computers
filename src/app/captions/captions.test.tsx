// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { documentNames } from '../../core/platform/names.ts';
import { settingsDocument, type Profile } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { useSettings } from '../session/sessionHooks.ts';
import { SessionProvider } from '../session/SessionProvider.tsx';
import { renderShell, savedProfiles } from '../testing/shellHarness.tsx';
import { strings as homeStrings } from '../home/strings.ts';
import { CaptionsControl } from './CaptionsControl.tsx';
import { strings } from './strings.ts';

const FOX: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sun', band: 'band-3-5' };

afterEach(cleanup);

const captionLine = () => document.querySelector('.wk-caption-line');

/** The control wired to the player, as the parent corner wires it to the child in view. */
function PlayerCaptions() {
  const { settings, updateSettings } = useSettings();
  return <CaptionsControl checked={settings.captions} onCheckedChange={(captions) => updateSettings({ captions })} />;
}

describe('the caption line', () => {
  it('shows nothing and takes no space unless the child has "Show the words" on', async () => {
    await renderShell('/home', { documents: savedProfiles([FOX], FOX.id) });
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    expect(captionLine()).toBeNull();
    expect(document.documentElement.hasAttribute('data-captions')).toBe(false);
  });

  it('shows the instruction as it is spoken, and keeps its place when speech stops', async () => {
    const harness = await renderShell('/home', { documents: savedProfiles([FOX], FOX.id, { captions: true }) });
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    await waitFor(() => expect(captionLine()?.textContent).toBe(harness.audio.caption));
    expect(harness.audio.caption).not.toBe('');
    expect(document.documentElement.hasAttribute('data-captions')).toBe(true);

    act(() => harness.audio.cancelSpeech());
    expect(captionLine()?.textContent).toBe('');
    harness.unmount();
    expect(document.documentElement.hasAttribute('data-captions')).toBe(false);
  });

  it('is turned on for the active child by its control, and saved', async () => {
    const harness = await renderShell('/home', { documents: savedProfiles([FOX], FOX.id) });
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    render(
      <SessionProvider store={harness.store}>
        <PlayerCaptions />
      </SessionProvider>,
    );
    const control = screen.getByRole('switch', { name: t(strings.showWords) });
    expect(control.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(control);
    expect(control.getAttribute('aria-checked')).toBe('true');
    await harness.store.flush();
    const saved = harness.fake.documents.get(documentNames.settings(FOX.id)) ?? '';
    expect(settingsDocument.schema.parse(JSON.parse(saved)).captions).toBe(true);
    expect(captionLine()).not.toBeNull();
  });
});
