import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import type { Band } from '../../../../core/bands.ts';
import { fitDesktop } from '../../desktop/layout.ts';
import type { DesktopAction, Transition } from '../../model/desktop.ts';
import { isFaultFixed } from '../../model/faults.ts';
import type { Size } from '../../model/geometry.ts';
import { hasEvent } from '../../model/goals.ts';
import { findWindow, type DesktopState } from '../../model/state.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import {
  defaultOffSideMetrics,
  placeOffSideLevel,
  placeOffSideWindow,
  type FixItLevel,
  type OffSideMetrics,
} from './level.ts';
import { fixSteps } from './steps.ts';

function parsePx(value: string, fallback: number): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function readScale(root: HTMLElement | null): number | null {
  const viewport = root?.querySelector<HTMLElement>('.td-viewport') ?? null;
  if (viewport === null) return null;
  const { width, height } = viewport.getBoundingClientRect();
  if (!(width > 0 && height > 0)) return null;
  return fitDesktop({ width, height }).scale;
}

function measureTargetPx(root: HTMLElement, fallback: number): number {
  const monitor = root.querySelector<HTMLElement>('.td-monitor');
  if (monitor === null) return fallback;
  const probe = root.ownerDocument.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--wk-target-min)';
  monitor.append(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return width > 0 ? width : fallback;
}

function readOffSideMetrics(root: HTMLElement | null, band: Band): { size: Size; metrics: OffSideMetrics } | null {
  const viewport = root?.querySelector<HTMLElement>('.td-viewport') ?? null;
  if (root === null || viewport === null) return null;
  const { width, height } = viewport.getBoundingClientRect();
  if (!(width > 0 && height > 0)) return null;
  const fit = fitDesktop({ width, height });
  const monitor = root.querySelector<HTMLElement>('.td-monitor');
  const os = monitor?.getAttribute('data-os');
  const controlSide: 'left' | 'right' = os === 'mac' ? 'left' : 'right';
  const fallback = defaultOffSideMetrics(band, fit.scale, controlSide);
  const contrastBorder =
    root.ownerDocument.documentElement.getAttribute('data-contrast') === 'high' ? 3 : fallback.borderPx;
  const win = root.querySelector<HTMLElement>('[data-window]');
  const titleBar = win?.querySelector<HTMLElement>('.td-title-bar') ?? null;
  const winStyle = win === null ? null : getComputedStyle(win);
  const barStyle = titleBar === null ? null : getComputedStyle(titleBar);
  const borderPx =
    winStyle === null
      ? contrastBorder
      : parsePx(controlSide === 'left' ? winStyle.borderLeftWidth : winStyle.borderRightWidth, contrastBorder);
  const paddingPx =
    barStyle === null
      ? fallback.paddingPx
      : parsePx(controlSide === 'left' ? barStyle.paddingLeft : barStyle.paddingRight, fallback.paddingPx);
  const gapPx = barStyle === null ? fallback.gapPx : parsePx(barStyle.columnGap || barStyle.gap, fallback.gapPx);
  const targetPx = measureTargetPx(root, fallback.targetPx);
  return {
    size: fit.size,
    metrics: { scale: fit.scale, targetPx, borderPx, paddingPx, gapPx, controlSide },
  };
}

function asRestored(state: DesktopState, windowId: string): DesktopState {
  return {
    ...state,
    windows: state.windows.map((w) => (w.id === windowId ? { ...w, minimized: false } : w)),
  };
}

/** Fixes small problems on the toy computer: sound off, and windows minimized, hidden, or off the edge. */
export default function FixItActivity({ level, band, kit }: ActivityProps<FixItLevel>) {
  const hasOffSide = level.faults.some((fault) => fault.kind === 'window-off-side');
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [measured, setMeasured] = useState<{ level: FixItLevel; size: Size; metrics: OffSideMetrics } | null>(null);
  const [layoutKey, setLayoutKey] = useState(0);
  const currentMeasured = measured?.level === level ? measured : null;

  useLayoutEffect(() => {
    if (!hasOffSide) return undefined;
    const host = hostRef.current;
    if (host === null) return undefined;
    const syncInitial = () => {
      const read = readOffSideMetrics(host, band);
      if (read === null) return;
      setMeasured((prev) => (prev?.level === level ? prev : { level, size: read.size, metrics: read.metrics }));
    };
    syncInitial();

    // Re-run off-side placement when viewport scale, OS control side, text size, contrast, or captions change.
    let lastScale = readScale(host);
    const resizeObserver = new ResizeObserver(() => {
      const nextScale = readScale(host);
      if (nextScale !== null && nextScale !== lastScale) {
        lastScale = nextScale;
        setLayoutKey((count) => count + 1);
      }
    });
    const viewport = host.querySelector<HTMLElement>('.td-viewport');
    if (viewport !== null) resizeObserver.observe(viewport);
    const observer = new MutationObserver(() => {
      setLayoutKey((count) => count + 1);
    });
    const monitor = host.querySelector<HTMLElement>('.td-monitor');
    if (monitor !== null) observer.observe(monitor, { attributes: true, attributeFilter: ['data-os'] });
    observer.observe(host.ownerDocument.documentElement, {
      attributes: true,
      attributeFilter: ['data-text-size', 'data-contrast', 'data-captions', 'data-letter-spacing'],
    });
    return () => {
      resizeObserver.disconnect();
      observer.disconnect();
    };
  }, [hasOffSide, level, band]);

  const placedLevel = useMemo(
    () => (currentMeasured === null ? level : placeOffSideLevel(level, currentMeasured.size, currentMeasured.metrics)),
    [level, currentMeasured],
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
      if (hasEvent(transition.events, 'window-restored')) {
        setLayoutKey((count) => count + 1);
      }
    },
    [placedLevel.faults, solvedOffSide],
  );

  const onDesktopResize = useCallback(
    (prev: DesktopState, next: DesktopState, movedWindowIds: ReadonlySet<string>): DesktopState => {
      const read = readOffSideMetrics(hostRef.current, band);
      const metrics = read?.metrics ?? defaultOffSideMetrics(band);
      const controlCount = placedLevel.parts?.windowControls?.length ?? 0;
      return placedLevel.faults.reduce((current, fault) => {
        if (fault.kind !== 'window-off-side') return current;
        const prevWin = findWindow(prev, fault.windowId);
        const nextWin = findWindow(current, fault.windowId);
        // Never crash on a closed window or undo a window the child already moved into view.
        if (prevWin === undefined || nextWin === undefined) return current;
        if (solvedOffSide.has(fault.windowId)) return current;
        // Keep a partially moved window where the child put it unless resizing alone would solve it
        // (checked as if restored, so minimized windows keep their place on unrelated resizes).
        if (movedWindowIds.has(fault.windowId) && !isFaultFixed(asRestored(current, fault.windowId), fault)) {
          return current;
        }
        return placeOffSideWindow(current, fault, metrics, controlCount);
      }, next);
    },
    [band, placedLevel.faults, placedLevel.parts?.windowControls?.length, solvedOffSide],
  );

  if (!hasOffSide) {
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
        key={currentMeasured === null ? 'unmeasured' : 'measured'}
        level={placedLevel}
        band={band}
        kit={kit}
        steps={steps}
        onDesktopResize={onDesktopResize}
        onDesktopEvent={onDesktopEvent}
        layoutKey={layoutKey}
      />
    </div>
  );
}
