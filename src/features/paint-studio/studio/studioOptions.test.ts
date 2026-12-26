import { describe, expect, it } from 'vitest';
import { BANDS } from '../../../core/bands.ts';
import { brushTips, paintEffects } from '../../../registry/paint.ts';
import { strings as effectNames } from '../effects/strings.ts';
import { strings } from '../strings.ts';
import {
  effectsFor,
  missingNames,
  mixedColor,
  paletteFor,
  penBehavior,
  sizesFor,
  toolInstruction,
  toolsFor,
  YOUNGEST_EFFECT_IDS,
  YOUNGEST_TIP_IDS,
} from './studioOptions.ts';

describe('studio options by band', () => {
  it('gives band-3-5 only brush, stamps, fill, eraser, and a short list of effects', () => {
    expect(toolsFor('band-3-5').toSorted()).toEqual(['brush', 'effects', 'eraser', 'fill', 'stamp']);
    expect(effectsFor('band-3-5').map((effect) => effect.id)).toEqual([...YOUNGEST_EFFECT_IDS]);
    expect(sizesFor('band-3-5')).toHaveLength(3);
    expect(paletteFor('band-3-5')).toHaveLength(10);
  });

  it('gives older bands every tool and all forty effects', () => {
    for (const band of BANDS.slice(1)) {
      expect(toolsFor(band)).toHaveLength(8);
      expect(effectsFor(band)).toHaveLength(40);
      expect(sizesFor(band)).toHaveLength(5);
      expect(paletteFor(band)).toHaveLength(12);
    }
  });

  it('names every tip and effect, and every name belongs to an effect or a group', () => {
    expect(
      missingNames(
        brushTips.map((tip) => tip.id),
        paintEffects.map((effect) => effect.id),
      ),
    ).toEqual([]);
    const ids = new Set(paintEffects.map((effect) => effect.id));
    const stale = Object.keys(effectNames).filter((key) => !key.startsWith('group-') && !ids.has(key));
    expect(stale).toEqual([]);
    expect(missingNames(['nope'], ['alsoNope'])).toEqual(['nope', 'alsoNope']);
  });

  it('names the youngest brush sizes Small, Medium, Big while keeping pixel sizes', () => {
    const young = sizesFor('band-3-5');
    expect(young.map((size) => size.id)).toEqual(['small', 'medium', 'big']);
    expect(young.map((size) => size.brush)).toEqual([32, 64, 120]);
    expect(young.map((size) => size.stamp)).toEqual([170, 260, 380]);
    expect(young.map((size) => size.letters)).toEqual([70, 110, 170]);
  });

  it('gives the youngest band four registered brush tips', () => {
    const tipIds = new Set(brushTips.map((tip) => tip.id));
    expect(YOUNGEST_TIP_IDS).toEqual(['round', 'crayon', 'dotted', 'rainbow']);
    for (const id of YOUNGEST_TIP_IDS) expect(tipIds.has(id), id).toBe(true);
  });

  it('returns a matching spoken instruction for every tool and effect group', () => {
    const mirror = paintEffects.find((effect) => effect.id === 'mirror');
    const swirl = paintEffects.find((effect) => effect.id === 'swirl');
    expect(toolInstruction('brush', undefined)).toBe(strings.instruction);
    expect(toolInstruction('stamp', undefined)).toBe(strings.instructionStamp);
    expect(toolInstruction('fill', undefined)).toBe(strings.instructionFill);
    expect(toolInstruction('eraser', undefined)).toBe(strings.instructionEraser);
    expect(toolInstruction('line', undefined)).toBe(strings.instructionDragShape);
    expect(toolInstruction('shapes', undefined)).toBe(strings.instructionDragShape);
    expect(toolInstruction('text', undefined)).toBe(strings.textHint);
    expect(toolInstruction('effects', swirl)).toBe(strings.instructionEffect);
    expect(toolInstruction('effects', mirror)).toBe(strings.instructionWholeEffect);
  });

  it('acts once for fill, stamps, letters, and whole-picture effects, and paints with the rest', () => {
    const mirror = paintEffects.find((effect) => effect.id === 'mirror');
    const swirl = paintEffects.find((effect) => effect.id === 'swirl');
    expect(penBehavior('fill', undefined)).toBe('once');
    expect(penBehavior('stamp', undefined)).toBe('once');
    expect(penBehavior('text', undefined)).toBe('once');
    expect(penBehavior('effects', mirror)).toBe('once');
    expect(penBehavior('effects', swirl)).toBe('stroke');
    expect(penBehavior('brush', undefined)).toBe('stroke');
    expect(penBehavior('shapes', undefined)).toBe('stroke');
  });
});

describe('mixed colors', () => {
  it.each([
    [0, 50, [255, 0, 0]],
    [120, 50, [0, 255, 0]],
    [240, 50, [0, 0, 255]],
    [-120, 50, [0, 0, 255]],
    [60, 0, [0, 0, 0]],
    [60, 100, [255, 255, 255]],
    [300, 25, [128, 0, 128]],
  ])('hue %i at lightness %i is %o', (hue, lightness, rgb) => {
    const color = mixedColor(hue, lightness);
    expect([color.r, color.g, color.b]).toEqual(rgb);
  });
});
