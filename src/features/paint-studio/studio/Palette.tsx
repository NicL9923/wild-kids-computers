import { useRef, useState } from 'react';
import { Slider } from '../../../components/ui/Slider.tsx';
import type { Band } from '../../../core/bands.ts';
import { rgba, type Color } from '../../../core/paint/color.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import { strings as mixStrings } from '../mixing/strings.ts';
import { strings } from '../strings.ts';
import { CheckMark, EmojiPicture, Glyph } from './controls.tsx';
import { PickerPanel } from './panels.tsx';
import { useHorizontalWheel } from './ScrollStrip.tsx';
import { SKIN_TONES, cssColor, isYoungest, mixedColor, needsDarkMark, paletteFor } from './studioOptions.ts';

export function sameColor(a: Color, b: Color): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b;
}

/** A panel of more colors that opens beside the swatches. */
export type ColorPanel = 'color-mixer' | 'skin-colors';

/** A few tones side by side on the skin color button, until one of them is chosen. */
const SKIN_PICTURE = `linear-gradient(135deg, ${[1, 4, 6, 8]
  .map((tone, index) => {
    const color = cssColor(SKIN_TONES[tone] ?? rgba(0, 0, 0));
    return `${color} ${index * 25}% ${(index + 1) * 25}%`;
  })
  .join(', ')})`;

/** The colors along a slider, as its track. */
function track(stops: readonly Color[]): string {
  return `linear-gradient(to right, ${stops.map(cssColor).join(', ')})`;
}

const HUE_STOPS = [0, 60, 120, 180, 240, 300, 359];

