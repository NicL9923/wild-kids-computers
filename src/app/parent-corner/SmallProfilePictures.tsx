import { Avatar } from '../../components/ui/Avatar.tsx';
import { ProfileColorMark } from '../../components/ui/ProfileColorMark.tsx';
import type { Profile } from '../../core/storage/schemas.ts';
import { profileCues } from '../profiles/profileIdentity.ts';

/** A child's animal and color beside their name, small. The name says who it is to a screen reader. */
export function SmallProfilePictures({ profile, profiles }: { profile: Profile; profiles: readonly Profile[] }) {
  return (
    <span className='wk-parent-badge wk-parent-small' aria-hidden='true'>
      <Avatar avatarId={profile.avatarId} size='var(--wk-small-picture)' />
      <ProfileColorMark colorId={profile.colorId} label={profileCues(profile, profiles).markLabel} />
    </span>
  );
}
