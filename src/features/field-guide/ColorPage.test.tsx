// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { AudioProvider } from '../../audio/AudioProvider.tsx';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import type { Page } from '../../core/curriculum/sync.ts';
import { ColorPage } from './ColorPage.tsx';
import { palette, paletteInk } from './GuideArt.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

function renderPage(topic = 'anatomy') {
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
      <ColorPage topic={topic} save={save} />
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

  it('maps purple to the purple token with readable check mark ink and speaks toolbar controls', () => {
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
