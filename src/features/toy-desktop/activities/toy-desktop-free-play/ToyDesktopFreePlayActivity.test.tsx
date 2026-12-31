// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit, type FakeKitState } from '../../../../activityShell/testing/fakeKit.ts';
import { SAVE_PAUSE_MS } from '../../../../activityShell/timing.ts';
import { buildDesktop } from '../../model/build.ts';
import { nodeAtPath } from '../../model/fileSystem.ts';
import type { DesktopState } from '../../model/state.ts';
import { generateLevel } from './level.ts';
import { PAINTINGS_FOLDER } from './saving.ts';
import ToyDesktopFreePlayActivity from './ToyDesktopFreePlayActivity.tsx';

/** A notepad with a sentence that was never saved, on the child's own desktop. */
const noteText = (state: DesktopState) => {
  const app = state.windows[0]?.app;
  return app?.kind === 'notepad' ? app.editor.text : null;
};

const listed = async (paintings: Promise<readonly string[]>) => ({
  ok: true as const,
  value: (await paintings).map((id) => ({ id, createdAt: 0, updatedAt: 0 })),
});

function show(paintings: Promise<readonly string[]> = Promise.resolve([])) {
  const checkpointsAtSave: number[] = [];
  let value = buildDesktop({ windows: [{ app: 'notepad', text: 'I like frogs.' }] });
  const state: FakeKitState<DesktopState> = {
    get value() {
      return value;
    },
    loaded: true,
    update: (change) => {
      value = change(value);
      checkpointsAtSave.push(checkpoints());
    },
  };
  const fake = createFakeKit<DesktopState>({ state });
  const checkpoints = () => fake.calls.filter((call) => call.call === 'checkpoint').length;
  // The gallery is empty unless a test says otherwise, so no paintings join the desktop.
  const kit = {
    ...fake.kit,
    pictures: {
      ...fake.kit.pictures,
      list: () => listed(paintings),
    },
  };
  const view = render(
    <ToyDesktopFreePlayActivity level={generateLevel(1, 'band-6-8')} band={asLookBand('band-6-8')} kit={kit} />,
  );
  const get = (selector: string) => {
    const found = view.container.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
  };
  const wait = (ms: number) => {
    act(() => {
      fake.scheduler.advance(ms);
    });
  };
  return { fake, view, get, wait, checkpoints, checkpointsAtSave, saved: () => value };
}

describe('toy desktop free play and the session length', () => {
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
    vi.restoreAllMocks();
  });

  it('reaches a calm moment once a change is saved, and not while the child is typing', () => {
    const { get, wait, checkpoints, checkpointsAtSave } = show();
    fireEvent.keyDown(get('[data-window] textarea'), { key: 'A' });
    wait(SAVE_PAUSE_MS);
    expect([checkpointsAtSave, checkpoints()]).toEqual([[0], 0]);

    fireEvent.click(get('[data-window-control="minimize"]'));
    wait(SAVE_PAUSE_MS - 1);
    expect(checkpoints()).toBe(0);
    wait(1);
    // Saved first, then the check, so the closing screen never loses a change.
    expect([checkpointsAtSave, checkpoints()]).toEqual([[0, 0], 1]);
  });

  it('holds the check while a save dialog is open, and lets go when it closes', () => {
    const { fake, get } = show();
    fireEvent.click(get('[data-menu="file"]'));
    fireEvent.click(get('[data-command="save"]'));
    expect(fake.holds()).toBe(1);
    fireEvent.keyDown(get('[data-file-dialog="save-as"] input'), { key: 'Escape' });
    expect(fake.holds()).toBe(0);
  });
});

describe('toy desktop free play never loses the newest change', () => {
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
    vi.restoreAllMocks();
  });

  it('saves a change still waiting when the app quits or is hidden', async () => {
    const { fake, get, saved } = show();
    fireEvent.keyDown(get('[data-window] textarea'), { key: 'A' });
    expect(noteText(saved())).toBe('I like frogs.');
    expect(fake.work.pending()).toBe(true);
    await act(() => fake.work.finish());
    expect(noteText(saved())).toBe('I like frogs.A');
    expect(fake.work.pending()).toBe(false);
  });

  it('keeps the paintings that arrive while a change is waiting', async () => {
    const gallery = Promise.withResolvers<readonly string[]>();
    const { get, wait, saved } = show(gallery.promise);
    fireEvent.keyDown(get('[data-window] textarea'), { key: 'A' });
    await act(async () => {
      gallery.resolve(['pic-sun']);
    });
    wait(SAVE_PAUSE_MS);
    expect(noteText(saved())).toBe('I like frogs.A');
    expect(nodeAtPath(saved().fs, `${PAINTINGS_FOLDER}/Painting`)).toMatchObject({ kind: 'picture' });
  });
});

