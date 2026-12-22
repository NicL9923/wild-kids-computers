import { UserPlus } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import type { OrphanedFolder } from '../../core/storage/adoption.ts';
import { MAX_PROFILES } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { PictureThumbnail } from '../../features/paint-studio/gallery/PictureThumbnail.tsx';
import { useProfiles, useSessionStore } from '../session/sessionHooks.ts';
import { ProfileEditor } from './ProfilesSection.tsx';
import { pictureName } from './dates.ts';
import { strings } from './strings.ts';
import { useChildPictures } from './useChildPictures.ts';

const PICTURES_SHOWN = 4;

/** Saved pictures that no child owns, with a way to give them to one. Shows only when there are some. */
export function AdoptSection() {
  const store = useSessionStore();
  const { profiles } = useProfiles();
  const [found, setFound] = useState<readonly OrphanedFolder[]>([]);
  const [failed, setFailed] = useState(false);
  const [adopting, setAdopting] = useState<string | null>(null);
  const headingId = useId();

  // Looks again whenever the list of children changes: a child added or deleted changes the answer.
  useEffect(() => {
    let live = true;
    void (async () => {
      const result = await store.findOrphanedFolders();
      if (!live) return;
      setFailed(!result.ok);
      if (result.ok) setFound(result.value.filter((folder) => !profiles.some((p) => p.id === folder.profileId)));
    })();
    return () => {
      live = false;
    };
  }, [store, profiles]);

  // A folder just adopted leaves at once, before the next look answers.
  const orphans = found.filter((folder) => !profiles.some((profile) => profile.id === folder.profileId));
  if (orphans.length === 0 && !failed) return null;
  const full = profiles.length >= MAX_PROFILES;

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.orphans)}</h2>
      <p className='wk-parent-about'>{t(strings.orphansAbout)}</p>
      {failed && (
        <p role='alert' className='wk-parent-problem-text'>
          {t(strings.orphansProblem)}
        </p>
      )}
      {full && <p className='wk-parent-about'>{t(strings.profilesFull)}</p>}
      {orphans.map((folder) => (
        <Folder key={folder.profileId} folder={folder} disabled={full} onAdopt={() => setAdopting(folder.profileId)} />
      ))}
      {adopting !== null && (
        <ProfileEditor editing={{ kind: 'adopt', profileId: adopting }} onDone={() => setAdopting(null)} />
      )}
    </section>
  );
}

function Folder({ folder, disabled, onAdopt }: { folder: OrphanedFolder; disabled: boolean; onAdopt: () => void }) {
  const pictures = useChildPictures(folder.profileId);
  return (
    <div className='wk-parent-group'>
      <p className='wk-parent-about'>
        {t(strings.orphanCount)} {folder.pictures.length}
      </p>
      <ul className='wk-overview-pictures'>
        {folder.pictures.slice(0, PICTURES_SHOWN).map((item) => (
          <li key={item.id}>
            <PictureThumbnail
              pictures={pictures}
              summary={item}
              alt={pictureName(item.updatedAt)}
              className='wk-parent-picture-img'
            />
          </li>
        ))}
      </ul>
      <div className='wk-parent-row'>
        <Button icon={<UserPlus className='wk-lucide' aria-hidden='true' />} disabled={disabled} onClick={onAdopt}>
          {t(strings.adopt)}
        </Button>
      </div>
    </div>
  );
}
