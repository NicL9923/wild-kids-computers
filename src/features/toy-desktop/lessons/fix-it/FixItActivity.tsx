import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import type { Size } from '../../model/geometry.ts';
import { fitDesktop } from '../../desktop/layout.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import { placeRightOffSide, type FixItLevel } from './level.ts';
import { fixSteps } from './steps.ts';

/** Fixes small problems on the toy computer: sound off, and windows minimized, hidden, or off the edge. */
export default function FixItActivity({ level, band, kit }: ActivityProps<FixItLevel>) {
  const hasRightOffSide = level.faults.some((fault) => fault.kind === 'window-off-side' && fault.side === 'right');
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [measured, setMeasured] = useState<{ level: FixItLevel; size: Size } | null>(null);
  const measuredSize = measured?.level === level ? measured.size : null;

  useLayoutEffect(() => {
    if (!hasRightOffSide || measuredSize !== null) return;
    const viewport = hostRef.current?.querySelector('.td-viewport');
    if (!(viewport instanceof HTMLElement)) return;
    const { width, height } = viewport.getBoundingClientRect();
    if (!(width > 0 && height > 0)) return;
    const fit = fitDesktop({ width, height });
    if (fit.size.width === level.desktop.size.width && fit.size.height === level.desktop.size.height) return;
    setMeasured({ level, size: fit.size });
  }, [hasRightOffSide, level, measuredSize]);

  const placedLevel = useMemo(
    () => (measuredSize === null ? level : placeRightOffSide(level, measuredSize)),
    [level, measuredSize],
  );
  const steps = useMemo(() => fixSteps(placedLevel), [placedLevel]);

  if (!hasRightOffSide) {
    return <LessonDesktop level={level} band={band} kit={kit} steps={steps} />;
  }
  return (
    <div ref={hostRef} style={{ display: 'contents' }}>
      <LessonDesktop
        key={measuredSize === null ? 'unmeasured' : 'measured'}
        level={placedLevel}
        band={band}
        kit={kit}
        steps={steps}
      />
    </div>
  );
}
