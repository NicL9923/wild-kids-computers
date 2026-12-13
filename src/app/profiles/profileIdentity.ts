import { AVATAR_IDS, displayedAvatarId, type AvatarId } from '../../components/ui/avatars.ts';
import {
  displayedColorId,
  PROFILE_COLOR_IDS,
  PROFILE_COLORS,
  type ProfileColorId,
} from '../../components/ui/profileColors.ts';
import type { Profile } from '../../core/storage/schemas.ts';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { emojiNames, numberHandle, shapes } from '../../core/strings/shared/index.ts';
import { strings } from './strings.ts';

type Pair = Pick<Profile, 'avatarId' | 'colorId'>;

/** Compare what's on screen, including fallback art, without changing saved ids. */
export function samePair(a: Pair, b: Pair): boolean {
  return (
    displayedAvatarId(a.avatarId) === displayedAvatarId(b.avatarId) &&
    displayedColorId(a.colorId) === displayedColorId(b.colorId)
  );
}

function uses(ids: readonly string[], id: string): number {
  return ids.filter((used) => used === id).length;
}

/** Prefer the least used animal, then the least used mark still available for that animal. */
export function suggestedPair(profiles: readonly Profile[]): { avatarId: AvatarId; colorId: ProfileColorId } {
  const animals = profiles.map((p) => displayedAvatarId(p.avatarId));
  const colors = profiles.map((p) => displayedColorId(p.colorId));
  const byAnimal = AVATAR_IDS.toSorted((a, b) => uses(animals, a) - uses(animals, b));
  const byColor = PROFILE_COLOR_IDS.toSorted((a, b) => uses(colors, a) - uses(colors, b));
  for (const avatarId of byAnimal) {
    for (const colorId of byColor) {
      const pair = { avatarId, colorId };
      if (!profiles.some((p) => samePair(p, pair))) return pair;
    }
  }
  throw new Error('Every profile picture is in use.');
}

/** Saved pairs can match. Number just those siblings by stable id, never by list position. */
export function profileCues(profile: Profile, profiles: readonly Profile[]) {
  const avatarId = displayedAvatarId(profile.avatarId);
  const colorId = displayedColorId(profile.colorId);
  const animal = strings[`avatar-${avatarId}`];
  const color = strings[`color-${colorId}`];
  const others = profiles.filter((p) => p.id !== profile.id && displayedAvatarId(p.avatarId) === avatarId);
  const twins = others.filter((p) => samePair(p, profile));
  const number = twins.length === 0 ? null : numberHandle(1 + twins.filter((p) => p.id < profile.id).length);
  const speech: SpokenHandle[] = [animal];
  let markLabel = t(color);
  if (others.length > 0) {
    const shape = PROFILE_COLORS[colorId];
    const shapeName = shape === 'flower' || shape === 'moon' || shape === 'leaf' ? emojiNames[shape] : shapes[shape];
    speech.push(color, shapeName);
    markLabel += ` ${t(shapeName)}`;
    if (number !== null) speech.push(number);
  }
  const label = [t(animal), markLabel, number === null ? null : t(number), profile.name].filter(Boolean).join(' ');
  return { animal, markLabel, number, speech, label };
}
