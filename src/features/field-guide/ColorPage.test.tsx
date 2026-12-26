// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { AudioProvider } from '../../audio/AudioProvider.tsx';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import type { Page } from '../../core/curriculum/journal.ts';
import type { TopicId } from '../../core/curriculum/topicIds.ts';
import { ColorPage } from './ColorPage.tsx';
import { palette, paletteInk } from './GuideArt.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

function renderPage(topic: TopicId = 'anatomy', page?: Page) {
  const engine = createAudioEngine({
    environment: {
      createContext: () => null,
      clipUrl: () => undefined,
      fetchClip: async () => new ArrayBuffer(0),
      now: () => 0,
    },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: false,
  });
  const speak = vi.spyOn(engine, 'speak');
  const speakLabel = vi.spyOn(engine, 'speakLabel');
  const save = vi.fn<(page: Page) => void>();
  const view = render(
    <AudioProvider engine={engine}>
      <ColorPage topic={topic} page={page} save={save} />
    </AudioProvider>,
  );
  const svg = view.container.querySelector('.fg-sheet svg');
  if (!(svg instanceof SVGSVGElement)) throw new Error('Missing coloring SVG');
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 500));
  const region = (index: number) => {
    const node = svg.querySelector(`[data-region="${index}"]`);
    if (!(node instanceof Element)) throw new Error(`Missing region ${index}`);
    return node;
  };
  return { ...view, svg, save, speak, speakLabel, region };
}

describe('ColorPage pointer handling', () => {
  it('clears a pen pointer lifted outside the canvas so the next tap fills cleanly', () => {
    const { save, region } = renderPage();
    fireEvent.pointerDown(region(0), { pointerId: 1, pointerType: 'pen', button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'pen', button: 0, clientX: 900, clientY: 50 });
    expect(save).not.toHaveBeenCalled();

    fireEvent.pointerDown(region(0), { pointerId: 2, pointerType: 'touch', button: 0, clientX: 120, clientY: 120 });
    fireEvent.pointerUp(region(0), { pointerId: 2, pointerType: 'touch', button: 0, clientX: 120, clientY: 120 });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0].fills[0]).toBe('blue');
  });

  it('clears stuck pointers and draft stroke on window blur mid-stroke', () => {
    const { svg, save, region } = renderPage();
    fireEvent.pointerDown(region(0), { pointerId: 1, pointerType: 'pen', button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(svg, { pointerId: 1, pointerType: 'pen', clientX: 100, clientY: 90 });
    expect(svg.querySelectorAll('polyline')).toHaveLength(1);

    fireEvent.blur(window);
    expect(svg.querySelectorAll('polyline')).toHaveLength(0);
    expect(save).not.toHaveBeenCalled();

    fireEvent.pointerDown(region(0), { pointerId: 2, pointerType: 'touch', button: 0, clientX: 60, clientY: 60 });
    fireEvent.pointerUp(region(0), { pointerId: 2, pointerType: 'touch', button: 0, clientX: 60, clientY: 60 });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0].fills[0]).toBe('blue');
  });

  it('treats a 5 CSS px wobbly tap as a region fill instead of drawing a short line', () => {
    const { svg, save, region } = renderPage();
    fireEvent.pointerDown(region(0), { pointerId: 1, pointerType: 'touch', button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(svg, { pointerId: 1, pointerType: 'touch', clientX: 53, clientY: 54 });
    expect(svg.querySelectorAll('polyline')).toHaveLength(0);
    fireEvent.pointerUp(region(0), { pointerId: 1, pointerType: 'touch', clientX: 53, clientY: 54 });

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0].lines).toEqual([]);
    expect(save.mock.calls[0]?.[0].fills[0]).toBe('blue');
  });

  it('commits a freehand line once movement reaches 8 CSS px, even when lifted outside the canvas', () => {
    const { svg, save, region } = renderPage();
    fireEvent.pointerDown(region(0), { pointerId: 1, pointerType: 'pen', button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(svg, { pointerId: 1, pointerType: 'pen', clientX: 58, clientY: 50 });
    expect(svg.querySelectorAll('polyline')).toHaveLength(1);
    fireEvent.pointerMove(svg, { pointerId: 1, pointerType: 'pen', clientX: 90, clientY: 80 });
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'pen', button: 0, clientX: 900, clientY: 80 });

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0].lines).toHaveLength(1);
    expect(save.mock.calls[0]?.[0].fills).toEqual([]);
  });

  it('uses studio red with readable check mark ink, maps purple to the purple token, and speaks toolbar controls', () => {
    expect(palette.red).toBe('var(--wk-paint-red)');
    expect(paletteInk.red).toBe('var(--wk-color-on-primary)');
    expect(palette.purple).toBe('var(--wk-color-focus)');
    expect(palette.purple).not.toBe('var(--wk-profile-clover)');
    expect(paletteInk.purple).toBe('var(--wk-color-on-primary)');

    const { speakLabel } = renderPage();
    speakLabel.mockClear();
    fireEvent.focus(screen.getByRole('button', { name: strings.brush.text }));
    expect(speakLabel).toHaveBeenLastCalledWith(strings.brush);
    fireEvent.focus(screen.getByRole('button', { name: strings.zoomIn.text }));
    expect(speakLabel).toHaveBeenLastCalledWith(strings.zoomIn);
    fireEvent.click(screen.getByRole('button', { name: strings.zoomIn.text }));
    fireEvent.focus(screen.getByRole('button', { name: strings.zoomOut.text }));
    expect(speakLabel).toHaveBeenLastCalledWith(strings.zoomOut);
  });
});

