// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Scheduler } from '../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../core/activityKit/scope.ts';
import { rgba } from '../../../core/paint/color.ts';
import { createDocument } from '../../../core/paint/document.ts';
import { createSurface } from '../../../core/paint/surface.ts';
import { paintEffects } from '../../../registry/paint.ts';
import {
  EFFECT_PREVIEW_BATCH_SIZE,
  EffectPanel,
  PagePanel,
  PickerPanel,
  StampPanel,
  YOUNGEST_CATEGORIES_PER_PAGE,
  YOUNGEST_PAGES_PER_PAGE,
  YOUNGEST_STAMPS_PER_PAGE,
  computePageCapacity,
} from './panels.tsx';
import * as previews from './previews.ts';

const RED = rgba(220, 38, 38);
const BLUE = rgba(37, 84, 199);

class StubImageData {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  constructor(data: Uint8ClampedArray, width: number, height: number) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
}

function createFakeFrames() {
  let nextId = 1;
  const pending = new Map<number, (time: number) => void>();
  const scheduler: Scheduler = {
    now: () => 0,
    monotonic: () => 0,
    setTimeout: () => () => undefined,
    setInterval: () => () => undefined,
    requestFrame(callback) {
      const id = nextId++;
      pending.set(id, callback);
      return () => {
        pending.delete(id);
      };
    },
  };
  return {
    scheduler,
    pendingCount: () => pending.size,
    flushOne() {
      const entry = pending.entries().next();
      if (entry.done) return false;
      const [id, callback] = entry.value;
      pending.delete(id);
      callback(0);
      return true;
    },
    flushAll() {
      while (pending.size > 0) this.flushOne();
    },
  };
}

function effectButton(id: string): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>(`button[data-effect="${id}"]`);
  if (button === null) throw new Error(`Missing effect button ${id}.`);
  return button;
}

const canvasPixels = new WeakMap<HTMLCanvasElement, Uint8ClampedArray>();

function renderedPreview(id: string): Uint8ClampedArray | undefined {
  const canvas = effectButton(id).querySelector('canvas');
  return canvas === null ? undefined : canvasPixels.get(canvas);
}

beforeEach(() => {
  vi.stubGlobal('ImageData', StubImageData);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const context = {
      putImageData: (image: ImageData) => canvasPixels.set(this, new Uint8ClampedArray(image.data)),
    };
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- jsdom has no 2D canvas; panel tests only call putImageData
    return context as unknown as CanvasRenderingContext2D;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function PickerHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type='button' onClick={() => setOpen(true)}>
        open picker
      </button>
      <button type='button' onClick={() => setOpen(false)}>
        other tool
      </button>
      {open && (
        <PickerPanel title='Choices' onClose={() => setOpen(false)}>
          <button type='button' aria-pressed='true'>
            choice one
          </button>
        </PickerPanel>
      )}
    </div>
  );
}

describe('PickerPanel focus restoration', () => {
  it('returns focus to the opener when closed with Escape while focus is inside the panel', () => {
    render(<PickerHarness />);
    const opener = screen.getByRole('button', { name: 'open picker' });
    opener.focus();
    fireEvent.click(opener);
    const choice = screen.getByRole('button', { name: 'choice one' });
    expect(document.activeElement).toBe(choice);

    fireEvent.keyDown(choice, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('does not steal focus back to the opener when focus already moved to an outside control', () => {
    render(<PickerHarness />);
    const opener = screen.getByRole('button', { name: 'open picker' });
    const outside = screen.getByRole('button', { name: 'other tool' });
    opener.focus();
    fireEvent.click(opener);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'choice one' }));

    outside.focus();
    fireEvent.click(outside);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(outside);
  });
});

