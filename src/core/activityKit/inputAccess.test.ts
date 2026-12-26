import { describe, expect, it } from 'vitest';
import { isExemptFromExtraClicks, supportsOneButtonPlay } from './inputAccess.ts';

describe('isExemptFromExtraClicks', () => {
  it('exempts double-click, text-entry, and keyboard-only activities by default', () => {
    expect(isExemptFromExtraClicks({ inputs: ['double-click'] })).toBe(true);
    expect(isExemptFromExtraClicks({ inputs: ['click', 'double-click', 'keyboard'] })).toBe(true);
    expect(isExemptFromExtraClicks({ inputs: ['keyboard', 'text-entry'] })).toBe(true);
    expect(isExemptFromExtraClicks({ inputs: ['click', 'keyboard', 'text-entry'] })).toBe(true);
    expect(isExemptFromExtraClicks({ inputs: ['keyboard'] })).toBe(true);
  });

  it('keeps pointer and pick-one activities guarded by default', () => {
    expect(isExemptFromExtraClicks({ inputs: ['click'] })).toBe(false);
    expect(isExemptFromExtraClicks({ inputs: ['click', 'keyboard'] })).toBe(false);
    expect(isExemptFromExtraClicks({ inputs: ['drag', 'keyboard'] })).toBe(false);
    expect(isExemptFromExtraClicks({ inputs: ['click', 'right-click'] })).toBe(false);
  });

  it('respects explicit allowQuickClicks overrides', () => {
    expect(isExemptFromExtraClicks({ inputs: ['click'], allowQuickClicks: true })).toBe(true);
    expect(isExemptFromExtraClicks({ inputs: ['keyboard'], allowQuickClicks: false })).toBe(false);
  });
});

describe('supportsOneButtonPlay', () => {
  it('supports non-free click and click+keyboard activities', () => {
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['click'] })).toBe(true);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['click', 'keyboard'] })).toBe(true);
    expect(supportsOneButtonPlay({ kind: 'sequence', inputs: ['click', 'keyboard'] })).toBe(true);
  });

  it('excludes free play, keyboard-only, drag, pointer-move, double/right-click, scroll, zoom, and text-entry', () => {
    expect(supportsOneButtonPlay({ kind: 'free', inputs: ['click'] })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['keyboard'] })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['click', 'drag'] })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['pointer-move'] })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['click', 'double-click'] })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['click', 'right-click'] })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['scroll', 'click'] })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['zoom', 'click'] })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['click', 'text-entry'] })).toBe(false);
  });

  it('respects explicit oneButtonPlay overrides', () => {
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['click'], oneButtonPlay: false })).toBe(false);
    expect(supportsOneButtonPlay({ kind: 'rounds', inputs: ['keyboard'], oneButtonPlay: true })).toBe(true);
  });
});
