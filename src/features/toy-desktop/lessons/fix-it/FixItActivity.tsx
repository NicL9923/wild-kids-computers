import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import type { DesktopAction, Transition } from '../../model/desktop.ts';
import { applyFault, isFaultFixed } from '../../model/faults.ts';
import { MIN_VISIBLE_TITLE_BAR, type Size } from '../../model/geometry.ts';
import { hasEvent } from '../../model/goals.ts';
import { findWindow, type DesktopState } from '../../model/state.ts';
import { fitDesktop } from '../../desktop/layout.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import { placeRightOffSide, type FixItLevel } from './level.ts';
import { fixSteps } from './steps.ts';

function offEdgeX(side: 'left' | 'right', desktopWidth: number, windowWidth: number): number {
  return side === 'left' ? MIN_VISIBLE_TITLE_BAR - windowWidth : desktopWidth - MIN_VISIBLE_TITLE_BAR;
}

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
  const { solvedOffSide, steps } = useMemo(() => {
    const solved = new Set<string>();
    return { solvedOffSide: solved, steps: fixSteps(placedLevel, solved) };
  }, [placedLevel]);

  const onDesktopEvent = useCallback(
    (transition: Transition, _action: DesktopAction, restored: boolean): void => {
      if (restored) {
        solvedOffSide.clear();
        return;
      }
      for (const fault of placedLevel.faults) {
        if (fault.kind !== 'window-off-side') continue;
        if (hasEvent(transition.events, 'window-closed', (event) => event.windowId === fault.windowId)) {
          solvedOffSide.delete(fault.windowId);
          continue;
        }
        if (
          isFaultFixed(transition.state, fault) &&
          (hasEvent(transition.events, 'window-moved', (event) => event.windowId === fault.windowId) ||
            hasEvent(transition.events, 'window-maximized', (event) => event.windowId === fault.windowId))
        ) {
          solvedOffSide.add(fault.windowId);
        }
      }
    },
    [placedLevel.faults, solvedOffSide],
  );

  const onDesktopResize = useCallback(
    (prev: DesktopState, next: DesktopState, movedWindowIds: ReadonlySet<string>): DesktopState =>
      placedLevel.faults.reduce((current, fault) => {
        if (fault.kind !== 'window-off-side') return current;
        const prevWin = findWindow(prev, fault.windowId);
        const nextWin = findWindow(current, fault.windowId);
        // Never crash on a closed window or undo a window the child already moved into view.
        if (prevWin === undefined || nextWin === undefined) return current;
        if (solvedOffSide.has(fault.windowId)) return current;
        if (nextWin.minimized) {
          if (movedWindowIds.has(fault.windowId) && isFaultFixed(prev, fault)) return current;
          // Keep minimized windows minimized while preserving their off-edge x position.
          const x = offEdgeX(fault.side, current.size.width, nextWin.rect.width);
          return {
            ...current,
            windows: current.windows.map((w) => (w.id === fault.windowId ? { ...w, rect: { ...w.rect, x } } : w)),
          };
        }
        if (isFaultFixed(prev, fault)) return current;
        // Put back off the edge if untouched, or if the resize alone made it mostly visible.
        if (!movedWindowIds.has(fault.windowId) || isFaultFixed(current, fault)) {
          return applyFault(current, fault);
        }
        return current;
      }, next),
    [placedLevel.faults, solvedOffSide],
  );

  if (!hasRightOffSide) {
    return (
      <LessonDesktop
        level={level}
        band={band}
        kit={kit}
        steps={steps}
        onDesktopResize={onDesktopResize}
        onDesktopEvent={onDesktopEvent}
      />
    );
  }
  return (
    <div ref={hostRef} style={{ display: 'contents' }}>
      <LessonDesktop
        key={measuredSize === null ? 'unmeasured' : 'measured'}
        level={placedLevel}
        band={band}
        kit={kit}
        steps={steps}
        onDesktopResize={onDesktopResize}
        onDesktopEvent={onDesktopEvent}
      />
    </div>
  );
}
