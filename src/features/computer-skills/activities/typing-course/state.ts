import { z } from 'zod';

/** What the typing course keeps per profile: the keys missed lately, newest last. */
export interface TypingState {
  readonly missed: string;
}

/** How many missed keys are kept. Older ones are forgotten. */
export const MISSED_KEPT = 40;

export const typingStateSchema: z.ZodType<TypingState> = z.object({ missed: z.string().max(MISSED_KEPT) });

export const typingDefaults = (): TypingState => ({ missed: '' });