describe('free play pictures and background', () => {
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
    vi.restoreAllMocks();
  });

  it('opens the youngest band picture viewer on the newest painting and steps into sample pictures', async () => {
    let value = buildDesktop({ files: { Pictures: { Sunflower: { kind: 'picture', pictureId: 'sunflower' } } } });
    const state: FakeKitState<DesktopState> = {
      get value() {
        return value;
      },
      loaded: true,
      update: (change) => {
        value = change(value);
      },
    };
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:painting');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const fake = createFakeKit<DesktopState>({ state });
    const kit = {
      ...fake.kit,
      pictures: {
        ...fake.kit.pictures,
        list: () => listed(Promise.resolve(['pic-newest', 'pic-older'])),
        read: async () => ({ ok: true as const, value: new Uint8Array([1, 2, 3]) }),
      },
    };
    let container!: HTMLElement;
    await act(async () => {
      container = render(
        <ToyDesktopFreePlayActivity level={generateLevel(1, 'band-3-5')} band={asLookBand('band-3-5')} kit={kit} />,
      ).container;
    });
    const viewerIcon = container.querySelector<HTMLElement>('[data-desktop-icon="app:picture-viewer"]');
    if (viewerIcon === null) throw new Error('missing picture viewer icon');
    await act(async () => {
      fireEvent.click(viewerIcon);
    });
    expect(container.querySelector('[data-picture]')?.getAttribute('data-picture')).toBe('g-pic-newest');
    const next = container.querySelector<HTMLButtonElement>('[data-viewer-step="next"]');
    if (next === null) throw new Error('missing next button');
    await act(async () => {
      fireEvent.click(next);
    });
    expect(container.querySelector('[data-picture]')?.getAttribute('data-picture')).toBe('g-pic-older');
    await act(async () => {
      fireEvent.click(next);
    });
    expect(container.querySelector('[data-picture]')?.getAttribute('data-picture')).toBe('sunflower');
  });

  it('sets a picture as the desktop background and clears it when choosing a preset wallpaper', async () => {
    const start = buildDesktop({
      files: { Pictures: { Sunflower: { kind: 'picture', pictureId: 'sunflower' } } },
      windows: [{ file: 'Pictures/Sunflower' }, { app: 'settings' }],
    });
    const state: FakeKitState<DesktopState> = { value: start, loaded: true, update: () => undefined };
    const fake = createFakeKit<DesktopState>({ state });
    const kit = {
      ...fake.kit,
      pictures: {
        ...fake.kit.pictures,
        list: () => listed(Promise.resolve([])),
      },
    };
    let container!: HTMLElement;
    await act(async () => {
      container = render(
        <ToyDesktopFreePlayActivity level={generateLevel(1, 'band-6-8')} band={asLookBand('band-6-8')} kit={kit} />,
      ).container;
    });
    const viewer = container.querySelector<HTMLElement>('[data-app="picture-viewer"]');
    if (viewer === null) throw new Error('missing viewer');
    fireEvent.pointerDown(viewer);
    const viewMenu = container.querySelector<HTMLElement>('[data-menu="view"]');
    if (viewMenu === null) throw new Error('missing View menu');
    fireEvent.click(viewMenu);
    const useBg = container.querySelector<HTMLElement>('[data-command="use-as-background"]');
    if (useBg === null) throw new Error('missing Use as background');
    fireEvent.click(useBg);
    expect(container.querySelector('.td-screen')?.getAttribute('data-has-wallpaper-picture')).toBe('true');

    const pond = container.querySelector<HTMLElement>('[data-wallpaper-choice="pond"] input');
    if (pond === null) throw new Error('missing pond radio');
    fireEvent.click(pond);
    expect(container.querySelector('.td-screen')?.getAttribute('data-has-wallpaper-picture')).toBe('false');
  });
});
