import { isBandAtLeast, type LookBand } from '../../../../core/bands.ts';

/**
 * True when hovering or focusing a control speaks its name aloud.
 * Always follows the child's own `LookBand`, never the game's `ContentBand`, so a younger child
 * opening an older game keeps spoken names.
 */
export function isTalkative(band: LookBand): boolean {
  return !isBandAtLeast(band, 'band-9-12');
}
