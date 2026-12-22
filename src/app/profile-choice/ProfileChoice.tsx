import { useNavigate } from '@tanstack/react-router';
import { useRef } from 'react';
import { MuteControl } from '../../activityShell/ShellControls.tsx';
import { useAudio } from '../../audio/AudioProvider.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { IconButton } from '../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../components/ui/InterfaceIcon.tsx';
import { ProfileColorMark } from '../../components/ui/ProfileColorMark.tsx';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import type { Profile } from '../../core/storage/schemas.ts';
import { HOME_PATH, PARENT_CORNER_PATH } from '../paths.ts';
import { profileCues } from '../profiles/profileIdentity.ts';
import { useDefaultVolume, useProfiles } from '../session/sessionHooks.ts';
import { ReplayButton, useSpeakOnShow } from '../shell/Instruction.tsx';
import { strings as shellStrings } from '../shell/strings.ts';
import { strings as startStrings } from '../start/strings.ts';
import { strings } from './strings.ts';
import '../shell/shell.css';
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';

const QUESTION = [strings.heading];
const NOT_OPENED = [startStrings.unavailable, strings.heading];

/**
 * "Who is playing?" Each child is a big button with their animal, their color mark, and their
 * name when they have one, so a child who cannot read finds theirs by picture. The question is
 * spoken. Shared animals also speak their marks on hover or keyboard focus. No child is chosen
 * yet, so it speaks at the default volume whatever the last child muted, with its own mute.
 *
 * When the saved things of the child chosen last could not be opened, it says so first, and the
 * grown-ups control leads to the parent corner, where an adult can delete that profile. Choosing
 * the child again tries again. Every other child still opens as usual.
 */
export default function ProfileChoice() {
  const { profiles, notOpened, chooseProfile } = useProfiles();
  const navigate = useNavigate();
  const audio = useAudio();
  const spoken = useRef<string | null>(null);
  const instruction = notOpened === null ? QUESTION : NOT_OPENED;
  // Before the question is spoken, which the last child's mute would otherwise silence.
  useDefaultVolume();
  useSpeakOnShow(instruction);

  const sayName = (profile: Profile, speech: readonly SpokenHandle[]) => {
    if (spoken.current === profile.id) return;
    spoken.current = profile.id;
    void audio.speakLabel(speech);
  };

  const choose = (profile: Profile) => {
    audio.play('tap');
    chooseProfile(profile.id);
    void navigate({ to: HOME_PATH });
  };

  return (
    <main className='wk-choose'>
      <div className='wk-choose-mute'>
        <MuteControl />
      </div>
      <header className='wk-choose-head'>
        <ReplayButton handles={instruction} />
        <ScreenHeading className='wk-choose-heading'>{t(strings.heading)}</ScreenHeading>
      </header>
      {notOpened !== null && <p className='wk-choose-problem'>{t(startStrings.unavailable)}</p>}
      <ul className='wk-choose-list'>
        {profiles.map((profile) => {
          const { label, number, speech } = profileCues(profile, profiles);
          return (
            <li key={profile.id}>
              <button
                type='button'
                className='wk-choose-profile'
                aria-label={label}
                data-profile={profile.id}
                onClick={() => choose(profile)}
                onFocus={() => sayName(profile, speech)}
                onBlur={() => {
                  spoken.current = null;
                }}
                onPointerEnter={() => sayName(profile, speech)}
                onPointerLeave={() => {
                  spoken.current = null;
                }}
              >
                <Avatar avatarId={profile.avatarId} size='calc(var(--wk-target-large) * 1.25)' />
                <span className='wk-choose-name'>
                  <ProfileColorMark colorId={profile.colorId} />
                  {number !== null && <span>{t(number)}</span>}
                  {profile.name !== undefined && <span>{profile.name}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {notOpened !== null && (
        <div className='wk-corner-control'>
          <IconButton
            label={t(shellStrings.grownUps)}
            icon={<InterfaceIcon name='parent-corner' />}
            onClick={() => void navigate({ to: PARENT_CORNER_PATH })}
          />
        </div>
      )}
    </main>
  );
}
