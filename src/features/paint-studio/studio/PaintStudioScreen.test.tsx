// @vitest-environment jsdom
import { PNG } from 'pngjs';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOME_PATH } from '../../../app/paths.ts';
import { quitWork } from '../../../app/kiosk/quitWork.ts';
import { systemScheduler } from '../../../core/activityKit/scheduler.ts';
import { platformFor } from '../../../platform/testing/appVisibility.ts';
import { renderShell, savedProfiles, type ShellHarness } from '../../../app/testing/shellHarness.tsx';
import { strings as shellStrings } from '../../../app/shell/strings.ts';
import { strings as startStrings } from '../../../app/start/strings.ts';
import { strings as colorNames } from '../../../core/strings/shared/colors.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../core/paint/document.ts';
import { BridgeError, type PictureStore } from '../../../core/platform/bridge.ts';
import { PAINT_GALLERY_PATH, PAINT_STUDIO_PATH } from '../paths.ts';
import { openPaintStudioWith } from '../startingPicture.ts';
import { strings } from '../strings.ts';
import { effectsFor } from './studioOptions.ts';
import { withTextChunk } from './pngText.ts';
import { WORKER_DEADLINES } from '../worker/effectRunner.ts';
import type { EffectRequest } from '../worker/protocol.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';

/**
 * The studio's way out when its worker goes quiet. The worker, the canvas codecs, and images are
 * the I/O edge here: jsdom has none of them, so each is a small stand-in. Everything else, from the
 * route blocker to the saver and the session store, is the real app.
 */

const fox = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-6-8' } as const;

/** What this thread's encoder does: answer with a tiny file, or never answer. */
let encodeHere: 'works' | 'hangs' = 'works';

const firstPixels = new WeakMap<HTMLCanvasElement, number[]>();
const canvasPixels = new WeakMap<HTMLCanvasElement, Uint8ClampedArray>();

class StubOffscreenCanvas {
  readonly width: number;
  readonly height: number;
  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }
  getContext() {
    const data = new Uint8ClampedArray(this.width * this.height * 4);
    return {
      canvas: this,
      putImageData: () => undefined,
      drawImage: (image: { pixel?: number[] }) => {
        if (image.pixel !== undefined) data.set(image.pixel);
      },
      getImageData: () => ({ data }),
    };
  }
  convertToBlob() {
    if (encodeHere === 'hangs') return new Promise(() => undefined);
    return Promise.resolve({ arrayBuffer: () => Promise.resolve(new Uint8Array([1, 2, 3]).buffer) });
  }
}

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

/** A worker that answers its warm-up and then never answers again, and counts what it was asked. */
class SilentWorker extends EventTarget {
  static encodes = 0;
  postMessage(request: EffectRequest): void {
    if (request.kind === 'warm') {
      queueMicrotask(() =>
        this.dispatchEvent(new MessageEvent('message', { data: { kind: 'ready', id: request.id } })),
      );
    } else if (request.kind === 'encode') SilentWorker.encodes += 1;
  }
  terminate(): void {}
}

// The studio and the gallery are lazy route modules. Under the full suite with coverage, their
// first transform can take seconds, so they load once here instead of inside a timed test.
beforeAll(async () => {
  await Promise.all([import('../PaintStudio.tsx'), import('../gallery/PaintGallery.tsx')]);
}, 60_000);

beforeEach(() => {
  encodeHere = 'works';
  SilentWorker.encodes = 0;
  vi.stubGlobal('ImageData', StubImageData);
  vi.stubGlobal('OffscreenCanvas', StubOffscreenCanvas);
  vi.stubGlobal('Worker', SilentWorker);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const context = {
      putImageData: (image: ImageData) => {
        firstPixels.set(this, Array.from(image.data.subarray(0, 4)));
        canvasPixels.set(this, new Uint8ClampedArray(image.data));
      },
      clearRect: () => {
        firstPixels.delete(this);
        canvasPixels.delete(this);
      },
    };
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- jsdom has no 2D canvas; studio tests only call putImageData and clearRect
    return context as unknown as CanvasRenderingContext2D;
  });
  vi.stubGlobal(
    'Image',
    class extends EventTarget {
      naturalWidth = 10;
      naturalHeight = 10;
      set src(_url: string) {
        queueMicrotask(() => this.dispatchEvent(new Event('load')));
      }
    },
  );
});

let platform: ReturnType<typeof platformFor> | undefined;

/** Starts the platform over the shell, so the app can be hidden and shown again. */
function onDevice(shell: ShellHarness) {
  platform = platformFor(shell.store, shell.fake.bridge.documents);
  return platform;
}

