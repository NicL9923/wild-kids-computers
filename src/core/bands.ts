/**
 * Age bands, youngest first. When two requirements compete, the youngest band wins,
 * so the first entry is also the default before a profile says otherwise.
 */
export const BANDS = ['band-3-5', 'band-6-8', 'band-9-12', 'band-13-17'] as const;

export type Band = (typeof BANDS)[number];

export const DEFAULT_BAND: Band = BANDS[0];

export function isBand(value: unknown): value is Band {
  return (BANDS as readonly unknown[]).includes(value);
}

/** True when `band` is `youngest` or older. Ask this instead of comparing with one band. */
export function isBandAtLeast(band: Band, youngest: Band): boolean {
  return BANDS.indexOf(band) >= BANDS.indexOf(youngest);
}

/** The first three age bands. Every Field Guide topic has lessons for these, and they own the visual looks. */
export const CORE_BANDS = ['band-3-5', 'band-6-8', 'band-9-12'] as const;

/** The bands that have their own look. A teen uses the look of ages 9 to 12. */
export type VisualBand = (typeof CORE_BANDS)[number];

/** The band whose sizes, colors, and layout a child sees. Write this to `data-band`. */
export function visualBand(band: Band): VisualBand {
  return band === 'band-13-17' ? 'band-9-12' : band;
}

declare const LOOK_BAND: unique symbol;
declare const CONTENT_BAND: unique symbol;

/** The child's own band: drives targets, text, speech, hints, and scale. Not interchangeable with ContentBand. */
export type LookBand = Band & { readonly [LOOK_BAND]: true };

/** The band that picks levels and content. Not interchangeable with LookBand. */
export type ContentBand = Band & { readonly [CONTENT_BAND]: true };

type UnbrandedBand<B extends Band> = B extends LookBand ? never : B extends ContentBand ? never : B;

/** Marks a band at a boundary as the child's look band. Refuses a ContentBand. */
export function asLookBand<B extends Band>(band: UnbrandedBand<B>): LookBand {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- LookBand is a compile-time phantom brand on Band.
  return band as LookBand;
}

/** Marks a band at a boundary as a content band. Refuses a LookBand. */
export function asContentBand<B extends Band>(band: UnbrandedBand<B>): ContentBand {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- ContentBand is a compile-time phantom brand on Band.
  return band as ContentBand;
}

/**
 * True when content made for `served` is meant for a child in `band`. A teen inherits everything
 * made for ages 9 to 12.
 */
export function servesBand(served: readonly Band[], band: Band): boolean {
  return served.includes(band) || served.includes(visualBand(band));
}
