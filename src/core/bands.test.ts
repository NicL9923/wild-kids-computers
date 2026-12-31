import { describe, expect, it } from 'vitest';
import {
  asContentBand,
  asLookBand,
  BANDS,
  CORE_BANDS,
  DEFAULT_BAND,
  isBand,
  isBandAtLeast,
  servesBand,
  visualBand,
  type ContentBand,
  type LookBand,
} from './bands.ts';

describe('isBand', () => {
  it.each(BANDS)('accepts %s', (band) => {
    expect(isBand(band)).toBe(true);
  });

  it.each([
    ['a near miss', 'band-3-6'],
    ['a different case', 'BAND-3-5'],
    ['an empty string', ''],
    ['null', null],
    ['undefined', undefined],
    ['a number', 3],
    ['an object', { band: 'band-3-5' }],
  ])('rejects %s', (_label, value) => {
    expect(isBand(value)).toBe(false);
  });
});

describe('DEFAULT_BAND', () => {
  // The spec says the youngest band wins when requirements compete, so a screen shown
  // before a profile loads must use the youngest band's targets.
  it('is the youngest band', () => {
    expect(DEFAULT_BAND).toBe('band-3-5');
  });
});

describe('isBandAtLeast', () => {
  it('counts a teen as at least 9 to 12, and never the other way round', () => {
    expect(isBandAtLeast('band-13-17', 'band-9-12')).toBe(true);
    expect(isBandAtLeast('band-9-12', 'band-9-12')).toBe(true);
    expect(isBandAtLeast('band-9-12', 'band-13-17')).toBe(false);
    expect(isBandAtLeast('band-6-8', 'band-9-12')).toBe(false);
  });
});

describe('visualBand', () => {
  it('gives a teen the 9 to 12 look and leaves the others alone', () => {
    expect(BANDS.map(visualBand)).toEqual(['band-3-5', 'band-6-8', 'band-9-12', 'band-9-12']);
  });
});

describe('servesBand', () => {
  it('lets a teen inherit what serves ages 9 to 12', () => {
    expect(servesBand(['band-6-8', 'band-9-12'], 'band-13-17')).toBe(true);
    expect(servesBand(['band-6-8'], 'band-13-17')).toBe(false);
  });

  it('never gives teen content to a younger child', () => {
    for (const band of CORE_BANDS) {
      expect(servesBand(['band-13-17'], band)).toBe(false);
    }
  });
});

describe('LookBand and ContentBand', () => {
  it('keep their runtime band value while staying non-interchangeable at compile time', () => {
    const look: LookBand = asLookBand('band-3-5');
    const content: ContentBand = asContentBand('band-6-8');
    expect(look).toBe('band-3-5');
    expect(content).toBe('band-6-8');

    // @ts-expect-error LookBand is not assignable to ContentBand
    const wrongContent: ContentBand = look;
    // @ts-expect-error ContentBand is not assignable to LookBand
    const wrongLook: LookBand = content;
    // @ts-expect-error plain Band is not assignable to LookBand
    const plainLook: LookBand = 'band-3-5';
    // @ts-expect-error plain Band is not assignable to ContentBand
    const plainContent: ContentBand = 'band-6-8';
    // @ts-expect-error asLookBand rejects a ContentBand
    const flippedLook = asLookBand(content);
    // @ts-expect-error asContentBand rejects a LookBand
    const flippedContent = asContentBand(look);
    expect([wrongContent, wrongLook, plainLook, plainContent, flippedLook, flippedContent]).toHaveLength(6);
  });
});