afterEach(() => {
  platform?.stop();
  platform = undefined;
  restoreDeadlines();
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/**
 * Fakes only the timeouts deadlines run on. jsdom 31.1+ schedules animation frames and focus fixup
 * through global `setTimeout` in `RenderingScheduler`; a frame scheduled while `setTimeout` is fake
 * leaves `#timer` pointing at a dead fake ID after `vi.useRealTimers()`, stalling later frames.
 */
const fakeDeadlines = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
function restoreDeadlines(): void {
  if (vi.isFakeTimers()) {
    // Let any pending jsdom RenderingScheduler frame (1000 / 60 ms) run and clear its `#timer`.
    vi.advanceTimersByTime(20);
    vi.useRealTimers();
  }
}

async function openStudioAndPaint(): Promise<ShellHarness> {
  const shell = await renderShell('/paint', { documents: savedProfiles([fox], fox.id) });
  await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
  const canvas = screen.getByRole('application', { name: strings.canvas.text });
  fireEvent.keyDown(canvas, { key: 'Enter' });
  fireEvent.keyDown(canvas, { key: 'ArrowRight' });
  return shell;
}

describe('leaving the studio while its worker never answers', { timeout: 20_000 }, () => {
  it('saves through this thread once the deadline passes, and leaves', async () => {
    const shell = await openStudioAndPaint();
    fakeDeadlines();
    let left = false;
    await act(async () => {
      void shell.router.navigate({ to: '/paint/gallery' }).then(() => (left = true));
      await Promise.resolve();
    });
    await act(() => vi.advanceTimersByTimeAsync(WORKER_DEADLINES.encode - 100));
    expect(left).toBe(false);
    await act(() => vi.advanceTimersByTimeAsync(200));
    // The gallery screen loads as its own module, which takes real time.
    restoreDeadlines();
    await waitFor(() => expect(left).toBe(true));
    expect(SilentWorker.encodes).toBe(1);
    expect(shell.router.state.location.pathname).toBe('/paint/gallery');
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toHaveLength(1);
  });

  it('stays, gives painting back, and says the picture is not saved when this thread cannot encode either', async () => {
    encodeHere = 'hangs';
    const shell = await openStudioAndPaint();
    fakeDeadlines();
    await act(async () => {
      void shell.router.navigate({ to: '/paint/gallery' });
      await Promise.resolve();
    });
    const canvas = screen.getByRole('application', { name: strings.canvas.text });
    expect(canvas.getAttribute('aria-busy')).toBe('true');
    await act(() => vi.advanceTimersByTimeAsync(WORKER_DEADLINES.encode + WORKER_DEADLINES.encodeHere + 100));
    expect(shell.router.state.location.pathname).toBe('/paint');
    expect(canvas.getAttribute('aria-busy')).toBe('false');
    expect(screen.getByText(strings.pictureNotSaved.text)).toBeDefined();
    expect(shell.spoken()).toContain(strings.pictureNotSaved.id);
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toEqual([]);
  });
});

const pictureId = 'saved-painting';
const savedPath = `${PAINT_STUDIO_PATH}?picture=${pictureId}`;
const bitmap = (pixel: number[]) => ({ width: DOCUMENT_WIDTH, height: DOCUMENT_HEIGHT, pixel, close: () => undefined });
function firstPaintPixel(canvas: HTMLElement) {
  const layer = canvas.querySelector('canvas[data-layer="paint"]');
  if (!(layer instanceof HTMLCanvasElement)) throw new Error('Missing paint layer');
  return firstPixels.get(layer);
}

describe('opening a saved picture', () => {
  it.each(['read', 'decode', 'mask'] as const)(
    'offers spoken recovery after a failed %s and retries the original',
    async (failure) => {
      const pixel = [16, 42, 88, 255];
      const file = new PNG({ width: 1, height: 1 });
      file.data.set(pixel);
      const png = new Uint8Array(PNG.sync.write(file));
      const decode = vi.fn<() => Promise<ReturnType<typeof bitmap>>>().mockResolvedValue(bitmap(pixel));
      if (failure === 'decode') decode.mockRejectedValueOnce(new Error('Failed to decode'));
      vi.stubGlobal('createImageBitmap', decode);
      const mask = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(new Response(null, { status: 404 }))
        .mockResolvedValueOnce(new Response(png));
      if (failure === 'mask') {
        vi.stubGlobal('fetch', mask);
        decode
          .mockResolvedValueOnce(bitmap(pixel))
          .mockResolvedValueOnce(bitmap(pixel))
          .mockResolvedValueOnce(bitmap([0, 0, 0, 0]));
      }
      const read = vi.fn<PictureStore['read']>();
      const shell = await renderShell(savedPath, {
        documents: savedProfiles([fox], fox.id),
        beforeStart(fake) {
          void fake.bridge.pictures.save(fox.id, {
            id: pictureId,
            png: failure === 'mask' ? withTextChunk(png, 'wkc-coloring-page', 'bee') : png,
            thumbnail: png,
          });
          read.mockImplementation(fake.bridge.pictures.read.bind(fake.bridge.pictures));
          fake.bridge.pictures.read = read;
          if (failure === 'read') read.mockRejectedValueOnce(new Error('Read failed'));
        },
      });
      await screen.findByRole('heading', { name: startStrings.unavailable.text });
      expect(screen.queryByRole('application', { name: strings.canvas.text })).toBeNull();
      expect(shell.spoken()).not.toContain(strings.instruction.id);
      expect(shell.spoken()).toContain(startStrings.unavailable.id);
      const previous = shell.spoken().length;
      fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
      expect(shell.spoken().slice(previous)).toContain(startStrings.unavailable.id);
      fireEvent.click(screen.getByRole('button', { name: shellStrings.tryAgain.text }));
      const canvas = await screen.findByRole('application', { name: strings.canvas.text });
      await waitFor(() => expect(canvas.getAttribute('aria-busy')).toBe('false'));
      expect(read).toHaveBeenLastCalledWith(fox.id, pictureId, 'picture');
      await waitFor(() => expect(firstPaintPixel(canvas)).toEqual(pixel));
      expect(mask).toHaveBeenCalledTimes(failure === 'mask' ? 2 : 0);
      expect(shell.spoken()).toContain(strings.instruction.id);
      expect(shell.fake.calls.filter((call) => call.startsWith('pictures.save'))).toHaveLength(1);
    },
  );

  it('opens the original from its only card even when the thumbnail is missing', async () => {
    const pixel = [20, 24, 32, 255];
    vi.stubGlobal('Worker', undefined);
    vi.stubGlobal('createImageBitmap', async () => bitmap(pixel));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:original');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
    const png = new Uint8Array(pixel);
    const shell = await renderShell(PAINT_GALLERY_PATH, {
      documents: savedProfiles([fox], fox.id),
      beforeStart(fake) {
        const pictures = fake.bridge.pictures;
        void pictures.save(fox.id, { id: pictureId, png, thumbnail: new Uint8Array() });
        const read = pictures.read.bind(pictures);
        pictures.read = async (profileId, id, file) => {
          if (file === 'thumbnail') throw new BridgeError('not-found', 'Missing thumbnail');
          return read(profileId, id, file);
        };
      },
    });
    const open = await screen.findByRole('button', { name: `${strings.openPicture.text} 1` });
    await waitFor(() => expect(open.querySelector('img')?.getAttribute('src')).toBe('blob:original'));
    expect(screen.queryByText(strings.noPictures.text)).toBeNull();
    fireEvent.click(open);
    const canvas = await screen.findByRole('application', { name: strings.canvas.text });
    expect(shell.router.state.location.search).toEqual({ picture: pictureId });
    await waitFor(() => expect(firstPaintPixel(canvas)).toEqual(pixel));
    expect(await shell.fake.bridge.pictures.read(fox.id, pictureId, 'picture')).toEqual(png);

    fireEvent.keyDown(canvas, { key: 'Enter' });
    fireEvent.keyDown(canvas, { key: 'ArrowRight' });
    await act(() => shell.router.navigate({ to: PAINT_GALLERY_PATH }));
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toEqual([pictureId]);
    expect(await shell.fake.bridge.pictures.read(fox.id, pictureId, 'picture')).not.toEqual(png);
  });

  it('starts a different sheet only when the child chooses new paper, even for a picture named new', async () => {
    const shell = await renderShell(`${PAINT_STUDIO_PATH}?picture=new`, { documents: savedProfiles([fox], fox.id) });
    await screen.findByRole('button', { name: shellStrings.tryAgain.text });
    fireEvent.click(screen.getByRole('button', { name: strings.newPicture.text }));
    await waitFor(() => expect(shell.router.state.location.search).toEqual({}));
    await screen.findByRole('application', { name: strings.canvas.text });
    expect(shell.spoken()).toContain(strings.instruction.id);
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toEqual([]);
  });

  it('can return to the gallery without creating a painting', async () => {
    const shell = await renderShell(savedPath, { documents: savedProfiles([fox], fox.id) });
    await screen.findByRole('button', { name: shellStrings.tryAgain.text });
    fireEvent.click(screen.getByRole('button', { name: strings.gallery.text }));
    await waitFor(() => expect(shell.router.state.location.pathname).toBe(PAINT_GALLERY_PATH));
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toEqual([]);
    expect(SilentWorker.encodes).toBe(0);
  });

  it('keeps a starting picture on screen without phantom saves or double speech under StrictMode', async () => {
    const startPath = openPaintStudioWith({
      kind: 'lines',
      width: DOCUMENT_WIDTH,
      height: DOCUMENT_HEIGHT,
      lines: [{ from: { x: 0, y: 0 }, to: { x: 40, y: 0 }, color: { r: 16, g: 42, b: 88, a: 255 }, width: 40 }],
    });
    const shell = await renderShell(startPath, { documents: savedProfiles([fox], fox.id), strictMode: true });
    const canvas = await screen.findByRole('application', { name: strings.canvas.text });
    await waitFor(() => expect(canvas.getAttribute('aria-busy')).toBe('false'));
    await waitFor(() => expect(firstPaintPixel(canvas)).toEqual([16, 42, 88, 255]));
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toEqual([]);
    expect(shell.fake.calls.filter((call) => call.startsWith('pictures.save'))).toEqual([]);
    expect(shell.spoken().filter((id) => id === strings.instruction.id)).toHaveLength(1);
  });
});

describe('studio locking across concurrent transitions', { timeout: 20_000 }, () => {
  it('blocks canvas input immediately while decoding a coloring page mask in openPage', async () => {
    const heldMask = Promise.withResolvers<Response>();
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => heldMask.promise),
    );
    await openStudioAndPaint();
    const canvas = screen.getByRole('application', { name: strings.canvas.text });
    fireEvent.click(screen.getByRole('button', { name: strings.coloringPages.text }));
    const firstPage = document.querySelector<HTMLButtonElement>('button[data-page]');
    if (firstPage === null) throw new Error('Expected a coloring page button.');
    fireEvent.click(firstPage);

    expect(canvas.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('button', { name: strings.undo.text }).hasAttribute('disabled')).toBe(true);
    // Input attempts while the mask is still decoding must be ignored.
    fireEvent.pointerDown(canvas, { button: 0, clientX: 50, clientY: 50, pointerId: 1 });
    fireEvent.keyDown(canvas, { key: 'Enter' });

    heldMask.resolve(new Response(null, { status: 404 }));
    await waitFor(() => expect(canvas.getAttribute('aria-busy')).toBe('false'));
  });

  it('keeps Exit enabled while switching paper so leaving mid-switch still saves and navigates home', async () => {
    const saveReply = Promise.withResolvers<void>();
    class FastWorker extends EventTarget {
      postMessage(request: EffectRequest): void {
        if (request.kind === 'warm') {
          queueMicrotask(() =>
            this.dispatchEvent(new MessageEvent('message', { data: { kind: 'ready', id: request.id } })),
          );
        } else if (request.kind === 'encode') {
          queueMicrotask(() =>
            this.dispatchEvent(
              new MessageEvent('message', {
                data: {
                  kind: 'encoded',
                  id: request.id,
                  png: new Uint8Array([1, 2, 3]),
                  thumbnail: new Uint8Array([4]),
                },
              }),
            ),
          );
        }
      }
      terminate(): void {}
    }
    vi.stubGlobal('Worker', FastWorker);

    const shell = await renderShell(PAINT_STUDIO_PATH, {
      documents: savedProfiles([fox], fox.id),
      beforeStart(fake) {
        const realSave = fake.bridge.pictures.save.bind(fake.bridge.pictures);
        fake.bridge.pictures.save = async (...args) => {
          await saveReply.promise;
          return realSave(...args);
        };
      },
    });
    await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
    const canvas = screen.getByRole('application', { name: strings.canvas.text });
    fireEvent.keyDown(canvas, { key: 'Enter' });
    fireEvent.keyDown(canvas, { key: 'ArrowRight' });

    const exitButton = screen.getByRole('button', { name: controls.backToMeadow.text });
    const newButton = screen.getByRole('button', { name: strings.newPicture.text });
    fireEvent.click(newButton);

    // Switching locks canvas and paper controls, but Exit stays clickable instead of dropping clicks.
    await waitFor(() => expect(newButton.hasAttribute('disabled')).toBe(true));
    expect(canvas.getAttribute('aria-busy')).toBe('true');
    expect(exitButton.hasAttribute('disabled')).toBe(false);

    fireEvent.click(exitButton);
    await waitFor(() => expect(exitButton.hasAttribute('disabled')).toBe(true));

    await act(async () => saveReply.resolve());
    await waitFor(() => expect(shell.router.state.location.pathname).toBe(HOME_PATH));
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toHaveLength(1);
  });

  it('waits for an in-flight whole-picture effect when leaving and stays locked until the save finishes', async () => {
    const effectReply = Promise.withResolvers<void>();
    const saveReply = Promise.withResolvers<void>();
    class ControlledWorker extends EventTarget {
      postMessage(request: EffectRequest): void {
        if (request.kind === 'warm') {
          queueMicrotask(() =>
            this.dispatchEvent(new MessageEvent('message', { data: { kind: 'ready', id: request.id } })),
          );
        } else if (request.kind === 'apply') {
          void effectReply.promise.then(() =>
            this.dispatchEvent(
              new MessageEvent('message', {
                data: { kind: 'result', id: request.id, pixels: new Uint8ClampedArray(request.pixels.length).fill(80) },
              }),
            ),
          );
        } else if (request.kind === 'encode') {
          queueMicrotask(() =>
            this.dispatchEvent(
              new MessageEvent('message', {
                data: {
                  kind: 'encoded',
                  id: request.id,
                  png: new Uint8Array([1, 2, 3]),
                  thumbnail: new Uint8Array([4]),
                },
              }),
            ),
          );
        }
      }
      terminate(): void {}
    }
    vi.stubGlobal('Worker', ControlledWorker);
    const wholeEffect = effectsFor(fox.band).find((item) => item.group === 'whole-picture');
    if (wholeEffect === undefined) throw new Error('Expected a whole-picture effect for band-6-8.');

    const shell = await renderShell(PAINT_STUDIO_PATH, {
      documents: savedProfiles([fox], fox.id),
      beforeStart(fake) {
        const realSave = fake.bridge.pictures.save.bind(fake.bridge.pictures);
        fake.bridge.pictures.save = async (...args) => {
          await saveReply.promise;
          return realSave(...args);
        };
      },
    });
    await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
    const canvas = screen.getByRole('application', { name: strings.canvas.text });
    // Paint a stroke first so the picture is unsaved.
    fireEvent.keyDown(canvas, { key: 'Enter' });
    fireEvent.keyDown(canvas, { key: 'ArrowRight' });

    // Trigger a whole-picture effect from the Effects panel.
    fireEvent.click(screen.getByRole('button', { name: 'Effects' }));
    const effectButton = document.querySelector<HTMLButtonElement>(`button[data-effect="${wholeEffect.id}"]`);
    if (effectButton === null) throw new Error(`Missing effect button ${wholeEffect.id}.`);
    fireEvent.click(effectButton);
    await waitFor(() => expect(screen.getByTestId('effect-busy')).toBeDefined());
    expect(canvas.getAttribute('aria-busy')).toBe('true');

    // Click Gallery while the effect is still running.
    const exitButton = screen.getByRole('button', { name: controls.backToMeadow.text });
    const galleryButton = screen.getByRole('button', { name: strings.gallery.text });
    const newButton = screen.getByRole('button', { name: strings.newPicture.text });
    const pagesButton = screen.getByRole('button', { name: strings.coloringPages.text });
    fireEvent.click(galleryButton);

    await waitFor(() => expect(galleryButton.hasAttribute('disabled')).toBe(true));
    expect(exitButton.hasAttribute('disabled')).toBe(true);
    expect(newButton.hasAttribute('disabled')).toBe(true);
    expect(pagesButton.hasAttribute('disabled')).toBe(true);
    expect(shell.router.state.location.pathname).toBe('/paint');

    // Finish the effect while the save is still held: busy overlay clears, but leaving keeps canvas locked.
    await act(async () => effectReply.resolve());
    await waitFor(() => expect(screen.queryByTestId('effect-busy')).toBeNull());
    expect(canvas.getAttribute('aria-busy')).toBe('true');
    expect(galleryButton.hasAttribute('disabled')).toBe(true);
    expect(shell.router.state.location.pathname).toBe('/paint');

    // Release the save and confirm navigation completes with the picture stored.
    await act(async () => saveReply.resolve());
    await waitFor(() => expect(shell.router.state.location.pathname).toBe(PAINT_GALLERY_PATH));
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toHaveLength(1);
  });
});

