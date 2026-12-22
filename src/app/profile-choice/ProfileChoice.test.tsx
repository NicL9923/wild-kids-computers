// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PROFILE_COLORS } from '../../components/ui/profileColors.ts';
import { MAX_PROFILES, type Profile } from '../../core/storage/schemas.ts';
import { emojiNames, numbers, shapes } from '../../core/strings/shared/index.ts';
import { PAINT_GALLERY_PATH } from '../../features/paint-studio/paths.ts';
import { strings as homeStrings } from '../home/strings.ts';
import { START_PATH } from '../paths.ts';
import { suggestedPair } from '../profiles/profileIdentity.ts';
import { strings as names } from '../profiles/strings.ts';
import { renderShell, savedProfiles, type ShellHarness } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const first = { id: 'a', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
const second = { ...first, id: 'b' };
const third = { ...first, id: 'c', colorId: 'fern' };

it('speaks the animal and mark once on hover and focus when animals repeat', async () => {
  const shell = await renderShell(START_PATH, { documents: savedProfiles([first, third], null) });
  await screen.findByRole('heading', { name: strings.heading.text });
  const button = screen.getByRole('button', { name: new RegExp(names['color-fern'].text) });
  await shell.audio.speechSettled();
  const before = shell.spoken().length;
  fireEvent.pointerOver(button);
  fireEvent.focus(button);
  await waitFor(() =>
    expect(shell.spoken().slice(before)).toEqual([names['avatar-fox'].id, names['color-fern'].id, emojiNames.leaf.id]),
  );
});

async function withGalleries(profiles: readonly Profile[]) {
  // jsdom implements neither route scrolling nor the object URL store for thumbnails.
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL() {
        return 'blob:thumbnail';
      }
      static override revokeObjectURL() {}
    },
  );
  const shell = await renderShell(START_PATH, { documents: savedProfiles(profiles, null) });
  const png = new Uint8Array([5, 8, 13]);
  for (const profile of profiles) {
    await shell.fake.bridge.pictures.save(profile.id, { id: profile.id, png, thumbnail: png });
  }
  return shell;
}

async function expectGallery(shell: ShellHarness, button: HTMLElement, pictureId: string) {
  fireEvent.click(button);
  await screen.findByRole('navigation', { name: homeStrings.title.text });
  await act(() => shell.router.navigate({ to: PAINT_GALLERY_PATH }));
  await waitFor(() => expect(screen.getAllByRole('listitem').map((card) => card.dataset.picture)).toEqual([pictureId]));
  await act(() => shell.router.navigate({ to: START_PATH }));
}

it('opens the right gallery for every animal and shape in a full list of unnamed children', async () => {
  const profiles: Profile[] = [];
  const choices = [];
  for (let index = 0; index < MAX_PROFILES; index++) {
    const pair = suggestedPair(profiles);
    const id = String(index);
    profiles.push({ ...pair, id, band: 'band-3-5' });
    choices.push({ id, avatar: pair.avatarId, shape: PROFILE_COLORS[pair.colorId] });
  }
  const shell = await withGalleries(profiles.toReversed());
  for (const { id, avatar, shape } of choices) {
    await screen.findByRole('heading', { name: strings.heading.text });
    const matches = screen
      .getAllByRole('button')
      .filter(
        (button) =>
          button.querySelector(`[data-avatar="${avatar}"]`) && button.querySelector(`[data-shape="${shape}"]`),
      );
    expect(matches).toHaveLength(1);
    const [button] = matches;
    if (button === undefined) throw new Error(`Expected one ${avatar} with a ${shape}`);
    await expectGallery(shell, button, id);
  }
});

it.each([{ profiles: [first, second] }, { profiles: [second, first] }])(
  'keeps matching saved choices tied to their own galleries in order $profiles.0.id first',
  async ({ profiles }) => {
    const shell = await withGalleries(profiles);
    for (const [profile, number] of [
      [first, numbers[1]],
      [second, numbers[2]],
    ] as const) {
      await screen.findByRole('heading', { name: strings.heading.text });
      const button = screen.getByRole('button', { name: new RegExp(names['color-sky'].text + '.*' + number.text) });
      await shell.audio.speechSettled();
      fireEvent.focus(button);
      await waitFor(() =>
        expect(shell.spoken().slice(-4)).toEqual([
          names['avatar-fox'].id,
          names['color-sky'].id,
          shapes.triangle.id,
          number.id,
        ]),
      );
      await expectGallery(shell, button, profile.id);
    }
    expect(shell.store.getSnapshot().profiles).toEqual(profiles);
  },
);
