import { useEffect, useMemo, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { GALLERY_PICTURE_PREFIX } from '../../desktop/labels.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import { withGalleryPictureCopy, type ToyComputerJobsLevel } from './level.ts';
import { jobSteps } from './steps.ts';

/**
 * Gives the child a plain job and all toy apps. For the SH-A2 job ("my-picture-go"), it loads a
 * copy of the child's newest gallery painting into the in-memory toy desktop (falling back to a
 * bundled fox when the gallery is empty), so no real painting can ever be renamed or lost.
 */
export default function ToyComputerJobsActivity({ level, band, kit }: ActivityProps<ToyComputerJobsLevel>) {
  const [loadedCopy, setLoadedCopy] = useState<{ level: ToyComputerJobsLevel; forLevel: ToyComputerJobsLevel } | null>(
    null,
  );
  const needsCopy = level.job === 'my-picture-go' && level.copyNodeId !== undefined;

  useEffect(() => {
    if (!needsCopy || level.copyNodeId === undefined) return undefined;
    const copyNodeId = level.copyNodeId;
    let active = true;
    const loadCopy = async () => {
      const listed = await kit.pictures.list('gallery');
      if (!active) return;
      const newest = listed.ok ? listed.value[0]?.id : undefined;
      const resolved =
        newest === undefined
          ? level
          : {
              ...level,
              desktop: withGalleryPictureCopy(level.desktop, copyNodeId, `${GALLERY_PICTURE_PREFIX}${newest}`),
            };
      setLoadedCopy({ level: resolved, forLevel: level });
    };
    void loadCopy();
    return () => {
      active = false;
    };
  }, [needsCopy, level, kit.pictures]);

  const resolvedLevel = needsCopy ? (loadedCopy?.forLevel === level ? loadedCopy.level : null) : level;
  const active = resolvedLevel ?? level;
  const steps = useMemo(() => jobSteps(active), [active]);

  if (resolvedLevel === null) return null;
  return <LessonDesktop level={resolvedLevel} band={band} kit={kit} steps={steps} />;
}
