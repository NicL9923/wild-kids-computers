import { SegmentedChoice } from '../../components/ui/SegmentedChoice.tsx';
import type { Profile } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { profileCues } from '../profiles/profileIdentity.ts';
import { SmallProfilePictures } from './SmallProfilePictures.tsx';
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
          const { label } = profileCues(profile, profiles);
          return {
            value: profile.id,
            label: profile.name ?? label,
            icon: <SmallProfilePictures profile={profile} profiles={profiles} />,
          };
        })}
      />
    </div>
  );
}
