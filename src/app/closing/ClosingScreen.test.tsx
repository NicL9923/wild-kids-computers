// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { strings as homeStrings } from '../home/strings.ts';
import { strings as gateStrings } from '../parent-gate/strings.ts';
import { strings as shellStrings } from '../shell/strings.ts';
import { renderShell, savedProfiles, wordGateAnswer } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';
import { MORE_TIME_MS } from './useSessionLimit.ts';
import { strings as controls } from '../../core/strings/shared/controls.ts';

afterEach(cleanup);

const FOX = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
const FIVE_MINUTES = 5 * 60_000;

async function atLimit() {
  const harness = await renderShell('/home', { documents: savedProfiles([FOX], FOX.id, { sessionLengthMinutes: 5 }) });
  await screen.findByRole('navigation', { name: homeStrings.title.text });
  harness.play(FIVE_MINUTES);
  return harness;
}

function passGate() {
  fireEvent.change(screen.getByLabelText(gateStrings.wordLabel.text), { target: { value: wordGateAnswer() } });
  fireEvent.click(screen.getByRole('button', { name: gateStrings.continue.text }));
}

describe('closing screen', () => {
  it('replaces the next screen once the limit is reached, speaks one calm sentence, and cannot be left', async () => {
    const harness = await atLimit();
    fireEvent.click(screen.getByRole('button', { name: homeStrings['place-paint-studio'].text }));
    await screen.findByRole('heading', { level: 1, name: strings.heading.text });
    expect(harness.router.state.location.pathname).toBe('/closing');
    expect(harness.spoken()).toContain(strings.heading.id);
    // Replay and the grown-ups' control: no way back for the child, and nothing that counts.
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      controls.replay.text,
      shellStrings.grownUps.text,
    ]);
    const said = () => harness.spoken().filter((id) => id === strings.heading.id).length;
    const before = said();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    await waitFor(() => expect(said()).toBe(before + 1));

    act(() => harness.router.history.back());
    await waitFor(() => expect(harness.router.state.location.pathname).toBe('/closing'));
  });

  it('gives a little more time behind the gate, then the limit comes back after it', async () => {
    const harness = await atLimit();
    await act(() => harness.router.navigate({ to: '/closing' }));
    fireEvent.click(await screen.findByRole('button', { name: shellStrings.grownUps.text }));
    await screen.findByRole('dialog', { name: gateStrings['title-closing'].text });
    passGate();
    const choices = await screen.findByRole('dialog', { name: strings.choicesTitle.text });
    expect(choices.textContent).toContain(strings.choicesAbout.text);
    expect(choices.textContent).not.toContain(strings.switchPlayer.text.toLowerCase());
    fireEvent.click(screen.getByRole('button', { name: strings.moreTime.text }));
    await screen.findByRole('navigation', { name: homeStrings.title.text });

    harness.play(MORE_TIME_MS - 1);
    fireEvent.click(screen.getByRole('button', { name: homeStrings['place-robot-painter'].text }));
    await waitFor(() => expect(harness.router.state.location.pathname).toBe('/area/robot-painter'));
    harness.play(1);
    await act(() => harness.router.navigate({ to: '/home' }));
    await screen.findByRole('heading', { level: 1, name: strings.heading.text });
  });

  it('stays on home after granting more time when 20 minutes past the limit on closing', async () => {
    const harness = await atLimit();
    await act(() => harness.router.navigate({ to: '/closing' }));
    await screen.findByRole('heading', { level: 1, name: strings.heading.text });
    harness.play(20 * 60_000);

    fireEvent.click(screen.getByRole('button', { name: shellStrings.grownUps.text }));
    await screen.findByRole('dialog', { name: gateStrings['title-closing'].text });
    passGate();
    fireEvent.click(await screen.findByRole('button', { name: strings.moreTime.text }));
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    expect(harness.router.state.location.pathname).toBe('/home');

    harness.play(MORE_TIME_MS - 1);
    fireEvent.click(screen.getByRole('button', { name: homeStrings['place-robot-painter'].text }));
    await waitFor(() => expect(harness.router.state.location.pathname).toBe('/area/robot-painter'));
    harness.play(1);
    await act(() => harness.router.navigate({ to: '/home' }));
    await screen.findByRole('heading', { level: 1, name: strings.heading.text });
  });

  it('closes the app after saving when the grown-up chooses to', async () => {
    const harness = await atLimit();
    await act(() => harness.router.navigate({ to: '/closing' }));
    fireEvent.click(await screen.findByRole('button', { name: shellStrings.grownUps.text }));
    passGate();
    fireEvent.click(await screen.findByRole('button', { name: strings.closeApp.text }));
    await waitFor(() => expect(harness.windowCalls).toEqual(['quit']));
  });

  it('stays shut when the gate is cancelled', async () => {
    const harness = await atLimit();
    await act(() => harness.router.navigate({ to: '/closing' }));
    fireEvent.click(await screen.findByRole('button', { name: shellStrings.grownUps.text }));
    fireEvent.click(await screen.findByRole('button', { name: gateStrings.cancel.text }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('button', { name: strings.moreTime.text })).toBeNull();
    expect(harness.router.state.location.pathname).toBe('/closing');
  });

  it('lets a grown-up switch player when there are multiple profiles, and hides Close in browser mode', async () => {
    const OWL = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-6-8', name: 'Ada' } as const;
    const harness = await renderShell('/closing', {
      documents: savedProfiles([FOX, OWL], FOX.id, { sessionLengthMinutes: 5 }),
      isElectron: false,
    });
    harness.play(FIVE_MINUTES);
    fireEvent.click(await screen.findByRole('button', { name: shellStrings.grownUps.text }));
    passGate();
    await screen.findByRole('button', { name: strings.moreTime.text });
    expect(screen.getByRole('dialog', { name: strings.choicesTitle.text }).textContent).toContain(
      strings.choicesAboutBrowserMany.text,
    );
    expect(screen.queryByRole('button', { name: strings.closeApp.text })).toBeNull();
    expect(screen.getByRole('button', { name: strings.parentCorner.text })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: strings.switchPlayer.text }));
    await waitFor(() => expect(harness.router.state.location.pathname).toBe('/'));
    expect(harness.store.getSnapshot().activeProfile).toBeNull();
  });

  it('mentions switching player in the desktop dialog description when multiple profiles exist', async () => {
    const OWL = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-6-8', name: 'Ada' } as const;
    const harness = await renderShell('/closing', {
      documents: savedProfiles([FOX, OWL], FOX.id, { sessionLengthMinutes: 5 }),
      isElectron: true,
    });
    harness.play(FIVE_MINUTES);
    fireEvent.click(await screen.findByRole('button', { name: shellStrings.grownUps.text }));
    passGate();
    const choices = await screen.findByRole('dialog', { name: strings.choicesTitle.text });
    expect(choices.textContent).toContain(strings.choicesAboutMany.text);
    expect(screen.getByRole('button', { name: strings.switchPlayer.text })).toBeTruthy();
    expect(screen.getByRole('button', { name: strings.closeApp.text })).toBeTruthy();
  });
});
