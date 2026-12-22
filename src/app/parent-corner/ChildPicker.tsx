import { Avatar } from '../../components/ui/Avatar.tsx';
import { ProfileColorMark } from '../../components/ui/ProfileColorMark.tsx';
import { SegmentedChoice } from '../../components/ui/SegmentedChoice.tsx';
import type { Profile } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { profileCues } from '../profiles/profileIdentity.ts';
import { strings } from './strings.ts';

/** Which child the pages show. It never changes who is playing. */
export function ChildPicker({
  profiles,
  value,
  onValueChange,
}: {
  profiles: readonly Profile[];
  value: string;
  onValueChange: (profileId: string) => void;
}) {
  return (
    <div className='wk-parent-picker'>
      <SegmentedChoice
        label={t(strings.lookingAt)}
        value={value}
        onValueChange={onValueChange}
        options={profiles.map((profile) => {
          const { markLabel, label } = profileCues(profile, profiles);
          return {
            value: profile.id,
            label: profile.name ?? label,
            icon: (
              <span className='wk-parent-badge' aria-hidden='true'>
                <Avatar avatarId={profile.avatarId} size='var(--wk-picker-picture)' />
                <ProfileColorMark colorId={profile.colorId} label={markLabel} />
              </span>
            ),
          };
        })}
      />
    </div>
  );
}
