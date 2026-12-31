// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MODULE_PLACES } from '../../core/activityKit/moduleIds.ts';
import { documentNames } from '../../core/platform/names.ts';
import { settingsDocument } from '../../core/storage/schemas.ts';
import { HOME_PATH } from '../paths.ts';
import { renderShell, savedProfiles } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';

const CHILD = { id: 'kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;

afterEach(cleanup);

describe('HomeScreen hiding and zero-places fallback', () => {
  it('hides hidden places from the map and hides Field Guide when hidden', async () => {
    await renderShell(HOME_PATH, {
      documents: savedProfiles([CHILD], CHILD.id, {
        hiddenModules: { places: ['paint-studio', 'field-guide', 'robot-painter'], groups: [], topics: [] },
      }),
    });
    expect(document.querySelector('[data-place="paint-studio"]')).toBeNull();
    expect(document.querySelector('[data-place="robot-painter"]')).toBeNull();
    expect(document.querySelector('.wk-guide-launch')).toBeNull();
    expect(document.querySelector('[data-place="early-learning"]')).not.toBeNull();
  });

  it('shows a short spoken line asking for a grown-up when zero places are eligible, and changes no saved settings', async () => {
    const allHidden = { places: [...MODULE_PLACES], groups: [], topics: [] };
    const shell = await renderShell(HOME_PATH, {
      documents: savedProfiles([CHILD], CHILD.id, { hiddenModules: allHidden }),
    });
    expect(await screen.findByText(strings.askGrownUp.text)).toBeTruthy();
    await waitFor(() => expect(shell.spoken()).toContain(strings.askGrownUp.id));
    expect(document.querySelectorAll('[data-place]')).toHaveLength(0);
    // Saved settings are never mutated by the fallback.
    const saved = settingsDocument.schema.parse(
      JSON.parse(shell.fake.documents.get(documentNames.settings(CHILD.id)) ?? '{}'),
    );
    expect(saved.hiddenModules.places).toEqual([...MODULE_PLACES].toSorted());
  });
});