describe('EffectPanel progressive and cached previews', () => {
  it('fills non-color previews progressively via scope.requestFrame and cancels on unmount', () => {
    const frames = createFakeFrames();
    const scope = createScope(frames.scheduler);
    const doc = createDocument(128, 80);
    const staticCount = paintEffects.filter((effect) => !previews.effectUsesColor(effect)).length;
    const { unmount } = render(
      <EffectPanel
        band='band-6-8'
        effects={paintEffects}
        doc={doc}
        version={0}
        scope={scope}
        color={RED}
        chosen={null}
        onPick={() => undefined}
        onClose={() => undefined}
      />,
    );

    const renderedStatic = () =>
      paintEffects.filter((effect) => !previews.effectUsesColor(effect) && renderedPreview(effect.id) !== undefined)
        .length;

    // Frame 0 renders the panel immediately without blocking on preview work.
    expect(renderedPreview('colorGlass')).toBeUndefined();
    expect(renderedStatic()).toBe(0);
    expect(frames.pendingCount()).toBe(1);

    // Frame 1 computes the shared base and shows color-dependent previews immediately.
    act(() => {
      frames.flushOne();
    });
    expect(renderedPreview('colorGlass')).toBeDefined();
    expect(renderedStatic()).toBe(0);
    expect(frames.pendingCount()).toBe(1);

    // Frame 2 computes the first batch of static effect previews.
    act(() => {
      frames.flushOne();
    });
    expect(renderedStatic()).toBe(Math.min(EFFECT_PREVIEW_BATCH_SIZE, staticCount));
    expect(frames.pendingCount()).toBe(1);

    // Unmounting mid-way cancels the pending frame instead of leaking work.
    unmount();
    expect(frames.pendingCount()).toBe(0);
    expect(scope.pending()).toBe(0);
  });

  it('does not recompute the base or non-color previews when color changes, while updating colorGlass', () => {
    const frames = createFakeFrames();
    const scope = createScope(frames.scheduler);
    const doc = createDocument(128, 80);
    const baseSpy = vi.spyOn(previews, 'effectPreviewBase');
    const previewSpy = vi.spyOn(previews, 'effectPreview');

    const { rerender } = render(
      <EffectPanel
        band='band-6-8'
        effects={paintEffects}
        doc={doc}
        version={0}
        scope={scope}
        color={RED}
        chosen={null}
        onPick={() => undefined}
        onClose={() => undefined}
      />,
    );
    act(() => {
      frames.flushAll();
    });
    const redGlass = renderedPreview('colorGlass');
    expect(redGlass).toBeDefined();
    expect(baseSpy).toHaveBeenCalledTimes(1);
    const staticCallsBefore = previewSpy.mock.calls.filter(([effect]) => !previews.effectUsesColor(effect)).length;
    expect(staticCallsBefore).toBe(paintEffects.filter((effect) => !previews.effectUsesColor(effect)).length);

    baseSpy.mockClear();
    previewSpy.mockClear();

    rerender(
      <EffectPanel
        band='band-6-8'
        effects={paintEffects}
        doc={doc}
        version={0}
        scope={scope}
        color={BLUE}
        chosen={null}
        onPick={() => undefined}
        onClose={() => undefined}
      />,
    );

    expect(baseSpy).not.toHaveBeenCalled();
    expect(previewSpy.mock.calls.map(([effect]) => effect.id)).toEqual(['colorGlass']);
    const blueGlass = renderedPreview('colorGlass');
    expect(blueGlass).toBeDefined();
    expect(Array.from(blueGlass ?? [])).not.toEqual(Array.from(redGlass ?? []));
    expect(frames.pendingCount()).toBe(0);
  });

  it('shows coloring-page mask lines and refreshes previews when version increments', () => {
    const frames = createFakeFrames();
    const scope = createScope(frames.scheduler);
    const doc = createDocument(128, 80);
    const mask = createSurface(128, 80, rgba(0, 0, 0, 0));
    // Solid dark band on the left side; flipping sideways moves it to the right.
    for (let y = 0; y < 80; y++) {
      for (let x = 0; x < 16; x++) mask.data.set([0, 0, 0, 255], (y * 128 + x) * 4);
    }
    doc.mask = mask;
    const baseSpy = vi.spyOn(previews, 'effectPreviewBase');

    const { rerender } = render(
      <EffectPanel
        band='band-6-8'
        effects={paintEffects}
        doc={doc}
        version={1}
        scope={scope}
        color={RED}
        chosen={null}
        onPick={() => undefined}
        onClose={() => undefined}
      />,
    );
    act(() => {
      frames.flushAll();
    });

    const flippedWithMask = renderedPreview('flipSideways');
    expect(flippedWithMask).toBeDefined();
    // Pixel at (120, 40) mirrors from (7, 40), which is the black mask line.
    const mirroredOffset = (40 * 128 + 120) * 4;
    expect(
      Array.from((flippedWithMask ?? new Uint8ClampedArray()).subarray(mirroredOffset, mirroredOffset + 4)),
    ).toEqual([0, 0, 0, 255]);

    // Mutate the paint layer in place (as History does on stroke/undo/startOver) and bump version.
    for (let i = 0; i < doc.paint.data.length; i += 4) doc.paint.data.set([20, 180, 90, 255], i);
    baseSpy.mockClear();

    rerender(
      <EffectPanel
        band='band-6-8'
        effects={paintEffects}
        doc={doc}
        version={2}
        scope={scope}
        color={RED}
        chosen={null}
        onPick={() => undefined}
        onClose={() => undefined}
      />,
    );

    // Stale static previews are cleared immediately until the new frames finish.
    expect(renderedPreview('flipSideways')).toBeUndefined();
    expect(baseSpy).not.toHaveBeenCalled();

    act(() => {
      frames.flushAll();
    });
    expect(baseSpy).toHaveBeenCalledTimes(1);
    const refreshed = renderedPreview('flipSideways');
    expect(refreshed).toBeDefined();
    // The mask line stays black at (120, 40), while open paper at (40, 40) shows the new green paint.
    expect(Array.from((refreshed ?? new Uint8ClampedArray()).subarray(mirroredOffset, mirroredOffset + 4))).toEqual([
      0, 0, 0, 255,
    ]);
    const greenOffset = (40 * 128 + 40) * 4;
    expect(Array.from((refreshed ?? new Uint8ClampedArray()).subarray(greenOffset, greenOffset + 4))).toEqual([
      20, 180, 90, 255,
    ]);
  });
});