function Swatch({
  color,
  chosen,
  label,
  picture,
  ...button
}: {
  color: Color;
  chosen: boolean;
  label: string;
  picture?: React.ReactNode;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color'>) {
  return (
    <button
      type='button'
      className='wk-paint-swatch'
      data-mark={needsDarkMark(color) ? 'dark' : 'light'}
      aria-label={label}
      aria-pressed={chosen}
      style={{ '--wk-swatch': cssColor(color) }}
      {...button}
    >
      {chosen ? <CheckMark /> : picture}
    </button>
  );
}

/**
 * The color swatches. The chosen one carries a check and a thick ring, so color is never the only
 * sign of the choice. Every band can open the skin colors. Older bands can also mix their own
 * color with three sliders, and take again a color they used.
 */
export function Palette({
  band,
  color,
  recent,
  open,
  onOpenChange,
  onPick,
  picking,
  onPickingChange,
  mixLabOpen = false,
  onOpenMixLab,
}: {
  band: Band;
  color: Color;
  /** Colors painted with that have no swatch of their own, newest first. */
  recent: readonly Color[];
  open: ColorPanel | null;
  onOpenChange: (open: ColorPanel | null) => void;
  onPick: (color: Color, name?: SpokenHandle) => void;
  /** The next press on the picture takes its color. Older bands only. */
  picking: boolean;
  onPickingChange: (picking: boolean) => void;
  /** Whether the real-paint mixing & warm/cool panel is open. */
  mixLabOpen?: boolean;
  onOpenMixLab?: () => void;
}) {
  const palette = paletteFor(band);
  const swatchesRef = useRef<HTMLDivElement | null>(null);
  useHorizontalWheel(swatchesRef);
  const [hue, setHue] = useState(200);
  const [saturation, setSaturation] = useState(100);
  const [lightness, setLightness] = useState(50);
  const swatched = palette.some((entry) => sameColor(entry.color, color));
  const skin = SKIN_TONES.some((tone) => sameColor(tone, color));
  const custom = !swatched && !skin;
  const mixDisplayColor = custom ? color : mixedColor(hue, lightness, saturation);

  const mix = (next: { hue?: number; saturation?: number; lightness?: number }, speak = false): void => {
    const mixed = { hue, saturation, lightness, ...next };
    setHue(mixed.hue);
    setSaturation(mixed.saturation);
    setLightness(mixed.lightness);
    onPick(mixedColor(mixed.hue, mixed.lightness, mixed.saturation), speak ? strings.mixColor : undefined);
  };

  return (
    <fieldset className='wk-paint-colors' aria-label={t(strings.colors)}>
      {/* The swatches scroll on a short screen. The panels beside them must not be clipped by that. */}
      <div ref={swatchesRef} className='wk-paint-swatches'>
        {palette.map((entry) => (
          <Swatch
            key={entry.id}
            data-color={entry.id}
            color={entry.color}
            chosen={sameColor(entry.color, color)}
            label={t(entry.name)}
            onClick={() => {
              onOpenChange(null);
              onPick(entry.color, entry.name);
            }}
          />
        ))}
        <Swatch
          data-color='skin'
          color={skin ? color : (SKIN_TONES[4] ?? color)}
          chosen={skin}
          label={t(strings.skinColor)}
          aria-expanded={open === 'skin-colors'}
          style={{ '--wk-swatch': skin ? cssColor(color) : SKIN_PICTURE }}
          onClick={() => {
            onOpenChange(open === 'skin-colors' ? null : 'skin-colors');
            onPick(color, strings.skinColor);
          }}
        />
        {onOpenMixLab !== undefined && (
          <button
            type='button'
            className='wk-paint-swatch'
            data-color='paint-lab'
            aria-label={t(mixStrings.mixPaints)}
            aria-expanded={mixLabOpen}
            onClick={() => {
              onOpenChange(null);
              onOpenMixLab();
            }}
          >
            <EmojiPicture id='rainbow' />
          </button>
        )}
        {!isYoungest(band) && (
          <Swatch
            data-color='mix'
            color={mixDisplayColor}
            chosen={custom}
            label={t(strings.mixColor)}
            picture={<EmojiPicture id='paint-palette' />}
            aria-expanded={open === 'color-mixer'}
            onClick={() => {
              onOpenChange(open === 'color-mixer' ? null : 'color-mixer');
              if (!custom) mix({}, true);
            }}
          />
        )}
        {!isYoungest(band) && (
          <button
            type='button'
            className='wk-paint-swatch'
            data-color='pick'
            aria-label={t(strings.pickColor)}
            aria-pressed={picking}
            onClick={() => {
              onOpenChange(null);
              onPickingChange(!picking);
            }}
          >
            <Glyph name='dropper' />
          </button>
        )}
      </div>
      {open === 'skin-colors' && (
        <PickerPanel title={t(strings.skinColor)} onClose={() => onOpenChange(null)} placement='beside'>
          <div className='wk-paint-tones'>
            {SKIN_TONES.map((tone, index) => (
              <Swatch
                key={cssColor(tone)}
                color={tone}
                chosen={sameColor(tone, color)}
                label={`${t(strings.skinColor)} ${index + 1}`}
                onClick={() => onPick(tone, strings.skinColor)}
              />
            ))}
          </div>
        </PickerPanel>
      )}
      {open === 'color-mixer' && (
        <PickerPanel title={t(strings.mixColor)} onClose={() => onOpenChange(null)} placement='beside'>
          <div className='wk-paint-mixer'>
            <span className='wk-paint-mixer-preview' style={{ '--wk-swatch': cssColor(color) }} aria-hidden='true' />
            <Slider
              label={t(strings.hue)}
              value={hue}
              min={0}
              max={359}
              onValueChange={(value) => mix({ hue: value })}
              valueText={`${hue}°`}
              track={track(HUE_STOPS.map((stop) => mixedColor(stop, lightness, saturation)))}
            />
            <Slider
              label={t(strings.saturation)}
              value={saturation}
              min={0}
              max={100}
              onValueChange={(value) => mix({ saturation: value })}
              valueText={`${saturation}%`}
              track={track([0, 100].map((stop) => mixedColor(hue, lightness, stop)))}
            />
            <Slider
              label={t(strings.lightness)}
              value={lightness}
              min={10}
              max={90}
              onValueChange={(value) => mix({ lightness: value })}
              valueText={`${lightness}%`}
              track={track([10, 50, 90].map((stop) => mixedColor(hue, stop, saturation)))}
            />
            {recent.length > 0 && (
              <fieldset className='wk-paint-tones' aria-label={t(strings.usedColors)}>
                {recent.map((used, index) => (
                  <Swatch
                    key={cssColor(used)}
                    color={used}
                    chosen={sameColor(used, color)}
                    label={`${t(strings.usedColors)} ${index + 1}`}
                    onClick={() => onPick(used)}
                  />
                ))}
              </fieldset>
            )}
          </div>
        </PickerPanel>
      )}
    </fieldset>
  );
}
