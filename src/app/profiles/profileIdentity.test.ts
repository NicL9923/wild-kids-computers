import { expect, it } from 'vitest';
import { AVATAR_IDS } from '../../components/ui/avatars.ts';
import { PROFILE_COLORS } from '../../components/ui/profileColors.ts';
import { MAX_PROFILES, type Profile } from '../../core/storage/schemas.ts';
import { profileCues, suggestedPair } from './profileIdentity.ts';

it('gives every unnamed child a distinct animal and shape up to the profile limit', () => {
  const profiles: Profile[] = [];
  const pictures = new Set<string>();
  for (let index = 0; index < MAX_PROFILES; index++) {
    const pair = suggestedPair(profiles);
    expect(suggestedPair(profiles.toReversed())).toEqual(pair);
    pictures.add([pair.avatarId, PROFILE_COLORS[pair.colorId]].join('/'));
    profiles.push({ id: String(index), ...pair, band: 'band-3-5' });
  }
  expect(new Set(profiles.map((p) => p.avatarId)).size).toBe(AVATAR_IDS.length);
  expect(pictures.size).toBe(MAX_PROFILES);
  expect(
    new Set(
      profiles.map((p) =>
        profileCues(p, profiles)
          .speech.map((clip) => clip.id)
          .join('/'),
      ),
    ).size,
  ).toBe(MAX_PROFILES);
});

it('reserves fallback pictures for saved ids from another build', () => {
  const newer = { id: 'new', avatarId: 'new-animal', colorId: 'new-mark', band: 'band-3-5' } as const;
  expect(suggestedPair([newer])).not.toEqual({ avatarId: 'fox', colorId: 'sun' });
  const other = { ...newer, id: 'old', avatarId: 'fox', colorId: 'sun' };
  const profiles = [newer, other];
  expect(profileCues(newer, profiles).number?.text).toBe('1');
  expect(profileCues(other, profiles).number?.text).toBe('2');
});
