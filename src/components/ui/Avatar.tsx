import { AVATARS, displayedAvatarId } from './avatars.ts';

export interface AvatarProps {
  /** A saved avatar id. An id this build does not know shows the first avatar instead of nothing. */
  avatarId: string;
  /** The accessible name. Leave it out when the avatar sits inside a labelled control. */
  label?: string | undefined;
  /** A size token, such as var(--wk-target-min). Defaults to twice the minimum target. */
  size?: string | undefined;
}

/** An animal avatar on a round plate. */
export function Avatar({ avatarId, label, size }: AvatarProps) {
  const shown = displayedAvatarId(avatarId);
  const style = size === undefined ? undefined : { '--wk-avatar-size': size };
  return (
    <span className='wk-avatar' style={style} data-avatar={shown}>
      <img src={AVATARS[shown]} alt={label ?? ''} draggable={false} />
    </span>
  );
}
