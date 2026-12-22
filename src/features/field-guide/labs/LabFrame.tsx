import { Volume2 } from 'lucide-react';
import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { useScope } from '../../../activityShell/useScope.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { LabProps } from './Lab.tsx';
import { useCheckpoint } from '../useCheckpoint.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';

interface FrameProps extends LabProps {
  readonly prompt: SpokenHandle;
  readonly finished?: boolean;
  readonly running?: boolean;
  readonly children: ReactNode;
}

export function LabFrame({
  band,
  prompt,
  children,
  muted,
  speak,
  speakLabel,
  checkpoint,
  finished,
  running,
}: FrameProps) {
  useCheckpoint(checkpoint, running === true);
  useEffect(() => {
    if (finished) checkpoint?.();
  }, [checkpoint, finished]);
  // The host can pass a fresh callback when its navigation or progress changes.
  const scope = useScope();
  const sayControl = useSpeakControl(speakLabel, muted);
  const announce = useEffectEvent(speak);
  useEffect(() => {
    // The host clears its previous speech in its own effect, after child effects.
    if (!muted) return scope.setTimeout(() => announce(prompt), 0);
    return undefined;
  }, [prompt, muted, scope]);

  return (
    <div className='wk-lab' data-band={band}>
      <div className='wk-lab-prompt'>
        <button
          type='button'
          aria-label={t(controls.replay)}
          disabled={muted}
          {...sayControl(controls.replay)}
          onClick={() => speak(prompt)}
        >
          <Volume2 aria-hidden />
        </button>
        <p aria-live='polite'>{t(prompt)}</p>
      </div>
      {children}
    </div>
  );
}