describe('single open panel including the color mixer', { timeout: 20_000 }, () => {
  it('closes any open stage panel when opening the color mixer, and closes the mixer when opening a stage panel', async () => {
    await openStudioAndPaint();
    const mixButton = screen.getByRole('button', { name: strings.mixColor.text });

    // Open Effects, then open Color Mixer: Effects closes and only Color Mixer stays open.
    fireEvent.click(screen.getByRole('button', { name: strings['tool-effects'].text }));
    expect(screen.getByRole('dialog', { name: strings.chooseEffect.text })).toBeDefined();
    expect(screen.queryByRole('dialog', { name: strings.mixColor.text })).toBeNull();

    fireEvent.click(mixButton);
    expect(screen.queryByRole('dialog', { name: strings.chooseEffect.text })).toBeNull();
    expect(screen.getByRole('dialog', { name: strings.mixColor.text })).toBeDefined();
    expect(mixButton.getAttribute('aria-expanded')).toBe('true');

    // Open Coloring Pages while Color Mixer is open: Color Mixer closes.
    fireEvent.click(screen.getByRole('button', { name: strings.coloringPages.text }));
    expect(screen.queryByRole('dialog', { name: strings.mixColor.text })).toBeNull();
    expect(mixButton.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('dialog', { name: strings.coloringPages.text })).toBeDefined();

    // Open Color Mixer, then open Stamps: Color Mixer closes.
    fireEvent.click(mixButton);
    expect(screen.getByRole('dialog', { name: strings.mixColor.text })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: strings['tool-stamp'].text }));
    expect(screen.queryByRole('dialog', { name: strings.mixColor.text })).toBeNull();
    expect(screen.getByRole('dialog', { name: strings.chooseStamp.text })).toBeDefined();
  });

  it('keeps the effects panel open when picking a preset color swatch', async () => {
    await openStudioAndPaint();
    fireEvent.click(screen.getByRole('button', { name: strings['tool-effects'].text }));
    expect(screen.getByRole('dialog', { name: strings.chooseEffect.text })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: colorNames.blue.text }));
    expect(screen.getByRole('dialog', { name: strings.chooseEffect.text })).toBeDefined();
  });
});

