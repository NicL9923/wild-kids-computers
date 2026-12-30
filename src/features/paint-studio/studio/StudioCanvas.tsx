import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { isHeldPress } from '../../../activityShell/heldKey.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../core/paint/document.ts';
import { isEmptyRect } from '../../../core/paint/rect.ts';
import type { ToolPoint } from '../../../core/paint/types.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import { strings } from '../strings.ts';
import type { Scope } from '../../../core/activityKit/scope.ts';
import {
  CLICK_SLOP,
  PEN_UP,
  isPenDown,
  penDown,
  penKey,
  penLift,
  penMove,
  penUp,
  type PenBehavior,
  type PenResult,
  type PenState,
  type PointerKind,
  type ScreenPoint,
} from './penInput.ts';
import type { StudioDocument } from './studioDocument.ts';
import { spreadOf, useViewZoom } from './useViewZoom.ts';

/** What the canvas asks of the current tool. The studio swaps it when the tool changes. */
export interface ToolDriver {
  readonly behavior: PenBehavior;
  /** Size of the pen ring in document pixels, or 0 for none. */
  readonly ringSize: number;
  /** False for preview tools (line, shapes) that only need the final point of a coalesced batch. */
  readonly coalesce?: boolean;
  /** A picture that follows the pointer, such as the chosen stamp, with its CSS transform. */
  readonly ghost?: { readonly url: string; readonly size: number; readonly transform: string };
  begin(at: ToolPoint): void;
  move(points: readonly ToolPoint[]): void;
  end(): void;
  /** Takes back the stroke in progress, as if it never happened. */
  cancel(): void;
}

export interface StudioCanvasHandle {
  /** Ends any stroke in progress, such as when the tool changes. */
  lift(): void;
  /** Moves keyboard focus back to the canvas, such as after committing or cancelling text. */
  focus(): void;
  readonly penDown: boolean;
  /** One zoom step closer or farther. */
  zoom(direction: 1 | -1): void;
}

interface StudioCanvasProps {
  readonly studio: StudioDocument;
  readonly driver: ToolDriver;
  readonly scope: Scope;
  /** True while a whole-picture effect runs. Input waits. */
  readonly busy: boolean;
  readonly onPenChange: (down: boolean) => void;
  /** Fires only when sticky click-to-paint mode turns on or off, never during ordinary dragging. */
  readonly onStickyChange?: (sticky: boolean) => void;
  readonly handleRef: { current: StudioCanvasHandle | null };
  /** Drawn on the picture, moving and growing with it, such as the text caret. */
  readonly overlay?: ReactNode;
  /** Shown over the window on the paper, however far in it is, such as the pen-down badge. */
  readonly badges?: ReactNode;
  /** Whether two fingers, the wheel, and the zoom buttons may look closer. */
  readonly zoomable?: boolean;
  /** A press or drag moves the view instead of painting. */
  readonly moving?: boolean;
  readonly onZoomChange?: (scale: number) => void;
}

/**
 * The engine's pixels as ImageData wants them. Surfaces are always made from plain ArrayBuffers,
 * never shared memory, so wrapping them copies nothing and is safe.
 */
function isPlainPixels(data: Uint8ClampedArray): data is Uint8ClampedArray<ArrayBuffer> {
  return data.buffer instanceof ArrayBuffer;
}

function pixels(data: Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
  if (!isPlainPixels(data)) throw new TypeError('Paint pixels must not live in shared memory.');
  return data;
}

function pointerKind(event: ReactPointerEvent): PointerKind {
  return event.pointerType === 'touch' ? 'touch' : event.pointerType === 'pen' ? 'pen' : 'mouse';
}

const identity = (point: ScreenPoint): ToolPoint => point;

/** How hard a pen presses, or undefined: a mouse, a finger, and a lifting pen have no say. */
function pressureOf(event: { readonly pointerType: string; readonly pressure: number }): number | undefined {
  return event.pointerType === 'pen' && event.pressure > 0 ? event.pressure : undefined;
}

