import { z } from 'zod';

/** What color match keeps per profile: whether each color also shows its own pattern. */
export interface ColorMatchState {
  readonly patterns: boolean;
}

export const colorMatchStateSchema: z.ZodType<ColorMatchState> = z.object({ patterns: z.boolean() });

/**
 * Patterns start on, so a child with color blindness can tell the toys apart without finding a
 * switch first. The switch turns them off.
 */
export const colorMatchDefaults = (): ColorMatchState => ({ patterns: true });