function readChooseEffectPixels(): number[] {
  const button = screen.getByRole('button', { name: strings.chooseEffect.text });
  const canvas = button.querySelector('canvas');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Expected a preview canvas on chooseEffect.');
  const pixels = canvasPixels.get(canvas);
  if (pixels === undefined) throw new Error('Expected painted preview pixels on chooseEffect.');
  return Array.from(pixels);
}

describe('active effect preview in the options bar', { timeout: 20_000 }, () => {
  it('updates the chooseEffect preview thumbnail when a youngest-band child picks another effect', async () => {
    const young = { id: 'cub-kid', avatarId: 'bear', colorId: 'sky', band: 'band-3-5' } as const;
    await renderShell(PAINT_STUDIO_PATH, { documents: savedProfiles([young], young.id) });
    await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());

    fireEvent.click(screen.getByRole('button', { name: strings['tool-effects'].text }));

    const initialPixels = readChooseEffectPixels();
    // Pick swirl (different from the default first effect, confetti) from the already-open panel.
    const swirlButton = document.querySelector<HTMLButtonElement>('button[data-effect="swirl"]');
    if (swirlButton === null) throw new Error('Expected swirl effect button for band-3-5.');
    fireEvent.click(swirlButton);

    await waitFor(() => expect(readChooseEffectPixels()).not.toEqual(initialPixels));
  });
});

