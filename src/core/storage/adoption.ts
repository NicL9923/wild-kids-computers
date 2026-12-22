import type { PictureStore, PictureSummary } from '../platform/bridge.ts';
import type { Profile } from './schemas.ts';

/** Pictures saved under a profile id that the profile list no longer names. */
export interface OrphanedFolder {
  readonly profileId: string;
  /** Its gallery, newest first. */
  readonly pictures: readonly PictureSummary[];
}

/**
 * The picture folders an adult can give back to a child, such as after a damaged profile list.
 * Adopting one is adding a profile under its id, which the session's adoptProfile does.
 */
export async function findOrphanedFolders(
  store: Pick<PictureStore, 'profiles' | 'list'>,
  profiles: readonly Pick<Profile, 'id'>[],
): Promise<OrphanedFolder[]> {
  const listed = new Set(profiles.map((profile) => profile.id));
  const found: OrphanedFolder[] = [];
  for (const profileId of await store.profiles()) {
    if (listed.has(profileId)) continue;
    const pictures = await store.list(profileId, 'gallery');
    if (pictures.length > 0) found.push({ profileId, pictures });
  }
  return found;
}
