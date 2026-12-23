import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Scope } from '../../../core/activityKit/scope.ts';
import { WHOLE, centerOn, clampView, zoomAt, zoomStep, type View, type WindowSize } from './viewZoom.ts';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Two fingers, or one point of the same: where their middle is and how far apart they are. */
export interface Spread {
  readonly middle: Point;
  readonly apart: number;
}

export function spreadOf(a: Point, b: Point): Spread {
  return {
    middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    apart: Math.max(1, Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y))),
  };
}

interface ViewZoomOptions {
  /** The window on the paper. It stays put while the picture inside it moves. */
  readonly windowRef: RefObject<HTMLElement | null>;
  readonly zoomable: boolean;
  /** The picture being looked at. Another one starts with all of it showing. */
  readonly picture: object;
  readonly scope: Scope;
  readonly onZoomChange?: ((scale: number) => void) | undefined;
}

/** How far the view is zoomed and moved, and the ways to change that. Points are screen points. */
export function useViewZoom({ windowRef, zoomable, picture, scope, onZoomChange }: ViewZoomOptions) {
  const [held, setHeld] = useState<{ picture: object; view: View }>({ picture, view: WHOLE });
  const view = zoomable && held.picture === picture ? held.view : WHOLE;
  const viewRef = useRef(view);
  const pinched = useRef<{ view: View; from: Spread } | null>(null);

  const box = useCallback((): { origin: Point; size: WindowSize } => {
    const element = windowRef.current;
    const rect = element?.getBoundingClientRect();
    // Measured inside the window's border, where the picture's own corner is.
    return {
      origin: { x: (rect?.left ?? 0) + (element?.clientLeft ?? 0), y: (rect?.top ?? 0) + (element?.clientTop ?? 0) },
      size: { width: element?.clientWidth || rect?.width || 0, height: element?.clientHeight || rect?.height || 0 },
    };
  }, [windowRef]);
  const inWindow = useCallback(
    (point: Point, origin: Point): Point => ({ x: point.x - origin.x, y: point.y - origin.y }),
    [],
  );

  const show = useCallback(
    (next: View): void => {
      viewRef.current = next;
      setHeld({ picture, view: next });
    },
    [picture],
  );
  useLayoutEffect(() => {
    viewRef.current = view;
  }, [view]);

  const changed = useRef(onZoomChange);
  useLayoutEffect(() => {
    changed.current = onZoomChange;
  }, [onZoomChange]);
  useEffect(() => changed.current?.(view.scale), [view.scale]);

  /** One button press closer or farther, about the middle of the window. */
  const zoomOne = useCallback(
    (direction: 1 | -1): void => {
      const { size } = box();
      const middle = { x: size.width / 2, y: size.height / 2 };
      show(zoomAt(viewRef.current, zoomStep(viewRef.current.scale, direction), middle, middle, size));
    },
    [box, show],
  );
  const panBy = useCallback(
    (dx: number, dy: number): void => {
      const { x, y, scale } = viewRef.current;
      show(clampView({ scale, x: x + dx, y: y + dy }, box().size));
    },
    [box, show],
  );
  const centerAt = useCallback(
    (point: Point): void => {
      const { origin, size } = box();
      show(centerOn(viewRef.current, inWindow(point, origin), size));
    },
    [box, inWindow, show],
  );
  /** Brings a spot on the picture, in shares of its width and height, into view if it is not. */
  const reveal = useCallback(
    (share: Point): void => {
      const { size } = box();
      const { x, y, scale } = viewRef.current;
      const at = { x: share.x * size.width * scale + x, y: share.y * size.height * scale + y };
      if (at.x >= 0 && at.y >= 0 && at.x <= size.width && at.y <= size.height) return;
      show(centerOn(viewRef.current, at, size));
    },
    [box, show],
  );
  const pinchStart = useCallback((from: Spread): void => {
    pinched.current = { view: viewRef.current, from };
  }, []);
  const pinchMove = useCallback(
    (to: Spread): void => {
      const start = pinched.current;
      if (start === null) return;
      const { origin, size } = box();
      const scale = start.view.scale * (to.apart / start.from.apart);
      show(zoomAt(start.view, scale, inWindow(start.from.middle, origin), inWindow(to.middle, origin), size));
    },
    [box, inWindow, show],
  );

  // A trackpad pinch arrives as a wheel with Ctrl held. A plain wheel moves a zoomed picture.
  useEffect(() => {
    const element = windowRef.current;
    if (element === null || !zoomable) return undefined;
    return scope.listen(
      element,
      'wheel',
      (event: WheelEvent) => {
        if (!event.ctrlKey && viewRef.current.scale === 1) return;
        event.preventDefault();
        if (!event.ctrlKey) {
          panBy(-event.deltaX, -event.deltaY);
          return;
        }
        const { origin, size } = box();
        const at = inWindow({ x: event.clientX, y: event.clientY }, origin);
        const scale = viewRef.current.scale * Math.exp(-event.deltaY / 100);
        show(zoomAt(viewRef.current, scale, at, at, size));
      },
      { passive: false },
    );
  }, [windowRef, zoomable, scope, box, inWindow, panBy, show]);

  return { view, viewRef, zoomOne, panBy, centerAt, reveal, pinchStart, pinchMove };
}