const stampButtonCount = () => document.querySelectorAll('.wk-paint-grid[data-kind="stamps"] button').length;
const pageButtonCount = () => document.querySelectorAll('.wk-paint-grid[data-kind="pages"] button').length;

describe('youngest band paging without scrolling (PR-I5)', () => {
  it('pages categories and stamps by available height, reserving pager room when items overflow', () => {
    // 1024x640 with larger text and captions leaves ~284px inside the panel body.
    const cats = computePageCapacity({
      availableWidth: 234,
      availableHeight: 284,
      cols: 3,
      minCols: 3,
      cellWidth: 72,
      cellHeight: 76,
      gap: 6,
      pagerHeight: 76,
      itemCount: 13,
      fallbackPerPage: YOUNGEST_CATEGORIES_PER_PAGE,
    });
    expect(cats.cols).toBe(3);
    expect(cats.rows).toBe(2);
    expect(cats.perPage).toBe(6);

    // Tighter height drops to 1 row so buttons + pager never clip.
    const tight = computePageCapacity({
      availableWidth: 234,
      availableHeight: 200,
      cols: 3,
      minCols: 3,
      cellWidth: 72,
      cellHeight: 76,
      gap: 6,
      pagerHeight: 76,
      itemCount: 13,
      fallbackPerPage: YOUNGEST_CATEGORIES_PER_PAGE,
    });
    expect(tight.rows).toBe(1);
    expect(tight.perPage).toBe(3);

    // Tall container fits every item with no pager needed.
    const tall = computePageCapacity({
      availableWidth: 234,
      availableHeight: 600,
      cols: 3,
      minCols: 3,
      cellWidth: 72,
      cellHeight: 76,
      gap: 6,
      pagerHeight: 76,
      itemCount: 13,
      fallbackPerPage: YOUNGEST_CATEGORIES_PER_PAGE,
    });
    expect(tall.perPage).toBe(13);
  });

  it('pages stamps and categories, and resets stamps to page 1 on category change', () => {
    render(
      <StampPanel
        band='band-3-5'
        chosen='dog'
        onPick={() => undefined}
        onCategory={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(stampButtonCount()).toBe(YOUNGEST_STAMPS_PER_PAGE);
    expect(document.querySelectorAll('.wk-paint-categories button').length).toBe(YOUNGEST_CATEGORIES_PER_PAGE);

    const stampPager = document.querySelector('[data-pager="stamps"]');
    const catPager = document.querySelector('[data-pager="categories"]');
    if (!(stampPager instanceof HTMLElement) || !(catPager instanceof HTMLElement)) {
      throw new Error('Expected separate pagers for categories and stamps.');
    }

    const nextStampPage = stampPager.querySelector('button[aria-label="Next page"]');
    if (!(nextStampPage instanceof HTMLButtonElement)) throw new Error('Expected stamp Next page button.');
    fireEvent.click(nextStampPage);
    expect(stampPager.querySelector('button[aria-label="Page before"]')?.getAttribute('aria-disabled')).toBe('false');

    // Page categories until "Computers and tools" is visible.
    while (screen.queryByRole('button', { name: 'Computers and tools' }) === null) {
      const next = catPager.querySelector('button[aria-label="Next page"]');
      if (!(next instanceof HTMLButtonElement) || next.getAttribute('aria-disabled') === 'true') {
        throw new Error('Could not reach Computers and tools category.');
      }
      fireEvent.click(next);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Computers and tools' }));
    expect(stampButtonCount()).toBe(YOUNGEST_STAMPS_PER_PAGE);
    expect(stampPager.querySelector('button[aria-label="Page before"]')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('pages coloring pages six at a time for band-3-5', () => {
    render(<PagePanel band='band-3-5' onPick={() => undefined} onClose={() => undefined} />);
    expect(pageButtonCount()).toBe(YOUNGEST_PAGES_PER_PAGE);

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(pageButtonCount()).toBeGreaterThan(0);
    expect(pageButtonCount()).toBeLessThanOrEqual(YOUNGEST_PAGES_PER_PAGE);
  });

  it('keeps the chosen stamp visible when opening or resizing into a smaller measured page capacity', () => {
    const callbacks: Array<() => void> = [];
    let currentWidth = 430;
    let currentHeight = 280;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private cb: () => void;
        constructor(cb: () => void) {
          this.cb = cb;
          callbacks.push(cb);
        }
        observe() {
          this.cb();
        }
        disconnect() {}
      },
    );
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.classList.contains('wk-paint-stamp-layout')) {
        return new DOMRect(0, 0, currentWidth, currentHeight);
      }
      if (this.classList.contains('wk-paint-size-probe')) {
        return new DOMRect(0, 0, 72, 12);
      }
      return new DOMRect(0, 0, 0, 0);
    });

    // Rabbit is on Animals page 2 when only 6 stamps fit (1024x640 with larger text and captions).
    render(
      <StampPanel
        band='band-3-5'
        chosen='rabbit'
        onPick={() => undefined}
        onCategory={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(document.querySelector('[data-stamp="rabbit"]')).not.toBeNull();

    // Grow to desktop (12 stamps fit) then shrink back to 1024x640 (6 stamps fit): rabbit stays visible!
    currentWidth = 800;
    currentHeight = 520;
    act(() => {
      for (const cb of callbacks) cb();
    });
    expect(document.querySelector('[data-stamp="rabbit"]')).not.toBeNull();

    currentWidth = 430;
    currentHeight = 280;
    act(() => {
      for (const cb of callbacks) cb();
    });
    expect(document.querySelector('[data-stamp="rabbit"]')).not.toBeNull();
    rectSpy.mockRestore();
  });
});
