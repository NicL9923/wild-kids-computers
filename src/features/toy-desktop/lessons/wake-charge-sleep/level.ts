import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/** How a round finishes after the device wakes up and charges. */
export type FinalAction = 'sleep' | 'shut-down';

/** Subtle backdrop scenery shown on the awake screen so consecutive rounds feel fresh. */
type ScreenTheme = 'meadow' | 'hills';

export interface WakeChargeSleepLevel {
  /** Whether the screen offers a separate Shut down button alongside Sleep. */
  readonly offerShutDown: boolean;
  /** What to do at the end of the round. */
  readonly finalAction: FinalAction;
  /** Sunny meadow or rolling hills shown on the awake screen. */
  readonly theme: ScreenTheme;
}

/**
 * Ages 3 to 5 wake the device, plug it in, and put it to sleep. From ages 6 to 8, Shut down joins
 * as a choice so children learn the difference between resting and turning off.
 */
export function generateLevel(seed: number, difficulty: number, band: Band): WakeChargeSleepLevel {
  const random = createRandom(seed);
  const theme = random.pick(['meadow', 'hills'] as const);
  if (band === 'band-3-5' && difficulty <= 2) {
    return { offerShutDown: false, finalAction: 'sleep', theme };
  }
  const offerShutDown = band === 'band-6-8' || difficulty >= 3;
  const finalAction: FinalAction = offerShutDown ? random.pick(['sleep', 'shut-down']) : 'sleep';
  return { offerShutDown, finalAction, theme };
}
