// @vitest-environment jsdom
import { asLookBand } from '../../../../core/bands.ts';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import { fakeLessonKit } from '../../lessons/harness/fakeLessonKit.ts';
import { buildDesktop, picture } from '../../model/build.ts';
import { ToyDesktop } from '../ToyDesktop.tsx';
import { useDesktop } from '../useDesktop.ts';

function SettingsHarness() {
  const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
  const fake = fakeLessonKit(scheduler);
  const desktop = useDesktop(
    () =>
      buildDesktop({
        files: { Pictures: { Sunflower: picture('sunflower') } },
        settings: { wallpaper: 'meadow', wallpaperPictureId: 'sunflower' },
        windows: [{ app: 'settings' }],
      }),
    asLookBand('band-9-12'),
  );
  return (
    <>
      <ToyDesktop desktop={desktop} kit={fake.kit} band={asLookBand('band-9-12')} />
      <output data-testid='wallpaper'>{desktop.state.settings.wallpaper}</output>
      <output data-testid='picture'>{desktop.state.settings.wallpaperPictureId ?? 'none'}</output>
    </>
  );
}

describe('SettingsApp wallpaper selection', () => {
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

  it('clears the preset radio while a picture background is active so Meadow can be re-selected', () => {
    const view = render(<SettingsHarness />);
    const meadow = view.container.querySelector<HTMLInputElement>(
      '[data-wallpaper-choice="meadow"] input[type="radio"]',
    );
    const pond = view.container.querySelector<HTMLInputElement>('[data-wallpaper-choice="pond"] input[type="radio"]');
    if (meadow === null || pond === null) throw new Error('missing wallpaper radios');

    expect(meadow.checked).toBe(false);
    expect(pond.checked).toBe(false);

    fireEvent.click(meadow);
    expect(view.getByTestId('wallpaper').textContent).toBe('meadow');
    expect(view.getByTestId('picture').textContent).toBe('none');
    expect(meadow.checked).toBe(true);
  });
});
