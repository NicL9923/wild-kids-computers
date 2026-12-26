import { speechSettled, type ActivityKit } from '../../../../activityShell/kit.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';

/**
 * Speaks `say` (when provided) and calls `onDone` only after both `pauseMs` has passed and the
 * spoken explanation (plus any replay started while it is on screen) has finished. When muted or
 * without a clip, speech resolves right away so `onDone` still waits the readable `pauseMs`.
 * Leaving the round cancels the pending transition.
 */
export function afterSpeech(
  kit: Pick<ActivityKit<unknown>, 'scope' | 'speak' | 'speakSequence'>,
  say: SpokenHandle | readonly SpokenHandle[] | null,
  pauseMs: number,
  onDone: () => void,
): void {
  let cancelled = false;
  let pauseDone = false;
  let speechDone = say === null;
  let finished = false;
  let checkingSettled = false;

  const finish = (): void => {
    if (cancelled || finished || kit.scope.disposed || !pauseDone || !speechDone) return;
    finished = true;
    onDone();
  };

  const settleSpeech = async (): Promise<void> => {
    if (cancelled || finished || kit.scope.disposed || checkingSettled) return;
    checkingSettled = true;
    await speechSettled(kit);
    checkingSettled = false;
    if (cancelled || finished || kit.scope.disposed) return;
    speechDone = true;
    finish();
  };

  kit.scope.own(() => {
    cancelled = true;
  });

  kit.scope.setTimeout(() => {
    pauseDone = true;
    if (say === null || speechDone) {
      speechDone = false;
      void settleSpeech();
    }
  }, pauseMs);

  if (say !== null) {
    const waitAndSettle = async (): Promise<void> => {
      await ('id' in say ? kit.speak(say) : kit.speakSequence(say));
      await settleSpeech();
    };
    void waitAndSettle();
  }
}
