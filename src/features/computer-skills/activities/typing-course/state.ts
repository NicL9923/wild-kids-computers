import { z } from 'zod';

/** What the typing course keeps per profile: missed keys and own-words notepad drafts. */
export interface TypingState {
  readonly missed: string;
  readonly notes?: Readonly<Record<string, string>> | undefined;
}

/** How many missed keys are kept. Older ones are forgotten. */
export const MISSED_KEPT = 40;
const MAX_NOTE_LENGTH = 2000;

export const typingStateSchema: z.ZodType<TypingState> = z.object({
  missed: z.string().max(MISSED_KEPT),
  notes: z.record(z.string(), z.string().max(MAX_NOTE_LENGTH)).optional(),
});

export const typingDefaults = (): TypingState => ({ missed: '' });
