import { useCallback, useState, type RefObject } from 'react';
import type { Scope } from '../../../core/activityKit/scope.ts';
import { flattenDocument } from '../../../core/paint/document.ts';
import { wrapSurface } from '../../../core/paint/surface.ts';
import type { PictureEffect } from '../../../core/paint/types.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { AudioEngine } from '../../../audio/audioEngine.ts';
import { strings } from '../strings.ts';
import { DisposedError, type EffectRunner } from '../worker/effectRunner.ts';
import type { StudioDocument } from './studioDocument.ts';
import type { Locks } from './useLocks.ts';

interface WholePictureOptions {
  readonly scope: Scope;
  readonly audio: AudioEngine;
  readonly locks: Locks;
  readonly runnerRef: RefObject<EffectRunner | null>;
  readonly studioRef: RefObject<StudioDocument>;
  readonly settle: () => void;
  readonly trackWork: (work: Promise<void>) => void;
  readonly say: (handle: SpokenHandle) => void;
}

/** Runs the magic that changes the whole picture at once. Painting waits for it. */
export function useWholePicture(options: WholePictureOptions) {
  const { scope, audio, runnerRef, studioRef, settle, trackWork, say } = options;
  const { acquireLock, isLocked } = options.locks;
  /** The last one failed, so the picture did not change. The screen says so. */
  const [failed, setFailed] = useState(false);

  const run = useCallback(
    async (chosen: PictureEffect) => {
      const runner = runnerRef.current;
      if (runner === null || isLocked()) return;
      settle();
      setFailed(false);
      const target = studioRef.current;
      const version = target.version;
      const hadMask = target.doc.mask !== null;
      const source = hadMask ? flattenDocument(target.doc) : target.doc.paint;
      const release = acquireLock('effect');
      audio.play('sparkle');
      const work = (async () => {
        try {
          const pixels = await runner.run(chosen, source);
          // A result for a picture that changed meanwhile is dropped. On a coloring page, bake the
          // flattened result and clear the mask in one undoable step so undo restores both.
          if (studioRef.current === target && !scope.disposed) {
            if (hadMask) {
              target.replaceFrom(version, wrapSurface(target.doc.width, target.doc.height, pixels), null, null);
            } else {
              target.replacePaintFrom(version, pixels);
            }
          }
        } catch (error) {
          if (error instanceof DisposedError || scope.disposed) return;
          console.error(error);
          setFailed(true);
          say(strings.effectFailed);
        }
      })();
      trackWork(work);
      try {
        await work;
      } finally {
        release();
      }
    },
    [acquireLock, audio, isLocked, runnerRef, say, scope, settle, studioRef, trackWork],
  );
  const clearFailed = useCallback(() => setFailed(false), []);

  return { run, failed, clearFailed };
}