describe('sticky pen speech and replay', { timeout: 20_000 }, () => {
  it('speaks penDown when entering sticky mode and on replay, but not during ordinary dragging', async () => {
    const shell = await renderShell(PAINT_STUDIO_PATH, { documents: savedProfiles([fox], fox.id) });
    const canvas = await screen.findByRole('application', { name: strings.canvas.text });
    await waitFor(() => expect(canvas.getAttribute('aria-busy')).toBe('false'));
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 500));

    // Ordinary press-drag-release must not speak penDown.
    fireEvent.pointerDown(canvas, { button: 0, clientX: 50, clientY: 50, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { buttons: 1, clientX: 120, clientY: 50, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(canvas, { button: 0, clientX: 120, clientY: 50, pointerId: 1, pointerType: 'mouse' });
    expect(shell.spoken()).not.toContain(strings.penDown.id);

    // Click without dragging enters sticky mode and speaks penDown.
    fireEvent.pointerDown(canvas, { button: 0, clientX: 200, clientY: 200, pointerId: 2, pointerType: 'mouse' });
    fireEvent.pointerUp(canvas, { button: 0, clientX: 200, clientY: 200, pointerId: 2, pointerType: 'mouse' });
    expect(shell.spoken().filter((id) => id === strings.penDown.id)).toHaveLength(1);

    // Replay reflects sticky mode while active.
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(shell.spoken().filter((id) => id === strings.penDown.id)).toHaveLength(2);

    // Clicking again lifts the pen so Replay returns to the main instruction.
    fireEvent.pointerDown(canvas, { button: 0, clientX: 240, clientY: 200, pointerId: 3, pointerType: 'mouse' });
    fireEvent.pointerUp(canvas, { button: 0, clientX: 240, clientY: 200, pointerId: 3, pointerType: 'mouse' });
    const before = shell.spoken().filter((id) => id === strings.instruction.id).length;
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(shell.spoken().filter((id) => id === strings.instruction.id).length).toBe(before + 1);
  });
});

describe('the keyboard pen', () => {
  it('presses once for a held key', async () => {
    const shell = await openStudioAndPaint();
    const canvas = screen.getByRole('application', { name: strings.canvas.text });
    const penLines = () => shell.spoken().filter((id) => id === strings.penDown.id).length;
    const before = penLines();
    fireEvent.keyDown(canvas, { key: 'Enter', repeat: true });
    fireEvent.keyDown(canvas, { key: ' ', repeat: true });
    expect(penLines()).toBe(before);
    expect(canvas.dataset.pen).toBe('down');
  });
});

/** How many pixels of a paint layer are not white paper. */
function inked(data: Uint8ClampedArray | undefined): number {
  if (data === undefined) return 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] !== 255 || data[i + 1] !== 255 || data[i + 2] !== 255) count += 1;
  }
  return count;
}

/**
 * A worker that encodes: the "PNG" it answers with is the number of inked pixels, so a test can
 * tell from the gallery files what each one holds.
 */
class CountingWorker extends EventTarget {
  postMessage(request: EffectRequest): void {
    const reply = (data: object): void => {
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })));
    };
    if (request.kind === 'warm') reply({ kind: 'ready', id: request.id });
    else if (request.kind === 'encode') {
      const png = new Uint8Array(Uint32Array.of(inked(request.paint)).buffer);
      reply({ kind: 'encoded', id: request.id, png, thumbnail: png });
    }
  }
  terminate(): void {}
}

const layer = (): HTMLCanvasElement => {
  const canvas = document.querySelector('canvas[data-layer="paint"]');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing paint layer');
  return canvas;
};
const onScreen = (): number => inked(canvasPixels.get(layer()));
const canvasElement = () => screen.getByRole('application', { name: strings.canvas.text });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const enabled = (name: string) => !screen.getByRole('button', { name }).hasAttribute('disabled');

/** One stroke to the right of the paint cursor, with the keyboard. */
function stroke(steps = 4): void {
  const canvas = canvasElement();
  fireEvent.keyDown(canvas, { key: 'Enter' });
  for (let step = 0; step < steps; step++) fireEvent.keyDown(canvas, { key: 'ArrowRight' });
  fireEvent.keyDown(canvas, { key: 'Enter' });
}

/** The inked pixel count of every gallery picture, by id. */
async function galleryInk(shell: ShellHarness): Promise<Record<string, number>> {
  const ink: Record<string, number> = {};
  for (const id of shell.fake.pictureIds(fox.id, 'gallery')) {
    const bytes = await shell.fake.bridge.pictures.read(fox.id, id, 'picture');
    ink[id] = new Uint32Array(bytes.slice().buffer)[0] ?? 0;
  }
  return ink;
}

async function freshStudio(): Promise<ShellHarness> {
  vi.stubGlobal('Worker', CountingWorker);
  const shell = await renderShell(PAINT_STUDIO_PATH, { documents: savedProfiles([fox], fox.id) });
  await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
  return shell;
}

const leaveForGallery = (shell: ShellHarness) => act(() => shell.router.navigate({ to: PAINT_GALLERY_PATH }));