const touch = (pointerId: number, x: number, y: number) => ({
  pointerId,
  pointerType: 'touch',
  button: 0,
  clientX: x,
  clientY: y,
});
const lastSaved = (save: ReturnType<typeof renderPage>['save']) => save.mock.lastCall?.[0];

const line = (count: number): Page['lines'][number] => ({
  color: 'blue',
  width: 4,
  points: Array.from({ length: count }, (_, i) => [i % 800, 10]),
});

describe('ColorPage limits', () => {
  it('drops a stroke the system cancels, and the next tap still fills', () => {
    const { svg, save, region } = renderPage();
    fireEvent.pointerDown(region(0), touch(1, 50, 50));
    fireEvent.pointerMove(svg, touch(1, 120, 90));
    fireEvent.pointerCancel(svg, touch(1, 120, 90));
    expect(save).not.toHaveBeenCalled();
    expect(svg.querySelectorAll('polyline')).toHaveLength(0);

    fireEvent.pointerDown(region(0), touch(2, 60, 60));
    fireEvent.pointerUp(region(0), touch(2, 60, 60));
    expect(lastSaved(save)?.fills[0]).toBe('blue');
  });

  it('draws a swipe of one finger as a line', () => {
    const { svg, save, region } = renderPage();
    fireEvent.pointerDown(region(0), touch(1, 50, 50));
    for (const x of [90, 160, 240]) fireEvent.pointerMove(svg, touch(1, x, 60));
    fireEvent.pointerUp(svg, touch(1, 240, 60));
    expect(lastSaved(save)?.lines[0]?.points).toEqual([
      [50, 50],
      [90, 60],
      [160, 60],
      [240, 60],
    ]);
  });

  it.each([
    [0.01, 2],
    [0.5, 18],
    [1, 36],
  ])('makes a pen pressed at %f draw %i wide', (pressure, width) => {
    const { svg, save, region } = renderPage();
    const pen = { pointerId: 1, pointerType: 'pen', button: 0, pressure };
    fireEvent.pointerDown(region(0), { ...pen, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(svg, { ...pen, clientX: 200, clientY: 50 });
    fireEvent.pointerUp(svg, { ...pen, pressure: 0, clientX: 200, clientY: 50 });
    expect(lastSaved(save)?.lines[0]?.width).toBe(width);
  });

  it('zooms from one to three times and no further, by buttons or by pinch', () => {
    const { svg, save } = renderPage();
    const sheet = svg.parentElement;
    if (sheet) sheet.scrollBy = () => undefined;
    const zoomIn = screen.getByRole('button', { name: strings.zoomIn.text });
    const zoomOut = screen.getByRole('button', { name: strings.zoomOut.text });
    expect(zoomOut).toHaveProperty('disabled', true);
    for (let press = 0; press < 6; press += 1) fireEvent.click(zoomIn);
    expect(svg.style.width).toBe('300%');
    expect(zoomIn).toHaveProperty('disabled', true);
    for (let press = 0; press < 6; press += 1) fireEvent.click(zoomOut);
    expect(svg.style.width).toBe('100%');

    fireEvent.pointerDown(svg, touch(1, 100, 100));
    fireEvent.pointerDown(svg, touch(2, 200, 100));
    fireEvent.pointerMove(svg, touch(2, 900, 100));
    expect(svg.style.width).toBe('300%');
    fireEvent.pointerMove(svg, touch(2, 110, 100));
    expect(svg.style.width).toBe('100%');
    fireEvent.pointerUp(svg, touch(1, 100, 100));
    fireEvent.pointerUp(svg, touch(2, 110, 100));
    expect(save).not.toHaveBeenCalled();
  });

  it('never saves more points than a page holds', () => {
    const { svg, save, region } = renderPage('anatomy', { modified: 1, fills: [], lines: [line(4797)] });
    fireEvent.pointerDown(region(0), touch(1, 50, 50));
    for (const x of [100, 160, 220, 280, 340]) fireEvent.pointerMove(svg, touch(1, x, 60));
    fireEvent.pointerUp(svg, touch(1, 340, 60));
    const total = lastSaved(save)?.lines.reduce((sum, item) => sum + item.points.length, 0);
    expect(total).toBe(4800);
  });

  it('says a full page is full, stops drawing on it, and still fills', () => {
    const { svg, save, region } = renderPage('anatomy', { modified: 1, fills: [], lines: [line(4800)] });
    expect(screen.getByRole('status').textContent).toBe(strings.full.text);
    expect(screen.getByRole('button', { name: strings.brush.text })).toHaveProperty('disabled', true);
    fireEvent.pointerDown(region(0), touch(1, 50, 50));
    fireEvent.pointerMove(svg, touch(1, 200, 60));
    fireEvent.pointerUp(svg, touch(1, 200, 60));
    expect(save).not.toHaveBeenCalled();
    fireEvent.pointerDown(region(0), touch(2, 60, 60));
    fireEvent.pointerUp(region(0), touch(2, 60, 60));
    expect(lastSaved(save)?.fills[0]).toBe('blue');
  });
});
