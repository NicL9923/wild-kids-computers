// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PAINT_STUDIO_PATH } from '../../features/paint-studio/paths.ts';
import type { DocumentName } from '../../core/platform/names.ts';
import type { Profile } from '../../core/storage/schemas.ts';
import { strings as homeStrings } from '../home/strings.ts';
import { strings as gateStrings } from '../parent-gate/strings.ts';
import { CLOSING_PATH, HOME_PATH, START_PATH } from '../paths.ts';
import { strings as choiceStrings } from '../profile-choice/strings.ts';
import { strings as shellStrings } from '../shell/strings.ts';
import { renderShell, savedProfiles, wordGateAnswer, type ShellHarness } from '../testing/shellHarness.tsx';
import { strings as closingStrings } from './strings.ts';

const FOX: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sun', band: 'band-6-8' };
const OWL: Profile = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-6-8' };
const FIVE_MINUTES = 5 * 60_000;

afterEach(cleanup);

/** What is saved once the fox has used up today's session, with `lastActive` chosen last. */
async function foxUsedUp(lastActive: Profile): Promise<Partial<Record<DocumentName, string>>> {
  const limited = savedProfiles([FOX, OWL], FOX.id, { sessionLengthMinutes: 5 });
  const first = await renderShell(HOME_PATH, { documents: limited });
  await screen.findByRole('navigation', { name: homeStrings.title.text });
  act(() => first.play(FIVE_MINUTES));
  await first.store.flush();
  act(() => first.store.chooseProfile(lastActive.id));
  await first.store.flush();
  const documents = Object.fromEntries(first.fake.documents);
  first.unmount();
  return documents;
}

/** Where the child ends up, and whether the home map spoke on the way there. */
async function arrival(harness: ShellHarness): Promise<{ path: string; mapSpoke: boolean }> {
  await screen.findByRole('heading', { level: 1, name: closingStrings.heading.text });
  const mapSpoke = harness.spoken().includes(homeStrings.instruction.id);
  return { path: harness.router.state.location.pathname, mapSpoke };
}

const CLOSED = { path: CLOSING_PATH, mapSpoke: false };

const choose = async (profile: Profile) => {
  await screen.findByRole('heading', { level: 1, name: choiceStrings.heading.text });
  const button = document.querySelector<HTMLElement>(`button[data-profile="${profile.id}"]`);
  if (button === null) throw new Error(`No button for ${profile.id}.`);
  fireEvent.click(button);
};

describe('a child whose session is used up', () => {
  it('goes to the closing screen when chosen after a sibling, while their things still load', async () => {
    const harness = await renderShell(START_PATH, { documents: await foxUsedUp(OWL) });
    await choose(FOX);
    expect(await arrival(harness)).toEqual(CLOSED);
  });

  it('goes back to the closing screen when "switch player" chooses the same child again', async () => {
    const harness = await renderShell(CLOSING_PATH, { documents: await foxUsedUp(FOX) });
    fireEvent.click(await screen.findByRole('button', { name: shellStrings.grownUps.text }));
    await screen.findByRole('dialog', { name: gateStrings['title-closing'].text });
    fireEvent.change(screen.getByLabelText(gateStrings.wordLabel.text), { target: { value: wordGateAnswer() } });
    fireEvent.click(screen.getByRole('button', { name: gateStrings.continue.text }));
    fireEvent.click(await screen.findByRole('button', { name: closingStrings.switchPlayer.text }));
    await choose(FOX);
    expect(await arrival(harness)).toEqual(CLOSED);
  });

  it.each([
    ['the home map', HOME_PATH],
    ['the paint studio', PAINT_STUDIO_PATH],
  ])('closes when the app opens straight onto %s', async (_screen, path) => {
    const harness = await renderShell(path, { documents: await foxUsedUp(FOX) });
    expect(await arrival(harness)).toEqual(CLOSED);
  });

  it('leaves the other child to play', async () => {
    const harness = await renderShell(START_PATH, { documents: await foxUsedUp(FOX) });
    await choose(OWL);
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    expect(harness.router.state.location.pathname).toBe(HOME_PATH);
  });
});

describe('a session that runs out on a screen', () => {
  it('leaves the child there until they move on', async () => {
    const documents = savedProfiles([FOX], FOX.id, { sessionLengthMinutes: 5 });
    const harness = await renderShell(HOME_PATH, { documents });
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    act(() => harness.play(FIVE_MINUTES));
    // Anything that draws the screen again must not count as arriving on it.
    act(() => harness.store.updateSettings({ muted: true }));
    await waitFor(() => expect(harness.store.getSnapshot().settings.muted).toBe(true));
    expect(harness.router.state.location.pathname).toBe(HOME_PATH);
    await act(() => harness.router.navigate({ to: PAINT_STUDIO_PATH }));
    await screen.findByRole('heading', { level: 1, name: closingStrings.heading.text });
  });
});