describe('undo, redo, start over, and leaving', { timeout: 20_000 }, () => {
  it('undoes and redoes a stroke, offering each only when there is something to do', async () => {
    await freshStudio();
    expect(enabled(strings.undo.text)).toBe(false);
    expect(enabled(strings.redo.text)).toBe(false);
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const painted = onScreen();
    press(strings.undo.text);
    await waitFor(() => expect(onScreen()).toBe(0));
    expect(enabled(strings.undo.text)).toBe(false);
    press(strings.redo.text);
    await waitFor(() => expect(onScreen()).toBe(painted));
    fireEvent.keyDown(document, { key: 'z', ctrlKey: true });
    await waitFor(() => expect(onScreen()).toBe(0));
    fireEvent.keyDown(document, { key: 'y', ctrlKey: true });
    await waitFor(() => expect(onScreen()).toBe(painted));
  });

  it('keeps the old picture when the child starts over, and gives the fresh paper its own', async () => {
    const shell = await freshStudio();
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const first = onScreen();
    press(strings.startOver.text);
    await waitFor(() => expect(onScreen()).toBe(0));
    expect(Object.values(await galleryInk(shell))).toEqual([first]);
    expect(shell.spoken()).toContain(strings.startOver.id);

    stroke(2);
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const second = onScreen();
    expect(second).not.toBe(first);
    await leaveForGallery(shell);
    expect(Object.values(await galleryInk(shell)).toSorted((a, b) => a - b)).toEqual(
      [first, second].toSorted((a, b) => a - b),
    );
  });

  it('brings the old picture back on undo and saves later painting into it', async () => {
    const shell = await freshStudio();
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const first = onScreen();
    press(strings.startOver.text);
    await waitFor(() => expect(onScreen()).toBe(0));
    const [id] = shell.fake.pictureIds(fox.id, 'gallery');
    press(strings.undo.text);
    await waitFor(() => expect(onScreen()).toBe(first));
    stroke(8);
    await waitFor(() => expect(onScreen()).toBeGreaterThan(first));
    const more = onScreen();
    await leaveForGallery(shell);
    expect(await galleryInk(shell)).toEqual({ [id ?? '']: more });
  });

  it('never writes over a picture opened from the gallery when the child starts over', async () => {
    vi.stubGlobal('createImageBitmap', async () => bitmap([16, 42, 88, 255]));
    vi.stubGlobal('Worker', CountingWorker);
    const original = new Uint8Array([9, 9, 9]);
    const shell = await renderShell(savedPath, {
      documents: savedProfiles([fox], fox.id),
      beforeStart(fake) {
        void fake.bridge.pictures.save(fox.id, { id: pictureId, png: original, thumbnail: original });
      },
    });
    await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
    press(strings.startOver.text);
    await waitFor(() => expect(onScreen()).toBe(0));
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    await leaveForGallery(shell);
    expect(await shell.fake.bridge.pictures.read(fox.id, pictureId, 'picture')).toEqual(original);
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toHaveLength(2);
  });

  it('leaves no empty picture behind for paper nobody painted on', async () => {
    const shell = await freshStudio();
    press(strings.startOver.text);
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    press(strings.startOver.text);
    await waitFor(() => expect(onScreen()).toBe(0));
    press(strings.startOver.text);
    await leaveForGallery(shell);
    expect(shell.fake.pictureIds(fox.id, 'gallery')).toHaveLength(1);
  });

  it('keeps the painting on screen and says so when start over cannot save it first', async () => {
    const shell = await freshStudio();
    vi.spyOn(shell.fake.bridge.pictures, 'save').mockRejectedValue(new Error('disk full'));
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const painted = onScreen();
    press(strings.startOver.text);
    await screen.findByText(strings.pictureNotSaved.text);
    expect(onScreen()).toBe(painted);
    expect(canvasElement().getAttribute('aria-busy')).toBe('false');
  });

  it('saves the stroke still being painted when the child leaves', async () => {
    const shell = await freshStudio();
    fireEvent.keyDown(canvasElement(), { key: 'Enter' });
    fireEvent.keyDown(canvasElement(), { key: 'ArrowRight' });
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const painted = onScreen();
    await leaveForGallery(shell);
    expect(shell.router.state.location.pathname).toBe(PAINT_GALLERY_PATH);
    expect(Object.values(await galleryInk(shell))).toEqual([painted]);
  });

  it('saves at once when the app goes to the background, where it may be closed without warning', async () => {
    const shell = await freshStudio();
    fireEvent.keyDown(canvasElement(), { key: 'Enter' });
    fireEvent.keyDown(canvasElement(), { key: 'ArrowRight' });
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const painted = onScreen();
    onDevice(shell).hide();
    // Well inside the pause that autosave waits for, and with the stroke still being painted.
    await waitFor(async () => expect(Object.values(await galleryInk(shell))).toEqual([painted]), { timeout: 500 });
  });

  it('puts typed letters on the picture and saves them when the app goes to the background', async () => {
    const shell = await freshStudio();
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const painted = onScreen();
    press(strings['tool-text'].text);
    // The letters load on first need, and a press before then does nothing.
    await waitFor(() => {
      fireEvent.keyDown(canvasElement(), { key: 'Enter' });
      expect(screen.queryByRole('textbox')).not.toBeNull();
    });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'WOW' } });
    await waitFor(() => expect(onScreen()).toBeGreaterThan(painted));
    const lettered = onScreen();

    onDevice(shell).hide();

    await waitFor(async () => expect(Object.values(await galleryInk(shell))).toEqual([lettered]), { timeout: 500 });
    expect(screen.queryByRole('textbox')).toBeNull();
    // The child can still take the letters off.
    press(strings.undo.text);
    await waitFor(() => expect(onScreen()).toBe(painted));
  });

  it('waits for a running effect on a saved picture before the app quits', async () => {
    const reply = Promise.withResolvers<void>();
    class SlowEffectWorker extends CountingWorker {
      override postMessage(request: EffectRequest): void {
        if (request.kind === 'apply') {
          const pixels = new Uint8ClampedArray(request.pixels.length).fill(80);
          void reply.promise.then(() =>
            this.dispatchEvent(new MessageEvent('message', { data: { kind: 'result', id: request.id, pixels } })),
          );
          // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker, which takes no origin
        } else super.postMessage(request);
      }
    }
    const effect = effectsFor(fox.band).find((item) => item.group === 'whole-picture');
    if (effect === undefined) throw new Error('Expected a whole-picture effect.');
    vi.stubGlobal('Worker', SlowEffectWorker);
    const shell = await renderShell(PAINT_STUDIO_PATH, { documents: savedProfiles([fox], fox.id) });
    await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    // Save it, so only the effect is outstanding.
    onDevice(shell).hide();
    await waitFor(() => expect(shell.fake.pictureIds(fox.id, 'gallery')).toHaveLength(1));
    expect(quitWork.pending()).toBe(false);
    press(strings['tool-effects'].text);
    const choice = document.querySelector<HTMLButtonElement>(`button[data-effect="${effect.id}"]`);
    if (choice === null) throw new Error(`Missing effect button ${effect.id}.`);
    fireEvent.click(choice);
    await screen.findByTestId('effect-busy');

    expect(quitWork.pending()).toBe(true);
    let finished = false;
    const quitting = quitWork.finish().then((ok) => {
      finished = true;
      return ok;
    });
    await act(() => Promise.resolve());
    expect(finished).toBe(false);
    await act(async () => reply.resolve());
    await act(async () => expect(await quitting).toBe(true));
    expect(Object.values(await galleryInk(shell))).toEqual([DOCUMENT_WIDTH * DOCUMENT_HEIGHT]);
  });

  it('saves once when the app is hidden with an effect running, after the effect is done', async () => {
    const reply = Promise.withResolvers<void>();
    class SlowEffectWorker extends CountingWorker {
      override postMessage(request: EffectRequest): void {
        if (request.kind === 'apply') {
          const pixels = new Uint8ClampedArray(request.pixels.length).fill(80);
          void reply.promise.then(() =>
            this.dispatchEvent(new MessageEvent('message', { data: { kind: 'result', id: request.id, pixels } })),
          );
          // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker, which takes no origin
        } else super.postMessage(request);
      }
    }
    const effect = effectsFor(fox.band).find((item) => item.group === 'whole-picture');
    if (effect === undefined) throw new Error('Expected a whole-picture effect.');
    vi.stubGlobal('Worker', SlowEffectWorker);
    const shell = await renderShell(PAINT_STUDIO_PATH, { documents: savedProfiles([fox], fox.id) });
    await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
    const save = vi.spyOn(shell.fake.bridge.pictures, 'save');
    // The stroke has not been saved yet when the effect starts.
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    press(strings['tool-effects'].text);
    const choice = document.querySelector<HTMLButtonElement>(`button[data-effect="${effect.id}"]`);
    if (choice === null) throw new Error(`Missing effect button ${effect.id}.`);
    fireEvent.click(choice);
    await screen.findByTestId('effect-busy');

    const device = onDevice(shell);
    device.hide();
    device.pageHide();
    await act(() => Promise.resolve());
    expect(save).not.toHaveBeenCalled();
    await act(async () => reply.resolve());
    await waitFor(async () =>
      expect(Object.values(await galleryInk(shell))).toEqual([DOCUMENT_WIDTH * DOCUMENT_HEIGHT]),
    );
    await act(() => shell.store.flush());
    expect(save).toHaveBeenCalledOnce();
  });

  it('tries a failing save once for one trip to the background, and says so once', async () => {
    const shell = await freshStudio();
    const save = vi.spyOn(shell.fake.bridge.pictures, 'save').mockRejectedValue(new Error('disk full'));
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const device = onDevice(shell);
    device.hide();
    device.pageHide();
    await screen.findByText(strings.pictureNotSaved.text);
    // Real time for a second try to start, which is what must not happen.
    await act(() => new Promise<void>((resolve) => systemScheduler().setTimeout(resolve, 50)));
    expect(save).toHaveBeenCalledOnce();
    expect(shell.spoken().filter((id) => id === strings.pictureNotSaved.id)).toHaveLength(1);
  });

  it('paints at once when the child comes straight back, even while the save is still running', async () => {
    const shell = await freshStudio();
    const release = Promise.withResolvers<void>();
    const store = shell.fake.bridge.pictures;
    const real = store.save.bind(store);
    vi.spyOn(store, 'save').mockImplementation(async (...args) => {
      await release.promise;
      return real(...args);
    });
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const painted = onScreen();
    const device = onDevice(shell);
    device.hide();
    device.show();
    await act(() => Promise.resolve());
    expect(canvasElement().getAttribute('aria-busy')).toBe('false');
    // A stroke held down as the save lands is not cut off.
    fireEvent.keyDown(canvasElement(), { key: 'ArrowDown' });
    fireEvent.keyDown(canvasElement(), { key: 'Enter' });
    fireEvent.keyDown(canvasElement(), { key: 'ArrowRight' });
    await waitFor(() => expect(onScreen()).toBeGreaterThan(painted));
    const first = onScreen();
    await act(async () => release.resolve());
    await act(() => shell.store.flush());
    fireEvent.keyDown(canvasElement(), { key: 'ArrowRight' });
    await waitFor(() => expect(onScreen()).toBeGreaterThan(first));
  });

  it('says so when an effect fails, keeps the picture, and gives painting back', async () => {
    class DyingWorker extends CountingWorker {
      override postMessage(request: EffectRequest): void {
        if (request.kind === 'apply') queueMicrotask(() => this.dispatchEvent(new Event('error')));
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker, which takes no origin
        else super.postMessage(request);
      }
    }
    const effect = effectsFor(fox.band).find((item) => item.group === 'whole-picture');
    if (effect === undefined || !('apply' in effect)) throw new Error('Expected a whole-picture effect.');
    vi.stubGlobal('Worker', DyingWorker);
    const shell = await renderShell(PAINT_STUDIO_PATH, { documents: savedProfiles([fox], fox.id) });
    await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
    // Its little preview pictures still work. The whole picture is what runs out of room.
    const apply = effect.apply.bind(effect);
    vi.spyOn(effect, 'apply').mockImplementation((source, target) => {
      if (source.width === DOCUMENT_WIDTH) throw new Error('out of memory');
      apply(source, target);
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const painted = onScreen();
    press(strings['tool-effects'].text);
    const choice = document.querySelector<HTMLButtonElement>(`button[data-effect="${effect.id}"]`);
    if (choice === null) throw new Error(`Missing effect button ${effect.id}.`);
    fireEvent.click(choice);

    await screen.findByText(strings.effectFailed.text);
    expect(shell.spoken()).toContain(strings.effectFailed.id);
    expect(logged).toHaveBeenCalledWith(new Error('out of memory'));
    expect(onScreen()).toBe(painted);
    expect(screen.queryByTestId('effect-busy')).toBeNull();
    expect(canvasElement().getAttribute('aria-busy')).toBe('false');

    press(strings['tool-brush'].text);
    expect(screen.queryByText(strings.effectFailed.text)).toBeNull();
  });

  it('plays the pouring sound only when the bucket changed something', async () => {
    const shell = await freshStudio();
    const played = () => (shell.audio.testLog ?? []).filter((entry) => entry.name === 'fill' && entry.kind !== 'voice');
    press(strings['tool-fill'].text);
    fireEvent.keyDown(canvasElement(), { key: 'Enter' });
    await waitFor(() => expect(played()).toHaveLength(1));
    fireEvent.keyDown(canvasElement(), { key: 'Enter' });
    expect(played()).toHaveLength(1);
  });

  it('takes a color from the picture, once, and goes back to painting', async () => {
    const shell = await freshStudio();
    press(colorNames.blue.text);
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    press(colorNames.red.text);
    press(strings.pickColor.text);
    // The keyboard cursor still rests on the end of the blue stroke.
    const painted = onScreen();
    fireEvent.keyDown(canvasElement(), { key: 'Enter' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: colorNames.blue.text }).getAttribute('aria-pressed')).toBe('true'),
    );
    expect(onScreen()).toBe(painted);
    expect(screen.getByRole('button', { name: strings.pickColor.text }).getAttribute('aria-pressed')).toBe('false');
    expect(shell.spoken()).toContain(colorNames.blue.id);
  });

  it('mirrors brush strokes across the middle while mirror drawing is on', async () => {
    await freshStudio();
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(0));
    const oneSide = onScreen();
    press(strings.undo.text);
    await waitFor(() => expect(onScreen()).toBe(0));
    press(strings.mirrorDrawing.text);
    expect(document.querySelector('.wk-paint-mirror-line')).not.toBeNull();
    stroke();
    await waitFor(() => expect(onScreen()).toBeGreaterThan(oneSide * 1.5));
    press(strings['tool-fill'].text);
    expect(document.querySelector('.wk-paint-mirror-line')).toBeNull();
  });
});

