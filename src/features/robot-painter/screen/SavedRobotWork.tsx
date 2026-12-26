import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import { strings as shellStrings } from '../../../activityShell/strings.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import type { Program } from '../engine/program.ts';
import { ROUND_KEY_PREFIX, withOnlyRoundProgram, type RobotWork } from '../savedWork.ts';

/**
 * Waits until the child's saved robot work has loaded before mounting the editor. Shared by
 * `RobotPainter`, `RobotChoicesActivity`, `RobotEventsActivity`, and `RobotNewPicturesActivity`
 * so no screen can ever initialize editor state from temporary defaults.
 */
export function SavedRobotWork({
  kit,
  workKey,
  children,
}: {
  readonly kit: Pick<ActivityKit<RobotWork>, 'state'>;
  readonly workKey: string;
  readonly children: (work: RobotWork) => ReactNode;
}) {
  if (!kit.state.loaded) return <p className='wk-visually-hidden'>{t(shellStrings.loading)}</p>;
  return (
    <div key={workKey} style={{ display: 'contents' }}>
      {children(kit.state.value)}
    </div>
  );
}

/**
 * Persists a robot program under `key` immediately on every change and clears stale `round:*`
 * keys when `onlyRound` is true so only the active generated puzzle stays saved.
 */
export function useSavedProgramSync(
  kit: Pick<ActivityKit<RobotWork>, 'state'>,
  key: string,
  program: Program,
  options: { readonly onlyRound?: boolean } = {},
): (next: Program) => void {
  const { update } = kit.state;
  const onlyRound = options.onlyRound === true;
  const savedRef = useRef(program);

  const save = useCallback(
    (next: Program) => {
      savedRef.current = next;
      update((work) =>
        onlyRound ? withOnlyRoundProgram(work, key, next) : { ...work, programs: { ...work.programs, [key]: next } },
      );
    },
    [key, onlyRound, update],
  );

  useEffect(() => {
    if (onlyRound) {
      const hasStaleRound = Object.keys(kit.state.value.programs).some(
        (entryKey) => entryKey.startsWith(ROUND_KEY_PREFIX) && entryKey !== key,
      );
      if (hasStaleRound) {
        savedRef.current = program;
        update((work) => withOnlyRoundProgram(work, key, program));
        return;
      }
    }
    if (savedRef.current === program) return;
    save(program);
  }, [key, kit.state.value.programs, onlyRound, program, save, update]);

  return save;
}
