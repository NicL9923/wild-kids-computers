import type { Profile } from '../../core/storage/schemas.ts';
import { allActivityModules } from '../../registry/activities.ts';
import type { BridgeResult, NewProfile, SessionStore, Update } from '../session/sessionStore.ts';

const allDefinitions = allActivityModules.map((module) => module.definition);

/**
 * Saves a profile update so any visibility repair required by a band change is persisted before
 * the new band is committed. Both Parent corner and Field guide share this path.
 */
export function saveProfileWithBand(
  store: SessionStore,
  profileId: string,
  update: Update<NewProfile>,
): Promise<BridgeResult<Profile>> {
  return store.saveProfile(profileId, update, allDefinitions);
}
