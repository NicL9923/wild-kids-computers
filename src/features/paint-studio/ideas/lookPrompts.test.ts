import { describe, expect, it } from 'vitest';
import { BANDS } from '../../../core/bands.ts';
import { strings as emojiNames } from '../../../core/strings/shared/emoji.ts';
import { lookPromptsFor } from './lookPrompts.ts';

describe('lookPromptsFor', () => {
  it('provides four spoken prompts per band starting with what you see first and what to change', () => {
    for (const band of BANDS) {
      const prompts = lookPromptsFor(band);
      expect(prompts.length).toBe(4);
      expect(prompts[0]?.id).toBe('see-first');
      expect(prompts[1]?.id).toBe('change-one');
      const ids = new Set(prompts.map((p) => p.id));
      expect(ids.size).toBe(prompts.length);
      for (const item of prompts) {
        expect(item.options).toHaveLength(4);
        const optionIds = new Set(item.options.map((o) => o.id));
        expect(optionIds.size).toBe(4);
        for (const option of item.options) {
          expect(Object.hasOwn(emojiNames, option.icon)).toBe(true);
          expect(option.label.text.trim().length).toBeGreaterThan(0);
          expect(option.reply.text.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });
});
