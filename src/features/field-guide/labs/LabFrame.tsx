import { useEffect, useEffectEvent, useLayoutEffect, type ReactNode } from 'react';
import { useScope } from '../../../activityShell/useScope.ts';
import { visualBand } from '../../../core/bands.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { LabProps } from './Lab.tsx';
import { useCheckpoint } from '../useCheckpoint.ts';

interface FrameProps extends LabProps {
  readonly prompt: SpokenHandle;
  readonly finished?: boolean;
  readonly running?: boolean;
  readonly children: ReactNode;
}

export function LabFrame({ band, prompt, children, muted, speak, show, checkpoint, finished, running }: FrameProps) {
  useCheckpoint(checkpoint, running === true);
  useEffect(() => {
    if (finished) checkpoint?.();
  }, [checkpoint, finished]);
  // The host can pass a fresh callback when its navigation or progress changes.
  const scope = useScope();
  const announce = useEffectEvent(speak);
  // Sync before paint so the header instruction always matches the open tab and question.
  useLayoutEffect(() => show(prompt), [show, prompt]);
  useEffect(() => {
    // The host clears its previous speech in its own effect, after child effects.
    if (!muted) return scope.setTimeout(() => announce(prompt), 0);
    return undefined;
  }, [prompt, muted, scope]);

  return (
    <div className='wk-lab' data-band={visualBand(band)} data-age-band={band}>
      {children}
    </div>
  );
}