async function openWithScreen(band: 'band-3-5' | 'band-6-8' | 'band-9-12', small: boolean) {
  vi.stubGlobal('Worker', CountingWorker);
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: small && query.includes('max-width'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  const profile = { ...fox, band };
  await renderShell(PAINT_STUDIO_PATH, { documents: savedProfiles([profile], profile.id) });
  await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());
}

const maybeButton = (name: string) => screen.queryByRole('button', { name });

describe('zoom is offered', { timeout: 20_000 }, () => {
  it.each([
    ['to ages 9 to 12 on any screen', 'band-9-12', false, true],
    ['to the youngest on a small screen', 'band-3-5', true, true],
    ['not to ages 6 to 8 on a large screen', 'band-6-8', false, false],
  ] as const)('%s', async (_who, band, small, offered) => {
    await openWithScreen(band, small);
    expect(maybeButton(strings.zoomIn.text) !== null).toBe(offered);
    expect(maybeButton(strings.zoomOut.text) !== null).toBe(offered);
  });

  it('can move around only once zoomed in, and choosing a tool paints again', async () => {
    await openWithScreen('band-9-12', false);
    expect(maybeButton(strings.moveAround.text)).toBeNull();
    expect(maybeButton(strings.zoomOut.text)?.hasAttribute('disabled')).toBe(true);
    press(strings.zoomIn.text);
    press(strings.moveAround.text);
    expect(maybeButton(strings.moveAround.text)?.getAttribute('aria-pressed')).toBe('true');
    stroke();
    expect(onScreen()).toBe(0);
    press(strings['tool-brush'].text);
    expect(maybeButton(strings.moveAround.text)?.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('tool replay instructions, young tips, ideas, and shape guides', { timeout: 20_000 }, () => {
  it('speaks the active tool instruction on replay and speaks textHint when Letters is chosen (PR-F5)', async () => {
    vi.stubGlobal('Worker', CountingWorker);
    const profile = { ...fox, band: 'band-6-8' as const };
    const shell = await renderShell(PAINT_STUDIO_PATH, { documents: savedProfiles([profile], profile.id) });
    await waitFor(() => expect(document.querySelector('[data-ready="true"]')).not.toBeNull());

    press(strings['tool-stamp'].text);
    fireEvent.click(screen.getByRole('button', { name: strings.close.text }));
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(shell.spoken().at(-1)).toBe(strings.instructionStamp.id);

    press(strings['tool-fill'].text);
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(shell.spoken().at(-1)).toBe(strings.instructionFill.id);

    press(strings['tool-eraser'].text);
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(shell.spoken().at(-1)).toBe(strings.instructionEraser.id);

    press(strings['tool-text'].text);
    await waitFor(() => expect(shell.spoken()).toContain(strings.textHint.id));
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(shell.spoken().at(-1)).toBe(strings.textHint.id);
  });

  it('shows four brush tips directly beside the sizes for band-3-5 (PR-I6)', async () => {
    await openWithScreen('band-3-5', false);
    const tipButtons = [...document.querySelectorAll<HTMLButtonElement>('.wk-paint-young-tips button')].map(
      (button) => button.dataset.tip,
    );
    expect(tipButtons).toEqual(['round', 'crayon', 'dotted', 'rainbow']);
  });

  it('opens idea cards only on request, cycles cards, and displays an unsaved shape guide (PR-A6, PR-A7)', async () => {
    await openWithScreen('band-6-8', false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.wk-paint-shape-guide')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Ideas' }));
    const firstCard = document.querySelector('.wk-paint-idea-card')?.getAttribute('data-idea');
    expect(firstCard).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Another idea' }));
    expect(document.querySelector('.wk-paint-idea-card')?.getAttribute('data-idea')).not.toBe(firstCard);

    const ideasToggle = screen.getByRole('button', { name: 'Idea cards' });
    const shapesToggle = screen.getByRole('button', { name: 'Draw with shapes' });
    expect(ideasToggle.getAttribute('aria-pressed')).toBe('true');
    expect(shapesToggle.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(shapesToggle);
    expect(shapesToggle.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Cat' }));
    expect(document.querySelector('.wk-paint-shape-guide')).not.toBeNull();
    expect(onScreen()).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(document.querySelectorAll('.wk-paint-guide-past').length).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(document.querySelector('.wk-paint-shape-guide')).toBeNull();
  });

  it('clears Color picker and Move around modes when trying an idea so the first click applies it', async () => {
    await openWithScreen('band-6-8', false);
    const canvas = canvasElement();
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 500));

    // Turn on Color picker, then Ideas -> Another idea (stamp tree) -> Try it.
    fireEvent.click(screen.getByRole('button', { name: strings.pickColor.text }));
    expect(screen.getByRole('button', { name: strings.pickColor.text }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Ideas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Another idea' }));
    fireEvent.click(screen.getByRole('button', { name: 'Try it' }));

    expect(screen.getByRole('button', { name: strings.pickColor.text }).getAttribute('aria-pressed')).toBe('false');
    expect(document.querySelector('.wk-paint-screen')?.getAttribute('data-tool')).toBe('stamp');

    // Repeat with the first idea (brush with mirror): first click paints immediately instead of sampling white.
    fireEvent.click(screen.getByRole('button', { name: strings.pickColor.text }));
    expect(screen.getByRole('button', { name: strings.pickColor.text }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Ideas' }));
    for (let i = 0; i < 9; i++) fireEvent.click(screen.getByRole('button', { name: 'Another idea' }));
    fireEvent.click(screen.getByRole('button', { name: 'Try it' }));

    expect(screen.getByRole('button', { name: strings.pickColor.text }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.pointerDown(canvas, { button: 0, clientX: 400, clientY: 250, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(canvas, { button: 0, clientX: 400, clientY: 250, pointerId: 1, pointerType: 'mouse' });
    await waitFor(() => expect(enabled(strings.undo.text)).toBe(true));
  });

  it('places the shape guide bar outside the paper stage so nothing sits over the canvas', async () => {
    await openWithScreen('band-6-8', false);
    fireEvent.click(screen.getByRole('button', { name: 'Ideas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Draw with shapes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cat' }));

    const stage = document.querySelector('.wk-paint-stage');
    const guideBar = document.querySelector('.wk-paint-guide-bar');
    expect(guideBar).not.toBeNull();
    expect(stage?.contains(guideBar)).toBe(false);
  });
});