const pressed = (at: ToolPoint, pressure: number | undefined): ToolPoint =>
  pressure === undefined ? at : { ...at, pressure };

/** A second finger this soon after the first, or before it has gone anywhere, starts a pinch. */
const PINCH_WINDOW_MS = 250;
const PINCH_SLOP = 24;

const distance = (a: ScreenPoint, b: ScreenPoint): number => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

/** How long after a pen was last seen touches are taken for the hand that holds it. */
const PALM_GUARD_MS = 700;
/** How long the pointer may stay off the canvas before the pen lifts by itself. */
const LEAVE_LIFT_MS = 700;
/** Keyboard cursor steps, in document pixels. Shift moves farther. */
const KEY_STEP = 20;
const KEY_STEP_FAR = 100;

/**
 * The picture. The paint layer and the coloring page lines are two stacked canvases at the
 * document's own size, scaled together by CSS to fit. Pointer input runs through the sticky pen,
 * and the area each stroke changes is copied to the screen once per animation frame.
 */
function mapClient(clientX: number, clientY: number, box: DOMRect | undefined): ToolPoint {
  if (box === undefined || box.width === 0 || box.height === 0) return { x: 0, y: 0 };
  return {
    x: ((clientX - box.left) / box.width) * DOCUMENT_WIDTH,
    y: ((clientY - box.top) / box.height) * DOCUMENT_HEIGHT,
  };
}

