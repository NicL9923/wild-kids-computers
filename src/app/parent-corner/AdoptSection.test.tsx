// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { strings as profileStrings } from '../profiles/strings.ts';
import { strings } from './strings.ts';
import { FOX, openCorner, openTab, region } from './testing/openCorner.tsx';

afterEach(cleanup);

describe('pictures that belong to no child', () => {
  it('shows nothing when every saved picture has a child', async () => {
    const harness = await openCorner();
    await harness.fake.bridge.pictures.save(FOX.id, { png: new Uint8Array([1]), thumbnail: new Uint8Array([1]) });
    openTab('family');
    await screen.findByRole('region', { name: strings.children.text });
    expect(screen.queryByRole('region', { name: strings.orphans.text })).toBeNull();
  });

  it('brings them back as a child, who then has them', async () => {
    const harness = await openCorner();
    await harness.fake.bridge.pictures.save('lost-kid', {
      id: 'p1',
      png: new Uint8Array([1]),
      thumbnail: new Uint8Array([1]),
    });
    openTab('family');
    await screen.findByRole('region', { name: strings.orphans.text });
    const orphans = region(strings.orphans);
    expect(orphans.getByText(`${strings.orphanCount.text} 1`)).toBeTruthy();

    fireEvent.click(orphans.getByRole('button', { name: strings.adopt.text }));
    const dialog = within(await screen.findByRole('dialog', { name: strings.adoptTitle.text }));
    fireEvent.click(dialog.getByRole('radio', { name: profileStrings['avatar-hedgehog'].text }));
    fireEvent.click(dialog.getByRole('radio', { name: profileStrings['color-poppy'].text }));
    fireEvent.click(dialog.getByRole('radio', { name: new RegExp(profileStrings['band-band-6-8'].text) }));
    fireEvent.click(dialog.getByRole('button', { name: strings.save.text }));

    await waitFor(() => expect(screen.queryByRole('region', { name: strings.orphans.text })).toBeNull());
    const { profiles, activeProfile } = harness.store.getSnapshot();
    const adopted = profiles.find((profile) => profile.id === 'lost-kid');
    expect(adopted).toMatchObject({ avatarId: 'hedgehog', colorId: 'poppy', band: 'band-6-8' });
    expect(harness.fake.pictureIds('lost-kid', 'gallery')).toEqual(['p1']);
    expect(activeProfile?.id).toBe(FOX.id);
  });
});
