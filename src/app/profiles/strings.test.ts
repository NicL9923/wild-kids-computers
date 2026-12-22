import { describe, expect, it } from 'vitest';
import { strings as emojiStrings } from '../../core/strings/shared/emoji.ts';
import { strings as profileStrings } from './strings.ts';

describe('profile avatar speech overrides', () => {
  it('matches emoji speech overrides for shared animal names', () => {
    expect(profileStrings['avatar-duck'].speech).toBe(emojiStrings.duck.speech);
    expect(profileStrings['avatar-duck'].speech).toBe('/dˈək/');
  });
});