export function StudioCanvas({
  studio,
  driver,
  scope,
  busy,
  onPenChange,
  onStickyChange,
  handleRef,
  overlay,
  badges,
  zoomable = false,
  moving = false,
  onZoomChange,
}: StudioCanvasProps) {
  const windowRef = useRef<HTMLDivElement>(null);
  const { view, viewRef, zoomOne, panBy, centerAt, reveal, pinchStart, pinchMove } = useViewZoom({
    windowRef,
    zoomable,
    picture: studio,
    scope,
    onZoomChange,
  });
  /** Where each finger on the picture is, by pointer. */
  const fingers = useRef(new Map<number, ScreenPoint>());
  /** The two fingers pinching. Empty, but not null, until every finger of a pinch is up. */
  const pinching = useRef<number[] | null>(null);
  /** The finger painting has only just landed, so a second finger means a pinch, not a slip. */
  const freshTouch = useRef<{ from: ScreenPoint; settled: boolean; cancel: () => void } | null>(null);
  /** The press that is moving the view: where it started and was last, and whether it wandered. */
  const sliding = useRef<{ pointerId: number; from: ScreenPoint; last: ScreenPoint; dragged: boolean } | null>(null);
  const paintRef = useRef<HTMLCanvasElement>(null);
  const maskRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const cursorElRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const penRef = useRef<PenState>(PEN_UP);
  const activePointerId = useRef<number | null>(null);
  const activeKind = useRef<PointerKind>('mouse');
  const penNear = useRef(false);
  const penGone = useRef<() => void>(() => undefined);
  /** The last pressure the pen in hand reported. */
  const lastPressure = useRef<number | undefined>(undefined);
  const pointerPosRef = useRef<ToolPoint | null>(null);
  const pointerFocusing = useRef(false);
  const driverRef = useRef(driver);
  const busyRef = useRef(busy);
  const leaveTimer = useRef<() => void>(() => undefined);
  const [cursor, setCursor] = useState<ToolPoint>({ x: DOCUMENT_WIDTH / 2, y: DOCUMENT_HEIGHT / 2 });
  const cursorRef = useRef<ToolPoint>(cursor);
  const [keyboardActive, setKeyboardActive] = useState(false);
  const keyboardActiveRef = useRef(keyboardActive);
  const [down, setDown] = useState(false);
  const downRef = useRef(down);
  const stickyRef = useRef(false);
  const keysId = useId();

  const frameScheduler = useRef<() => void>(() => undefined);

  const scopeRef = useRef(scope);

  // A pen stuck down would go on in the old color or tool. A new pick ends that stroke, with
  // what it started with, so the next one has what the child just chose.
  const liftRef = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    if (driverRef.current !== driver && penRef.current.mode === 'sticky') liftRef.current();
    driverRef.current = driver;
    busyRef.current = busy;
    scopeRef.current = scope;
    keyboardActiveRef.current = keyboardActive;
    downRef.current = down;
  }, [driver, busy, scope, keyboardActive, down]);

  const measureRect = useCallback((): DOMRect | undefined => {
    const box = paintRef.current?.getBoundingClientRect() ?? null;
    rectRef.current = box;
    return box ?? undefined;
  }, []);

  const cachedRect = useCallback((): DOMRect | undefined => {
    const box = rectRef.current;
    if (box !== null && box.width > 0 && box.height > 0) return box;
    return measureRect();
  }, [measureRect]);

  const syncCursorElement = useCallback(
    (point: ToolPoint | null): void => {
      const el = cursorElRef.current;
      if (el === null) return;
      if (point === null) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      const box = rectRef.current;
      if (box !== null && box.width > 0 && box.height > 0) {
        // The cursor lives inside the zoomed picture, so it is placed in the picture's own pixels.
        const px = ((point.x / DOCUMENT_WIDTH) * box.width) / viewRef.current.scale;
        const py = ((point.y / DOCUMENT_HEIGHT) * box.height) / viewRef.current.scale;
        el.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      } else {
        el.style.transform = 'translate3d(0px, 0px, 0)';
      }
    },
    [viewRef],
  );

  // The picture moved or grew, so where it is on screen must be read again.
  useLayoutEffect(() => {
    viewRef.current = view;
    measureRect();
    syncCursorElement(keyboardActiveRef.current ? cursorRef.current : pointerPosRef.current);
  }, [view, viewRef, measureRect, syncCursorElement]);

  useLayoutEffect(() => {
    const update = (): void => {
      measureRect();
      syncCursorElement(keyboardActiveRef.current ? cursorRef.current : pointerPosRef.current);
    };
    update();
    const paintEl = paintRef.current;
    const observer = typeof ResizeObserver === 'undefined' || paintEl === null ? null : new ResizeObserver(update);
    if (observer !== null && paintEl !== null) observer.observe(paintEl);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true, capture: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, { capture: true });
    };
  }, [measureRect, syncCursorElement]);

  useEffect(() => {
    syncCursorElement(keyboardActive ? cursor : pointerPosRef.current);
  }, [keyboardActive, cursor, syncCursorElement]);

  // Copy changed pixels to the screen once per frame, and redraw the lines when the mask changes.
  useEffect(() => {
    const paint = paintRef.current?.getContext('2d');
    const mask = maskRef.current?.getContext('2d');
    if (paint === null || paint === undefined || mask === null || mask === undefined) return undefined;
    const image = new ImageData(pixels(studio.doc.paint.data), studio.doc.width, studio.doc.height);
    let shownMask: unknown = undefined;
    let cancelFrame: (() => void) | null = null;
    const draw = (): void => {
      cancelFrame = null;
      const dirty = studio.takeDirty();
      if (!isEmptyRect(dirty)) paint.putImageData(image, 0, 0, dirty.x, dirty.y, dirty.width, dirty.height);
      if (shownMask !== studio.mask) {
        shownMask = studio.mask;
        mask.clearRect(0, 0, studio.doc.width, studio.doc.height);
        const lines = studio.mask;
        if (lines !== null) mask.putImageData(new ImageData(pixels(lines.data), lines.width, lines.height), 0, 0);
      }
    };
    const request = (): void => {
      cancelFrame ??= scopeRef.current.requestFrame(draw);
    };
    studio.invalidate();
    draw();
    const unsubscribe = studio.subscribe(request);
    frameScheduler.current = request;
    return () => {
      unsubscribe();
      cancelFrame?.();
      frameScheduler.current = () => undefined;
    };
  }, [studio]);

  function toDocument(clientX: number, clientY: number): ToolPoint {
    return mapClient(clientX, clientY, cachedRect());
  }

  /** Runs the pen's actions on the tool, mapping screen points to document points. */
  function apply(result: PenResult, map: (point: ScreenPoint) => ToolPoint, extra: readonly ToolPoint[] = []): void {
    penRef.current = result.state;
    const tool = driverRef.current;
    for (const action of result.actions) {
      if (action.kind === 'begin') tool.begin(map(action.at));
      else if (action.kind === 'move') tool.move(extra.length > 0 ? extra : [map(action.to)]);
      else tool.end();
    }
    frameScheduler.current();
    const nowDown = isPenDown(result.state);
    if (nowDown !== downRef.current) {
      downRef.current = nowDown;
      setDown(nowDown);
      onPenChange(nowDown);
    }
    const nowSticky = result.state.mode === 'sticky';
    if (nowSticky !== stickyRef.current) {
      stickyRef.current = nowSticky;
      onStickyChange?.(nowSticky);
    }
  }

  const screenToDoc = (point: ScreenPoint): ToolPoint => toDocument(point.x, point.y);

  function releaseCapture(pointerId: number | null): void {
    if (pointerId === null) return;
    const frame = frameRef.current;
    if (frame === null) return;
    try {
      if (frame.hasPointerCapture?.(pointerId)) frame.releasePointerCapture(pointerId);
    } catch {
      // Capture may already have ended.
    }
  }

  function lift(): void {
    leaveTimer.current();
    releaseCapture(activePointerId.current);
    activePointerId.current = null;
    apply(penLift(penRef.current), screenToDoc);
  }

  function stopSliding(): void {
    releaseCapture(sliding.current?.pointerId ?? null);
    sliding.current = null;
  }

  /** Forgets every finger, pan, and pinch, and lifts the pen: for when their ends may never arrive. */
  function forgetPointers(): void {
    fingers.current.clear();
    pinching.current = null;
    forgetFreshTouch();
    stopSliding();
    lift();
  }

  /** The system took one pointer away, so whatever it was doing ends here. */
  function cancelPointer(pointerId: number): void {
    if (sliding.current?.pointerId === pointerId) stopSliding();
    if (fingerUp(pointerId)) return;
    if (activePointerId.current !== null && pointerId !== activePointerId.current) return;
    lift();
  }

  useLayoutEffect(() => {
    liftRef.current = lift;
  });

  useEffect(() => {
    handleRef.current = {
      lift,
      focus: () => frameRef.current?.focus(),
      penDown: down,
      zoom: zoomOne,
    };
  });

  function seePen(): void {
    penNear.current = true;
    penGone.current();
    penGone.current = scope.setTimeout(() => {
      penNear.current = false;
    }, PALM_GUARD_MS);
  }

  /** A touch while the pen is about is most likely the side of the hand. */
  const isPalm = (event: ReactPointerEvent): boolean => event.pointerType === 'touch' && penNear.current;

  /** Takes back the stroke in progress: a resting hand began it, or it was the start of a pinch. */
  function dropStroke(): void {
    releaseCapture(activePointerId.current);
    activePointerId.current = null;
    if (!isPenDown(penRef.current)) return;
    driverRef.current.cancel();
    apply({ state: PEN_UP, actions: [] }, identity);
  }

  function forgetFreshTouch(): void {
    freshTouch.current?.cancel();
    freshTouch.current = null;
  }

  /** The finger already down that a second one may pinch with, or null when it is busy painting. */
  function firstOfPinch(): number | null {
    const slide = sliding.current;
    if (slide !== null && fingers.current.has(slide.pointerId)) return slide.pointerId;
    const fresh = freshTouch.current;
    const painting = activePointerId.current;
    if (fresh === null || painting === null || activeKind.current !== 'touch') return null;
    const at = fingers.current.get(painting);
    if (at === undefined || (fresh.settled && distance(fresh.from, at) > PINCH_SLOP)) return null;
    return painting;
  }

  /** Tracks a finger, and turns two of them into a pinch. True when the finger is not for painting. */
  function fingerDown(event: ReactPointerEvent): boolean {
    const at = { x: event.clientX, y: event.clientY };
    fingers.current.set(event.pointerId, at);
    if (pinching.current !== null) return true;
    const first = fingers.current.size === 2 ? firstOfPinch() : null;
    const firstAt = first === null ? undefined : fingers.current.get(first);
    if (first !== null && firstAt !== undefined) {
      // A pan gives way to the pinch at any time: it has painted nothing to lose.
      stopSliding();
      dropStroke();
      forgetFreshTouch();
      pinching.current = [first, event.pointerId];
      pinchStart(spreadOf(firstAt, at));
      return true;
    }
    if (fingers.current.size === 1) {
      forgetFreshTouch();
      const touch = { from: at, settled: false, cancel: () => undefined as void };
      touch.cancel = scope.setTimeout(() => {
        touch.settled = true;
      }, PINCH_WINDOW_MS);
      freshTouch.current = touch;
    }
    return false;
  }

  /** True when the finger is pinching, or waiting out a pinch, so it does nothing else. */
  function fingerMove(event: ReactPointerEvent): boolean {
    if (!fingers.current.has(event.pointerId)) return false;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const pair = pinching.current;
    if (pair === null) return false;
    const [a, b] = pair.map((id) => fingers.current.get(id));
    if (a !== undefined && b !== undefined) pinchMove(spreadOf(a, b));
    return true;
  }

  /** Forgets a finger. True when it belonged to a pinch, so lifting it ends no stroke. */
  function fingerUp(pointerId: number): boolean {
    const known = fingers.current.delete(pointerId);
    const pinch = pinching.current !== null;
    if (fingers.current.size === 0) pinching.current = null;
    return known && pinch;
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.pointerType === 'pen') {
      seePen();
      if (activeKind.current === 'touch' && activePointerId.current !== null) dropStroke();
      // The pen takes over a pan from the hand that holds it.
      if (sliding.current !== null && fingers.current.has(sliding.current.pointerId)) stopSliding();
    }
    if (busyRef.current || event.button !== 0 || isPalm(event)) return;
    // A first finger is alone on the screen, so any finger still remembered lost its end.
    const touchStroke = activePointerId.current !== null && activeKind.current === 'touch';
    if (event.pointerType === 'touch' && event.isPrimary && (fingers.current.size > 0 || touchStroke)) {
      forgetPointers();
    }
    if (zoomable && event.pointerType === 'touch' && fingerDown(event)) return;
    if (activePointerId.current !== null && activePointerId.current !== event.pointerId) return;
    // One pointer moves the view at a time.
    if (sliding.current !== null && sliding.current.pointerId !== event.pointerId) return;
    if (moving) {
      event.preventDefault();
      const at = { x: event.clientX, y: event.clientY };
      sliding.current = { pointerId: event.pointerId, from: at, last: at, dragged: false };
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        // As below.
      }
      return;
    }
    pointerFocusing.current = true;
    queueMicrotask(() => {
      pointerFocusing.current = false;
    });
    event.preventDefault();
    leaveTimer.current();
    setKeyboardActive(false);
    activePointerId.current = event.pointerId;
    activeKind.current = pointerKind(event);
    lastPressure.current = pressureOf(event);
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Some synthetic or touch environments do not allow capture.
    }
    const box = measureRect();
    const at = mapClient(event.clientX, event.clientY, box);
    pointerPosRef.current = at;
    syncCursorElement(at);
    const pressure = lastPressure.current;
    apply(penDown(penRef.current, { x: event.clientX, y: event.clientY }), (point) =>
      pressed(mapClient(point.x, point.y, box), pressure),
    );
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.pointerType === 'pen') seePen();
    if (isPalm(event) || fingerMove(event)) return;
    const slide = sliding.current;
    if (slide !== null) {
      if (slide.pointerId !== event.pointerId) return;
      const to = { x: event.clientX, y: event.clientY };
      slide.dragged ||= distance(slide.from, to) > CLICK_SLOP;
      if (slide.dragged) {
        panBy(to.x - slide.last.x, to.y - slide.last.y);
        slide.last = to;
      }
      return;
    }
    if (activePointerId.current !== null && event.pointerId !== activePointerId.current) return;
    const box = cachedRect();
    const at = mapClient(event.clientX, event.clientY, box);
    pointerPosRef.current = at;
    if (!keyboardActiveRef.current) syncCursorElement(at);
    if (busyRef.current || !isPenDown(penRef.current)) return;
    const pressure = pressureOf(event);
    if (pressure !== undefined) lastPressure.current = pressure;
    const latest = pressed(at, pressure);
    // Preview tools (line, shapes) only draw to the latest endpoint; skip intermediate coalesced points.
    let points: readonly ToolPoint[];
    if (driverRef.current.coalesce === false) {
      points = [latest];
    } else {
      const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? [];
      points =
        coalesced.length > 0
          ? coalesced.map((e) => pressed(mapClient(e.clientX, e.clientY, box), pressureOf(e)))
          : [latest];
    }
    apply(
      penMove(penRef.current, { x: event.clientX, y: event.clientY }),
      (point) => pressed(mapClient(point.x, point.y, box), pressure),
      points,
    );
  }

  function finishPointerUp(clientX: number, clientY: number, pointerId: number, kind: PointerKind): void {
    if (fingerUp(pointerId)) return;
    const slide = sliding.current;
    if (slide !== null && slide.pointerId === pointerId) {
      sliding.current = null;
      releaseCapture(pointerId);
      // A press that stayed put brings that spot to the middle.
      if (!slide.dragged) centerAt({ x: clientX, y: clientY });
      return;
    }
    if (activePointerId.current !== null && pointerId !== activePointerId.current) return;
    releaseCapture(pointerId);
    activePointerId.current = null;
    if (busyRef.current) {
      apply(penLift(penRef.current), screenToDoc);
      return;
    }
    const pressure = lastPressure.current;
    apply(penUp(penRef.current, { x: clientX, y: clientY }, kind, driverRef.current.behavior), (point) =>
      pressed(screenToDoc(point), pressure),
    );
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.pointerType === 'pen') seePen();
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    finishPointerUp(event.clientX, event.clientY, event.pointerId, pointerKind(event));
  }

  function onPointerCancel(event: ReactPointerEvent<HTMLDivElement>): void {
    cancelPointer(event.pointerId);
  }

  function onPointerLeave(): void {
    pointerPosRef.current = null;
    if (!keyboardActiveRef.current) syncCursorElement(null);
    if (!isPenDown(penRef.current)) return;
    // When a button is held (pressed/dragging/lifting), pointer capture and the window pointerup
    // listener end the stroke cleanly on release; only sticky hover mode needs the leave timer.
    if (penRef.current.mode !== 'sticky') return;
    leaveTimer.current();
    leaveTimer.current = scope.setTimeout(lift, LEAVE_LIFT_MS);
  }

  function onPointerEnter(): void {
    leaveTimer.current();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (busyRef.current) return;
    const step = event.shiftKey ? KEY_STEP_FAR : KEY_STEP;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move !== undefined) {
      event.preventDefault();
      keyboardActiveRef.current = true;
      setKeyboardActive(true);
      const current = cursorRef.current;
      const next = {
        x: Math.min(DOCUMENT_WIDTH - 1, Math.max(0, current.x + move[0])),
        y: Math.min(DOCUMENT_HEIGHT - 1, Math.max(0, current.y + move[1])),
      };
      cursorRef.current = next;
      setCursor(next);
      reveal({ x: next.x / DOCUMENT_WIDTH, y: next.y / DOCUMENT_HEIGHT });
      syncCursorElement(next);
      apply(penMove(penRef.current, next), identity);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (isHeldPress(event)) return;
      keyboardActiveRef.current = true;
      setKeyboardActive(true);
      apply(penKey(penRef.current, cursorRef.current, driverRef.current.behavior), identity);
      return;
    }
    if (event.key === 'Escape' && isPenDown(penRef.current)) {
      event.preventDefault();
      lift();
    }
  }

  // Forget every pointer when the app loses focus or is hidden, since the system may keep their ends
  // to itself. Also hear a held pointer released or cancelled outside the canvas without capture.
  const windowRefs = useRef({ finishPointerUp, cancelPointer, forgetPointers });
  useLayoutEffect(() => {
    windowRefs.current = { finishPointerUp, cancelPointer, forgetPointers };
  });
  useEffect(() => {
    const onBlur = (): void => windowRefs.current.forgetPointers();
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') windowRefs.current.forgetPointers();
    };
    const tracked = (pointerId: number): boolean =>
      pointerId === activePointerId.current ||
      pointerId === sliding.current?.pointerId ||
      fingers.current.has(pointerId);
    const onWindowUp = (event: PointerEvent): void => {
      if (!tracked(event.pointerId)) return;
      const kind: PointerKind = event.pointerType === 'touch' ? 'touch' : event.pointerType === 'pen' ? 'pen' : 'mouse';
      windowRefs.current.finishPointerUp(event.clientX, event.clientY, event.pointerId, kind);
    };
    const onWindowCancel = (event: PointerEvent): void => {
      if (tracked(event.pointerId)) windowRefs.current.cancelPointer(event.pointerId);
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowCancel);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowCancel);
    };
  }, []);

  const ringPercent = (driver.ringSize / DOCUMENT_WIDTH) * 100;

  return (
    // The picture is one custom widget: pointer painting plus a keyboard cursor, which is what the
    // application role is for. No native element paints.
    <div ref={windowRef} className='wk-paint-window' data-moving={moving ? 'true' : undefined}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- custom application painting widget; pointer and keyboard handlers are the canvas */}
      <div
        style={view.scale === 1 ? undefined : { transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        ref={frameRef}
        className='wk-paint-frame'
        data-pen={down ? 'down' : 'up'}
        data-busy={busy ? 'true' : undefined}
        role='application'
        aria-label={t(strings.canvas)}
        aria-describedby={keysId}
        aria-busy={busy}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- see the comment above.
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerLeave}
        onPointerEnter={onPointerEnter}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
        onFocus={() => {
          // A press shows where it paints by itself. The first key brings the keyboard cursor.
          const fromPointer = pointerFocusing.current || activePointerId.current !== null;
          pointerFocusing.current = false;
          if (!fromPointer) setKeyboardActive(true);
        }}
        onBlur={() => {
          const wasKeyboard = keyboardActiveRef.current;
          setKeyboardActive(false);
          if (wasKeyboard && isPenDown(penRef.current)) lift();
        }}
      >
        <span id={keysId} hidden>
          {t(strings.canvasKeys)}
        </span>
        <canvas
          ref={paintRef}
          className='wk-paint-layer'
          width={studio.doc.width}
          height={studio.doc.height}
          data-layer='paint'
        />
        <canvas
          ref={maskRef}
          className='wk-paint-layer'
          width={studio.doc.width}
          height={studio.doc.height}
          data-layer='lines'
        />
        <div
          ref={cursorElRef}
          hidden
          className='wk-paint-cursor'
          style={{ left: 0, top: 0 }}
          data-keyboard={keyboardActive ? 'true' : undefined}
          aria-hidden='true'
        >
          {driver.ghost !== undefined && !down ? (
            <img
              className='wk-paint-ghost'
              src={driver.ghost.url}
              alt=''
              draggable={false}
              style={{
                width: `${(driver.ghost.size / DOCUMENT_WIDTH) * 100}cqw`,
                transform: `translate(-50%, -50%) ${driver.ghost.transform}`,
              }}
            />
          ) : (
            <span className='wk-paint-ring' style={{ width: `max(${ringPercent}cqw, 14px)` }} />
          )}
        </div>
        {overlay}
      </div>
      {badges}
    </div>
  );
}
