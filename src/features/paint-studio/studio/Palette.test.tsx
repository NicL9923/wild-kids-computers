// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Band } from '../../../core/bands.ts';
import { rgba, type Color } from '../../../core/paint/color.ts';
import { strings } from '../strings.ts';
import { Palette, type ColorPanel } from './Palette.tsx';
import { paletteFor, SKIN_TONES } from './studioOptions.ts';

afterEach(cleanup);

const picked: Color[] = [];

function Harness({ band, recent = [] }: { band: Band; recent?: readonly Color[] }) {
  const [color, setColor] = useState<Color>(rgba(220, 38, 38));
  const [open, setOpen] = useState<ColorPanel | null>(null);
  return (
    <Palette
      band={band}
      color={color}
      recent={recent}
      open={open}
      onOpenChange={setOpen}
      picking={false}
      onPickingChange={() => undefined}
      onPick={(next) => {
        picked.push(next);
        setColor(next);
      }}
    />
  );
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const toneName = (index: number) => `${strings.skinColor.text} ${index + 1}`;

describe('skin colors', () => {
  it.each(['band-3-5', 'band-6-8', 'band-9-12'] as const)('offers all ten tones to %s', (band) => {
    render(<Harness band={band} />);
    expect(screen.queryByRole('button', { name: toneName(0) })).toBeNull();
    press(strings.skinColor.text);
    for (const [index, tone] of SKIN_TONES.entries()) {
      press(toneName(index));
      expect(picked.at(-1)).toEqual(tone);
      expect(screen.getByRole('button', { name: toneName(index) }).getAttribute('aria-pressed')).toBe('true');
    }
    expect(SKIN_TONES).toHaveLength(10);
  });

  it('runs from light to dark without two tones alike', () => {
    const light = SKIN_TONES.map(({ r, g, b }) => 0.299 * r + 0.587 * g + 0.114 * b);
    expect(light.at(0)).toBeGreaterThan(220);
    expect(light.at(-1)).toBeLessThan(45);
    expect(new Set(SKIN_TONES.map(({ r, g, b }) => `${r},${g},${b}`)).size).toBe(10);
  });
});

describe('mixing a color', () => {
  it('turns a bright color soft, down to gray, with the third slider', () => {
    render(<Harness band='band-6-8' />);
    press(strings.mixColor.text);
    fireEvent.change(screen.getByRole('slider', { name: strings.saturation.text }), { target: { value: '0' } });
    const gray = picked.at(-1);
    expect(gray?.r).toBe(gray?.g);
    expect(gray?.g).toBe(gray?.b);
  });

  it('draws each slider track in the colors it chooses between', () => {
    render(<Harness band='band-9-12' />);
    press(strings.mixColor.text);
    for (const name of [strings.hue.text, strings.saturation.text, strings.lightness.text]) {
      expect(screen.getByRole('slider', { name }).style.getPropertyValue('--wk-slider-track')).toContain(
        'linear-gradient',
      );
    }
  });

  it('offers the colors used before again, with nothing to show before any', () => {
    const used = [rgba(12, 200, 180), rgba(90, 20, 60)];
    const { rerender } = render(<Harness band='band-6-8' />);
    press(strings.mixColor.text);
    expect(screen.queryByRole('group', { name: strings.usedColors.text })).toBeNull();
    rerender(<Harness band='band-6-8' recent={used} />);
    const again = within(screen.getByRole('group', { name: strings.usedColors.text })).getAllByRole('button');
    expect(again).toHaveLength(2);
    fireEvent.click(again[1] ?? document.body);
    expect(picked.at(-1)).toEqual(used[1]);
  });

  it('is not offered to the youngest, who have no sliders', () => {
    render(<Harness band='band-3-5' />);
    expect(screen.queryByRole('button', { name: strings.mixColor.text })).toBeNull();
    expect(paletteFor('band-3-5')).toHaveLength(10);
  });
});
