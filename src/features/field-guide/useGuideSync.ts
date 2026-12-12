import { useCallback, useEffect, useRef, useState } from 'react';
import { isEntryOf } from '../../app/session/sessionStore.ts';
import { useSessionStore } from '../../app/session/sessionHooks.ts';
import { journalDocument, LocalBackend, sync, type Journal, type Snapshot } from '../../core/curriculum/sync.ts';

// Opt in from the adult view. Keep the demo copy for this guide visit only, so closing
// the guide or changing players drops both the copy and the reconnect listener.
export function useGuideSync(profileId: string, update: (change: (current: Journal) => Journal) => void) {
  const store = useSessionStore();
  const lastProfile = useRef<{ profile: Snapshot['profile']; modified: number } | null>(null);
  const [backend] = useState(() => new LocalBackend());
  const [requested, setRequested] = useState(0);
  const [message, setMessage] = useState<'synced' | 'failed'>();
  const request = useCallback(() => {
    setMessage(undefined);
    setRequested((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!requested) return undefined;
    let active = true;
    function read(): Snapshot {
      const current = store.getSnapshot();
      const entry = current.activityStates['field-guide'];
      if (!active || current.activeProfile?.id !== profileId || !entry?.loaded || !isEntryOf(entry, journalDocument))
        throw new Error('Player changed');
      if (lastProfile.current?.profile !== current.activeProfile) {
        lastProfile.current = {
          profile: current.activeProfile,
          modified: Math.max(Date.now(), (lastProfile.current?.modified ?? 0) + 1),
        };
      }
      return { family: 'local', ...lastProfile.current, journal: entry.state };
    }
    const reconnect = () => {
      void sync(backend, read, (next) => {
        const current = lastProfile.current;
        if (current && JSON.stringify(current.profile) !== JSON.stringify(next.profile)) {
          store.updateProfile(profileId, () => next.profile);
          const saved = store.getSnapshot().activeProfile;
          if (saved) lastProfile.current = { profile: saved, modified: next.modified };
        }
        update(() => next.journal);
      }).then(
        () => {
          if (active) setMessage('synced');
          return;
        },
        () => {
          if (active) setMessage('failed');
        },
      );
    };
    reconnect();
    window.addEventListener('online', reconnect);
    return () => {
      active = false;
      window.removeEventListener('online', reconnect);
    };
  }, [backend, requested, profileId, store, update]);
  return { request, message };
}
