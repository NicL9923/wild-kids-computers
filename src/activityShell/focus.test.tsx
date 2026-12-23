// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { strings as closingStrings } from '../app/closing/strings.ts';
import { strings as homeStrings } from '../app/home/strings.ts';
import { CLOSING_PATH, HOME_PATH, PARENT_CORNER_PATH, START_PATH } from '../app/paths.ts';
import { strings as cornerStrings } from '../app/parent-corner/strings.ts';
import { strings as gateStrings } from '../app/parent-gate/strings.ts';
import { strings as choiceStrings } from '../app/profile-choice/strings.ts';
import { renderShell, savedProfiles, wordGateAnswer } from '../app/testing/shellHarness.tsx';
import type { Profile } from '../core/storage/schemas.ts';
import { AREA_PATH } from './paths.ts';
import { strings } from './strings.ts';

const FOX: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sun', band: 'band-6-8' };
const OWL: Profile = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-9-12' };

afterEach(cleanup);

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });

const focused = () => document.activeElement;

const tiles = () => [...document.querySelectorAll<HTMLElement>('[data-activity-tile]')];

describe('where focus goes on a new screen', () => {
  it.each([
    ['the home map', HOME_PATH, homeStrings.title.text],
    ['an area', AREA_PATH('early-learning'), strings['early-learning'].text],
    ['"Who is playing?"', START_PATH, choiceStrings.heading.text],
    ['the closing screen', CLOSING_PATH, closingStrings.heading.text],
  ])('is the heading of %s', async (_screen, path, name) => {
    await renderShell(path, { documents: savedProfiles([FOX, OWL], FOX.id) });
    await expect.poll(focused).toBe(await heading(name));
  });

  it('is the heading of the parent corner once the gate is passed', async () => {
    await renderShell(PARENT_CORNER_PATH, { documents: savedProfiles([FOX], FOX.id) });
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText(gateStrings.wordLabel.text), { target: { value: wordGateAnswer() } });
    fireEvent.click(screen.getByRole('button', { name: gateStrings.continue.text }));
    await expect.poll(focused).toBe(await heading(cornerStrings.title.text));
  });

  it('is the tile the child came from when going back to an area, and the heading after a visit home', async () => {
    const harness = await renderShell(AREA_PATH('early-learning'), { documents: savedProfiles([FOX], FOX.id) });
    await heading(strings['early-learning'].text);
    const chosen = tiles()[2];
    if (chosen === undefined) throw new Error('The area has fewer than three activities.');
    const id = chosen.getAttribute('data-activity-tile');
    fireEvent.click(chosen);
    await waitFor(() => expect(tiles()).toEqual([]));

    await act(() => harness.router.navigate({ to: AREA_PATH('early-learning') }));
    await heading(strings['early-learning'].text);
    await waitFor(() => expect(document.activeElement?.getAttribute('data-activity-tile')).toBe(id));

    await act(() => harness.router.navigate({ to: HOME_PATH }));
    await heading(homeStrings.title.text);
    await act(() => harness.router.navigate({ to: AREA_PATH('early-learning') }));
    await expect.poll(focused).toBe(await heading(strings['early-learning'].text));
  });
});
