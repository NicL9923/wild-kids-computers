// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Profile } from '../../core/storage/schemas.ts';
import { strings as homeStrings } from '../home/strings.ts';
import { CLOSING_PATH, PARENT_CORNER_PATH, START_PATH } from '../paths.ts';
import { strings as choiceStrings } from '../profile-choice/strings.ts';
import { renderShell, savedProfiles } from '../testing/shellHarness.tsx';
import { strings as closingStrings } from './strings.ts';

const FOX: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sun', band: 'band-6-8' };
const OWL: Profile = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-9-12' };
const FIVE_MINUTES = 5 * 60_000;

const limited = () => savedProfiles([FOX, OWL], FOX.id, { sessionLengthMinutes: 5 });

afterEach(cleanup);

describe('what counts as play', () => {
  it.each([
    ['"Who is playing?"', START_PATH, choiceStrings.heading.text],
    ['the closing screen', CLOSING_PATH, closingStrings.heading.text],
  ])('does not count input on %s', async (_screen, path, heading) => {
    const harness = await renderShell(path, { documents: limited() });
    await screen.findByRole('heading', { level: 1, name: heading });
    act(() => harness.play(FIVE_MINUTES));
    expect(harness.store.playedMs()).toBe(0);
  });

  it('does not count a grown-up in the parent corner', async () => {
    const harness = await renderShell(PARENT_CORNER_PATH, { documents: limited() });
    await screen.findByRole('dialog');
    act(() => harness.play(FIVE_MINUTES));
    expect(harness.store.playedMs()).toBe(0);
  });

  it('counts play on the home map and stops when the child leaves it', async () => {
    const harness = await renderShell('/home', { documents: limited() });
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    act(() => harness.play(FIVE_MINUTES - 1));
    expect(harness.store.playedMs()).toBe(FIVE_MINUTES - 1);
    await act(() => harness.router.navigate({ to: START_PATH }));
    act(() => harness.play(FIVE_MINUTES));
    expect(harness.store.playedMs()).toBe(FIVE_MINUTES - 1);
  });

  it('closes on a restart once today is used up, after another child had the chance to be chosen', async () => {
    const first = await renderShell('/home', { documents: limited() });
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    act(() => first.play(FIVE_MINUTES));
    await first.store.flush();
    const documents = Object.fromEntries(first.fake.documents);
    first.unmount();

    const second = await renderShell(START_PATH, { documents });
    await screen.findByRole('heading', { level: 1, name: choiceStrings.heading.text });
    await act(() => second.router.navigate({ to: '/home' }));
    await waitFor(() => expect(second.router.state.location.pathname).toBe(CLOSING_PATH));
  });
});
