import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { isHeldPress } from '../heldKey.ts';
import { isKitResting, onKitRest, type ActivityKit } from '../kit.ts';

/**
 * The one way to move things in the app. A child can press, drag, and release, or click to pick
 * up and click to place. A keyboard user presses Enter or Space to pick up, the arrow keys to
 * move, Enter or Space to place, and Escape to put it back. Releasing early never loses the item:
 * it goes back to where it was.
 *
 * Small hands are unsteady, so for drop targets a press that lets go over the item's own box is a
 * pick-up, however far it wandered, and a second click there straight afterward is the rest of a
 * double click, not a put-down. A held Enter or Space acts once.
 *
 * A carried item always ends one of two ways: it lands on a place that is still there and still
 * takes it, or it goes back. Anything that interrupts a carry puts it back: the browser cancelling
 * the pointer, the window losing focus, the button let go outside the window, Escape, or the item,
 * its target, its area, or its track leaving the screen. During a drag only the pointer that
 * pressed moves and drops the item; a second finger changes nothing. A picked-up item waits for a
 * placing click from any pointer, since a child may switch from the trackpad to the mouse.
 *
 * Three kinds of move:
 * - `targets`: the item goes onto a drop target, such as a picnic basket.
 * - `free`: the item lands anywhere in an area, such as a window on the toy desktop.
 * - `axis`: the item slides along one axis within a range, such as a slider or a resize handle.
 *
 * Spread `carry.item(id)` on each movable element (a `<button>`), and `carry.target(id)` on each
 * drop target. The hook adds a clear picked-up look and marks valid targets.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type CarryMode<I extends string, T extends string> =
  | {
      readonly kind: 'targets';
      /** Whether a target takes this item. A target that does not is never marked valid. */
      readonly accepts?: (item: I, target: T) => boolean;
      readonly onDrop: (item: I, target: T, how: CarryHow) => void;
      /** Let click events place a click-carried item instead of pointerup, so drags and taps stay distinct. */
      readonly placeOnClick?: boolean;
      /**
       * The keyboard keeps its item when the focus or a pointer goes to something else, so a child
       * can reach Replay and come back. The caller cancels the carry when another control is used.
       */
      readonly keepWhenFocusLeaves?: boolean;
      /** The row or column that the items and targets are both in. Dragging an item to its edge scrolls it. */
      readonly scroller?: RefObject<HTMLElement | null>;
      /** Called when a placed or dragged item ends away from any valid target. */
      readonly onMiss?: (item: I, how: CarryHow) => void;
      /** Called when the target under a carried item changes, such as as arrow keys step through targets. */
      readonly onOverChange?: (target: T | null, how: CarryHow) => void;
      /**
       * For items whose click already means something, such as a toolbox block that a click adds.
       * Called for a press and release without a drag, and for Enter or Space. Return true when
       * the click acted; the item is then not picked up. Return false to pick it up as usual.
       * Dragging still carries the item. Give such items another click path to every target,
       * such as choosing the target first, because they cannot be clicked up and clicked down.
       */
      readonly onClick?: (item: I) => boolean;
      /** Items whose press makes no sound until it turns into a drag, such as one a click opens. */
      readonly quietPress?: (item: I) => boolean;
      /**
       * For targets that other things can cover, such as windows: only what shows under the
       * pointer takes the item, the innermost target first.
       */
      readonly topmost?: boolean;
    }
  | {
      readonly kind: 'free';
      readonly area: RefObject<HTMLElement | null>;
      /** The item's top left in the area now, in CSS pixels. */
      readonly position: (item: I) => Point;
      /** Called with the new top left, kept inside the area. */
      readonly onPlace: (item: I, point: Point) => void;
      /** Pixels per arrow key press. Defaults to 24. */
      readonly keyStep?: number;
      /** Cancel pointer drops outside the visible area (for example on captions or overlays). */
      readonly rejectOutside?: boolean;
    }
  | {
      readonly kind: 'axis';
      readonly axis: 'x' | 'y';
      /** The element the value runs along, from its left or top edge. */
      readonly track: RefObject<HTMLElement | null>;
      readonly min: number;
      readonly max: number;
      readonly step: number;
      readonly value: (item: I) => number;
      /** Optional pointer-to-value mapper overriding linear axis mapping (still snapped and clamped). */
      readonly valueAt?: (point: Point, track: DOMRect) => number;
      /** Called as the value changes while carried. */
      readonly onChange: (item: I, value: number) => void;
      /** Called when the item is put down at its final value. */
      readonly onDrop?: (item: I, value: number) => void;
    };

/**
 * How the item is being carried.
 * @public
 */
export type CarryHow = 'held' | 'clicked' | 'keyboard';

/** @public */
export interface CarryItemProps {
  readonly ref: (element: HTMLElement | null) => void;
  readonly 'data-carry-item': string;
  readonly 'data-carried': boolean;
  readonly 'aria-pressed': boolean;
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  readonly onBlur: () => void;
  readonly style: CSSProperties;
}

/** @public */
export interface CarryTargetProps {
  readonly ref: (element: HTMLElement | null) => void;
  readonly 'data-carry-target': string;
  /** True while an item is carried that this target accepts. */
  readonly 'data-carry-valid': boolean;
  /** True while the carried item is over this target, or the keyboard chose it. */
  readonly 'data-carry-over': boolean;
}

export interface Carry<I extends string, T extends string> {
  /** The item picked up now, or null. */
  readonly carried: I | null;
  readonly how: CarryHow | null;
  /** The target the item would land on now. */
  readonly over: T | null;
  /**
   * The CSS `translate` of a copy of the carried item that is drawn fixed to the window. The
   * item's own style moves it further when the page around it scrolls, and a copy does not scroll.
   */
  readonly copyTranslate: string | undefined;
  item(id: I): CarryItemProps;
  target(id: T): CarryTargetProps;
  /** Programmatically pick up an item through the same carry state machine (for example from a Move button). */
  pickUp(id: I, how?: 'clicked' | 'keyboard'): void;
  /** Place the picked-up item onto a specific valid target. Does nothing while it is held. */
  place(targetId: T): void;
  /** Return focus to the currently carried item element. */
  focusCarried(): void;
  /** Put back whatever is carried right now. */
  cancel(): void;
}

/** Shell controls (exit, mute, replay) cancel a click-carry instead of dropping underneath them. */
const SHELL_CONTROL_SELECTOR = '[data-control="exit"], [data-control="mute"], [data-control="replay"]';

/** Movement under this many pixels is a click, not a drag. Small hands wobble. */
const DRAG_THRESHOLD = 8;
/** How long after a pick-up a click back on the item's own box is still part of a double click. */
const SECOND_CLICK_MS = 500;
const DEFAULT_KEY_STEP = 24;
/** How near the edge of the scroller a dragged item starts to scroll it, in pixels. */
const EDGE_ZONE = 40;
/** Slow enough for a child to stop at the target they want. */
const EDGE_PIXELS_PER_MS = 0.4;
/** The longest time one frame counts for, so a late frame does not jump past a target. */
const LONGEST_FRAME_MS = 50;
const ZERO_OFFSET: Point = { x: 0, y: 0 };

/**
 * Explicit carry state machine. Each variant holds only the fields valid in that state:
 * - `pressing`: pressed by `pointerId`, not yet moved past DRAG_THRESHOLD (may become a click).
 * - `dragging`: moved past DRAG_THRESHOLD; owned exclusively by `pointerId`.
 * - `clicked`: picked up by a click; follows any pointer until the placing click.
 * - `keyboard`: picked up by Enter/Space; moves with arrows and drops with Enter/Space.
 */
type CarryState<I> =
  | {
      readonly kind: 'pressing';
      readonly item: I;
      readonly start: Point;
      /** The item's box when it was pressed, before it moved. */
      readonly home: DOMRect;
      readonly startValue: number;
      readonly currentValue: number;
      readonly pointerId: number;
    }
  | {
      readonly kind: 'dragging';
      readonly item: I;
      readonly start: Point;
      readonly home: DOMRect;
      readonly offset: Point;
      /** How far the item was scrolled since it was picked up. */
      readonly scrolled: Point;
      readonly startValue: number;
      readonly currentValue: number;
      readonly pointerId: number;
    }
  | {
      readonly kind: 'clicked';
      readonly item: I;
      readonly start: Point;
      readonly home: DOMRect;
      readonly offset: Point;
      /** How far the item was scrolled since it was picked up. */
      readonly scrolled: Point;
      readonly startValue: number;
      readonly currentValue: number;
    }
  | {
      readonly kind: 'keyboard';
      readonly item: I;
      readonly start: Point;
      readonly offset: Point;
      readonly startValue: number;
      readonly currentValue: number;
    };

type PointerCarry<I> = Extract<CarryState<I>, { readonly kind: 'pressing' | 'dragging' | 'clicked' }>;
type KeyboardCarry<I> = Extract<CarryState<I>, { readonly kind: 'keyboard' }>;

function carryHow<I>(state: CarryState<I>): CarryHow {
  return state.kind === 'pressing' || state.kind === 'dragging' ? 'held' : state.kind;
}

function carryOffset<I>(state: CarryState<I>): Point {
  return state.kind === 'pressing' ? ZERO_OFFSET : state.offset;
}

/**
 * How far to move an item from where its page puts it. What scrolled it away from the pointer is
 * added. A free move keeps the item in its area, so it counts from there alone.
 */
function carryShift<I extends string, T extends string>(state: CarryState<I>, mode: CarryMode<I, T>): Point {
  const offset = carryOffset(state);
  if (mode.kind !== 'targets' || (state.kind !== 'dragging' && state.kind !== 'clicked')) return offset;
  return { x: offset.x + state.scrolled.x, y: offset.y + state.scrolled.y };
}

function pointerPoint(event: PointerEvent): Point {
  return { x: event.clientX, y: event.clientY };
}

function translateOf(offset: Point): string {
  return `${String(offset.x)}px ${String(offset.y)}px`;
}

function center(rect: DOMRect): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function inside(rect: DOMRect, point: Point): boolean {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}

/** The row or column a mode scrolls, if it has one. */
function scrollerOf<I extends string, T extends string>(mode: CarryMode<I, T>): HTMLElement | null {
  return mode.kind === 'targets' ? (mode.scroller?.current ?? null) : null;
}

/** How far everything around an element has scrolled it. */
function scrolledBy(element: HTMLElement | undefined): Point {
  let x = 0;
  let y = 0;
  for (let around = element?.parentElement ?? null; around !== null; around = around.parentElement) {
    x += around.scrollLeft;
    y += around.scrollTop;
  }
  return { x, y };
}

/**
 * How far a scroller can go until its last child is in view. A carried item hangs over the end
 * and makes `scrollWidth` grow with it, but an element's offset leaves out where it is moved to.
 */
function contentEnd(scroller: HTMLElement): Point {
  let right = 0;
  let bottom = 0;
  for (const child of scroller.children) {
    if (!(child instanceof HTMLElement)) continue;
    const own = child.offsetParent === scroller;
    const left = child.offsetLeft - (own ? 0 : scroller.offsetLeft + scroller.clientLeft);
    const top = child.offsetTop - (own ? 0 : scroller.offsetTop + scroller.clientTop);
    right = Math.max(right, left + child.offsetWidth);
    bottom = Math.max(bottom, top + child.offsetHeight);
  }
  const style = getComputedStyle(scroller);
  return {
    x: Math.max(0, Math.ceil(right + (Number.parseFloat(style.paddingRight) || 0) - scroller.clientWidth)),
    y: Math.max(0, Math.ceil(bottom + (Number.parseFloat(style.paddingBottom) || 0) - scroller.clientHeight)),
  };
}

/** -1 or 1 when a point dragged from `start` is at that edge of a range, or past it. */
function edgeOf(at: number, start: number, low: number, high: number): number {
  // An item picked up at an edge can leave it without scrolling.
  if (at >= high - EDGE_ZONE && at > start) return 1;
  if (at <= low + EDGE_ZONE && at < start) return -1;
  return 0;
}

/** Scrolls toward the edge the point is at. False when there is nothing left to scroll there. */
function scrollAtEdge(scroller: HTMLElement, start: Point, at: Point, distance: number): boolean {
  const end = contentEnd(scroller);
  const box = scroller.getBoundingClientRect();
  if (end.x >= end.y) {
    if (at.y < box.top - EDGE_ZONE || at.y > box.bottom + EDGE_ZONE) return false;
    const before = scroller.scrollLeft;
    scroller.scrollLeft = Math.min(end.x, before + edgeOf(at.x, start.x, box.left, box.right) * distance);
    return scroller.scrollLeft !== before;
  }
  if (at.x < box.left - EDGE_ZONE || at.x > box.right + EDGE_ZONE) return false;
  const before = scroller.scrollTop;
  scroller.scrollTop = Math.min(end.y, before + edgeOf(at.y, start.y, box.top, box.bottom) * distance);
  return scroller.scrollTop !== before;
}

/** Whether a target takes an item. Every target takes every item unless the mode says otherwise. */
function modeAccepts<I extends string, T extends string>(mode: CarryMode<I, T>, item: I, target: T): boolean {
  return mode.kind === 'targets' && (mode.accepts?.(item, target) ?? true);
}

function snap(value: number, min: number, max: number, step: number): number {
  const snapped = min + Math.round((value - min) / step) * step;
  return Math.min(max, Math.max(min, snapped));
}

function orderedTargets<T extends string>(map: ReadonlyMap<T, HTMLElement>): T[] {
  const entries = [...map.entries()];
  entries.sort(([, a], [, b]) => {
    if (a === b) return 0;
    const position = a.compareDocumentPosition(b);
    if ((position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) return -1;
    if ((position & Node.DOCUMENT_POSITION_PRECEDING) !== 0) return 1;
    return 0;
  });
  return entries.map(([id]) => id);
}

function clampFreePoint<I extends string, T extends string>(
  mode: CarryMode<I, T>,
  items: ReadonlyMap<I, HTMLElement>,
  item: I,
  offset: Point,
): Point | null {
  if (mode.kind !== 'free') return null;
  const area = mode.area.current?.getBoundingClientRect();
  // With no area on screen there is nowhere to keep the item inside, so it goes back.
  if (area === undefined) return null;
  const element = items.get(item)?.getBoundingClientRect();
  const from = mode.position(item);
  const x = from.x + offset.x;
  const y = from.y + offset.y;
  const maxX = Math.max(0, area.width - (element?.width ?? 0));
  const maxY = Math.max(0, area.height - (element?.height ?? 0));
  return { x: Math.min(maxX, Math.max(0, x)), y: Math.min(maxY, Math.max(0, y)) };
}

/**
 * The kit parts `useCarry` needs. `holdCheckpoint` is optional so a test can pass a bare scope; in
 * free play it keeps the session length from closing the activity while something is carried.
 */
type CarryKit = Pick<ActivityKit<unknown>, 'scope' | 'play'> & Partial<Pick<ActivityKit<unknown>, 'holdCheckpoint'>>;

export function useCarry<I extends string, T extends string = never>(
  kit: CarryKit,
  mode: CarryMode<I, T>,
): Carry<I, T> {
  const { scope, play, holdCheckpoint } = kit;
  const [active, setActiveState] = useState<CarryState<I> | null>(null);
  const [over, setOverState] = useState<T | null>(null);
  const targets = useRef(new Map<T, HTMLElement>());
  // The press that picked the item up. The window hears it too, and must not take it for a new one.
  const pickUpPress = useRef<Event | null>(null);
  const listenerStops = useRef<readonly (() => void)[]>([]);
  // Set for a moment after a pick-up by pointer, while a click may be a double click's second half.
  const settling = useRef<{ readonly stop: () => void } | null>(null);
  const items = useRef(new Map<I, HTMLElement>());
  /** How far the item was scrolled when it was picked up. */
  const scrollStart = useRef<Point>(ZERO_OFFSET);
  /** Where the pointer that carries the item was last. Null until it moves. */
  const lastPoint = useRef<Point | null>(null);
  const edgeScroll = useRef<(() => void) | null>(null);
  // The newest values for window listeners, which outlive a render, and for the next input when
  // inputs come faster than the screen draws. Only the two setters below change the carried item
  // and the chosen target, and they write here first, so a second Enter or a release that lands
  // before React draws sees the pick-up or the move before it.
  const live = useRef({ active, over, mode });
  useLayoutEffect(() => {
    live.current = { ...live.current, mode };
  });
  const setActive = useCallback((next: CarryState<I> | null) => {
    live.current = { ...live.current, active: next };
    setActiveState(next);
  }, []);
  const setOver = useCallback((next: T | null, notifyHow?: CarryHow) => {
    const prev = live.current.over;
    live.current = { ...live.current, over: next };
    setOverState(next);
    if (notifyHow !== undefined && next !== prev && live.current.mode.kind === 'targets') {
      live.current.mode.onOverChange?.(next, notifyHow);
    }
  }, []);

  const targetAt = useCallback((item: I, point: Point): T | null => {
    const modeNow = live.current.mode;
    if (modeNow.kind !== 'targets') return null;
    // A test document has no layout to ask, and falls back to the boxes.
    if (modeNow.topmost === true && typeof document.elementFromPoint === 'function') {
      for (let under = document.elementFromPoint(point.x, point.y); under !== null; under = under.parentElement) {
        for (const [id, element] of targets.current) {
          if (element === under && modeAccepts(modeNow, item, id)) return id;
        }
      }
      return null;
    }
    for (const [id, element] of targets.current) {
      if (inside(element.getBoundingClientRect(), point) && modeAccepts(modeNow, item, id)) return id;
    }
    return null;
  }, []);

  /** Whether a target is still on screen and still takes the item, checked when the item lands. */
  const stillTakes = useCallback(
    (item: I, target: T): boolean => targets.current.has(target) && modeAccepts(live.current.mode, item, target),
    [],
  );

  const axisValue = useCallback((point: Point): number | null => {
    const modeNow = live.current.mode;
    if (modeNow.kind !== 'axis') return null;
    const track = modeNow.track.current?.getBoundingClientRect();
    if (track === undefined) return null;
    if (modeNow.valueAt !== undefined) {
      return snap(modeNow.valueAt(point, track), modeNow.min, modeNow.max, modeNow.step);
    }
    const length = modeNow.axis === 'x' ? track.width : track.height;
    const along = modeNow.axis === 'x' ? point.x - track.left : point.y - track.top;
    const fraction = length <= 0 ? 0 : along / length;
    return snap(modeNow.min + fraction * (modeNow.max - modeNow.min), modeNow.min, modeNow.max, modeNow.step);
  }, []);

  const stopListeners = useCallback(() => {
    const stops = listenerStops.current;
    if (stops.length === 0) return;
    listenerStops.current = [];
    pickUpPress.current = null;
    edgeScroll.current?.();
    edgeScroll.current = null;
    for (const stop of stops) stop();
  }, []);

  const orderedValidTargets = useCallback(
    (modeNow: CarryMode<I, T>, itemId: I): T[] =>
      orderedTargets(targets.current).filter((target) => modeAccepts(modeNow, itemId, target)),
    [],
  );

  /**
   * Puts the carried item down. With `placed` false, or with no target under it, it goes back to
   * where it was. `at` is where the pointer let go; a keyboard drop uses the chosen target.
   */
  const finish = useCallback(
    (want: boolean, at?: Point) => {
      const { active: now, over: chosen, mode: modeNow } = live.current;
      if (now === null) return;
      // Over at once, so a second listener that hears the same event finds nothing carried.
      stopListeners();
      setActive(null);
      setOver(null);
      // An item that left the screen is never placed.
      const placed = want && items.current.has(now.item);
      if (modeNow.kind === 'targets') {
        const target = at === undefined ? chosen : targetAt(now.item, at);
        if (placed && target !== null && stillTakes(now.item, target)) {
          play('put-down');
          modeNow.onDrop(now.item, target, carryHow(now));
        } else if (placed) {
          modeNow.onMiss?.(now.item, carryHow(now));
        }
        return;
      }
      if (modeNow.kind === 'free') {
        if (modeNow.rejectOutside === true && at !== undefined) {
          const areaEl = modeNow.area.current;
          const rect = areaEl?.getBoundingClientRect();
          if (areaEl === null || rect === undefined || !inside(rect, at)) return;
          if (typeof document.elementFromPoint === 'function') {
            const under = document.elementFromPoint(at.x, at.y);
            if (under === null || !areaEl.contains(under)) return;
          }
        }
        const offset = at === undefined ? carryOffset(now) : { x: at.x - now.start.x, y: at.y - now.start.y };
        const point = clampFreePoint(modeNow, items.current, now.item, offset);
        if (placed && point !== null) {
          play('put-down');
          modeNow.onPlace(now.item, point);
        }
        return;
      }
      // A pointer drop needs the track to read the value; without it the value goes back.
      const value = at === undefined ? now.currentValue : axisValue(at);
      if (!placed || value === null) {
        if (now.currentValue !== now.startValue) modeNow.onChange(now.item, now.startValue);
        return;
      }
      if (value !== now.currentValue) modeNow.onChange(now.item, value);
      play('put-down');
      modeNow.onDrop?.(now.item, value);
    },
    [axisValue, play, setActive, setOver, stillTakes, stopListeners, targetAt],
  );

  /** Scrolls while a dragged item stays at the edge of the scroller. */
  const startEdgeScroll = useCallback(() => {
    if (edgeScroll.current !== null) return;
    let last: number | null = null;
    const frame = (time: number) => {
      edgeScroll.current = null;
      const { active: now, mode: modeNow } = live.current;
      const scroller = scrollerOf(modeNow);
      if (now?.kind !== 'dragging' || scroller === null || lastPoint.current === null) return;
      const elapsed = last === null ? 0 : Math.min(LONGEST_FRAME_MS, time - last);
      // A distance under one pixel can round to nothing, so it waits for the next frame.
      const distance = elapsed * EDGE_PIXELS_PER_MS;
      if (distance >= 1 || last === null) last = time;
      if (distance >= 1 && !scrollAtEdge(scroller, now.start, lastPoint.current, distance)) return;
      edgeScroll.current = scope.requestFrame(frame);
    };
    edgeScroll.current = scope.requestFrame(frame);
  }, [scope]);

  /** Follows the pointer: the offset for targets and free moves, the value for an axis move. */
  const follow = useCallback(
    (now: PointerCarry<I>, point: Point) => {
      const modeNow = live.current.mode;
      lastPoint.current = point;
      const offset = { x: point.x - now.start.x, y: point.y - now.start.y };
      const around = scrolledBy(items.current.get(now.item));
      const scrolled = { x: around.x - scrollStart.current.x, y: around.y - scrollStart.current.y };
      let currentValue = now.currentValue;
      if (modeNow.kind === 'axis') {
        const value = axisValue(point);
        if (value !== null) {
          currentValue = value;
          if (value !== now.currentValue) modeNow.onChange(now.item, value);
        }
      }
      if (modeNow.kind === 'targets') {
        if (now.kind === 'pressing' && modeNow.quietPress?.(now.item) === true) play('pick-up');
        setOver(targetAt(now.item, point), carryHow(now));
      }
      if (now.kind === 'clicked') {
        setActive({ ...now, offset, scrolled, currentValue });
        return;
      }
      setActive({
        kind: 'dragging',
        item: now.item,
        start: now.start,
        home: now.home,
        offset,
        scrolled,
        startValue: now.startValue,
        currentValue,
        pointerId: now.pointerId,
      });
      if (scrollerOf(modeNow) !== null) startEdgeScroll();
    },
    [axisValue, play, setActive, setOver, startEdgeScroll, targetAt],
  );

  // Attaches window listeners synchronously on carry start so fast taps delivered before paint
  // cannot miss pointerup and deadlock touch input. Listeners live in the activity's scope.
  const startCarry = useCallback(
    (next: CarryState<I>) => {
      stopListeners();
      scrollStart.current = scrolledBy(items.current.get(next.item));
      lastPoint.current = null;
      setActive(next);
      const stops: Array<() => void> = [
        // Losing the window, such as to another program, puts back whatever is carried, however.
        scope.listen(window, 'blur', () => finish(false)),
        // Escape cancels any carry, even if keyboard focus moved off the carried item.
        scope.listen(window, 'keydown', (event: KeyboardEvent) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          finish(false);
        }),
        // Starting a pointer press while keyboard-carrying cancels the keyboard carry cleanly,
        // unless the caller decides.
        scope.listen(window, 'pointerdown', () => {
          if (live.current.active?.kind !== 'keyboard') return;
          const modeNow = live.current.mode;
          if (modeNow.kind === 'targets' && modeNow.keepWhenFocusLeaves === true) return;
          finish(false);
        }),
      ];
      if (next.kind !== 'keyboard') {
        /** The item carried by pointer now, unless a held item belongs to another pointer. */
        const carriedFor = (event: PointerEvent): PointerCarry<I> | null => {
          const now = live.current.active;
          if (now === null || now.kind === 'keyboard') return null;
          if (now.kind === 'clicked') return now;
          return now.pointerId === event.pointerId ? now : null;
        };
        /** A press that ends as a click: it acts, or it picks the item up to be placed later. */
        const releaseOrPromotePress = (now: PointerCarry<I>) => {
          const modeNow = live.current.mode;
          if (modeNow.kind === 'targets' && (modeNow.placeOnClick === true || modeNow.onClick?.(now.item) === true)) {
            stopListeners();
            setActive(null);
            setOver(null);
            return;
          }
          setOver(null);
          setActive({
            kind: 'clicked',
            item: now.item,
            start: now.start,
            home: now.home,
            offset: ZERO_OFFSET,
            scrolled: ZERO_OFFSET,
            startValue: now.startValue,
            currentValue: now.currentValue,
          });
        };
        /** The release was heard now, so a click right after it may be a double click. */
        const release = (now: PointerCarry<I>) => {
          settling.current?.stop();
          settling.current = { stop: scope.setTimeout(() => (settling.current = null), SECOND_CLICK_MS) };
          releaseOrPromotePress(now);
        };
        /** True over the item's own box with no target there to take it. */
        const backHome = (now: PointerCarry<I>, at: Point): boolean =>
          live.current.mode.kind === 'targets' && inside(now.home, at) && targetAt(now.item, at) === null;
        stops.push(
          // What scrolls under a pointer that stays still brings another target to it.
          scope.listen(
            window,
            'scroll',
            () => {
              const { active: now, mode: modeNow } = live.current;
              if (modeNow.kind !== 'targets' || (now?.kind !== 'dragging' && now?.kind !== 'clicked')) return;
              const scroller = scrollerOf(modeNow);
              if (scroller !== null) {
                // A wheel or a finger could go past the last target, along the item that hangs over it.
                const end = contentEnd(scroller);
                if (scroller.scrollLeft > end.x) scroller.scrollLeft = end.x;
                if (scroller.scrollTop > end.y) scroller.scrollTop = end.y;
              }
              if (lastPoint.current !== null) follow(now, lastPoint.current);
            },
            { capture: true },
          ),
          scope.listen(window, 'pointermove', (event: PointerEvent) => {
            const now = carriedFor(event);
            if (now === null) return;
            if (now.kind !== 'clicked' && event.buttons === 0) {
              // The button went up where the page could not hear it, such as outside the window.
              // A press that never moved was a click (acting or picking up); a drag goes back.
              if (now.kind === 'pressing') releaseOrPromotePress(now);
              else finish(false);
              return;
            }
            const at = pointerPoint(event);
            if (now.kind === 'pressing') {
              const moved = Math.hypot(at.x - now.start.x, at.y - now.start.y);
              if (moved < DRAG_THRESHOLD) return;
            }
            follow(now, at);
          }),
          scope.listen(window, 'pointerup', (event: PointerEvent) => {
            if (event.button !== 0) return;
            const now = carriedFor(event);
            if (now === null) return;
            if (now.kind === 'pressing') {
              release(now);
              return;
            }
            const modeNow = live.current.mode;
            if (now.kind === 'clicked' && modeNow.kind === 'targets' && modeNow.placeOnClick === true) {
              return;
            }
            if (
              now.kind === 'clicked' &&
              event.target instanceof Element &&
              event.target.closest(SHELL_CONTROL_SELECTOR) !== null
            ) {
              finish(false);
              return;
            }
            const at = pointerPoint(event);
            if (now.kind === 'dragging' && backHome(now, at)) {
              release(now);
              return;
            }
            if (now.kind === 'clicked' && settling.current !== null && backHome(now, at)) return;
            // A drag ends where it is released. A picked-up item lands where the placing click is.
            finish(true, at);
          }),
          scope.listen(window, 'pointerdown', (event: PointerEvent) => {
            if (event.button !== 0) return;
            const now = carriedFor(event);
            if (now === null || now.kind === 'clicked' || event === pickUpPress.current) return;
            // The same pointer pressed again while the first press is still active: its release never
            // arrived. A drag whose release was lost goes back; a press that never moved becomes a
            // click (acting immediately when onClick handles it, or picking up so this press places it).
            if (now.kind === 'dragging') {
              finish(false);
              return;
            }
            releaseOrPromotePress(now);
          }),
          // The browser took the pointer away, for example for a system gesture. Nothing is placed.
          scope.listen(window, 'pointercancel', (event: PointerEvent) => {
            if (carriedFor(event) !== null) finish(false);
          }),
        );
      }
      listenerStops.current = stops;
    },
    [finish, follow, scope, setActive, setOver, stopListeners, targetAt],
  );

  const engaged = active !== null;

  // Clean up synchronous window listeners on unmount.
  useEffect(() => stopListeners, [stopListeners]);

  // Free play waits for a calm moment to close at the end of the session; a carry is not one.
  useEffect(() => (engaged ? holdCheckpoint?.() : undefined), [engaged, holdCheckpoint]);

  // Cancel any active carry when the round ends or free play starts resting before closing.
  useEffect(() => {
    if (!engaged) return undefined;
    if (isKitResting(kit)) {
      finish(false);
      return undefined;
    }
    return onKitRest(kit, () => finish(false));
  }, [engaged, finish, kit]);

  // An item that leaves the screen while carried is let go of, so a later click places nothing.
  useLayoutEffect(() => {
    if (active !== null && !items.current.has(active.item)) finish(false);
  });

  const firstTarget = useCallback(
    (itemId: I): T | null => orderedValidTargets(live.current.mode, itemId)[0] ?? null,
    [orderedValidTargets],
  );

  const moveByKey = useCallback(
    (now: KeyboardCarry<I>, direction: Point): void => {
      const modeNow = live.current.mode;
      if (modeNow.kind === 'targets') {
        const valid = orderedValidTargets(modeNow, now.item);
        if (valid.length === 0) return;
        const index = live.current.over === null ? -1 : valid.indexOf(live.current.over);
        const delta = direction.x + direction.y > 0 ? 1 : -1;
        setOver(valid[(index + delta + valid.length) % valid.length] ?? null, 'keyboard');
        return;
      }
      if (modeNow.kind === 'free') {
        const step = modeNow.keyStep ?? DEFAULT_KEY_STEP;
        const raw = { x: now.offset.x + direction.x * step, y: now.offset.y + direction.y * step };
        const clamped = clampFreePoint(modeNow, items.current, now.item, raw);
        if (clamped === null) {
          setActive({ ...now, offset: raw });
          return;
        }
        const from = modeNow.position(now.item);
        setActive({ ...now, offset: { x: clamped.x - from.x, y: clamped.y - from.y } });
        return;
      }
      // Up and right raise an axis value; down and left lower it.
      const sign = direction.x !== 0 ? direction.x : -direction.y;
      const value = snap(now.currentValue + sign * modeNow.step, modeNow.min, modeNow.max, modeNow.step);
      setActive({ ...now, currentValue: value });
      if (value !== now.currentValue) modeNow.onChange(now.item, value);
    },
    [orderedValidTargets, setActive, setOver],
  );

  const item = useCallback(
    (id: I): CarryItemProps => {
      const carried = active?.item === id;
      // An axis move changes a value, not the item's place, so only the other moves follow.
      const offset = carried && mode.kind !== 'axis' ? carryShift(active, mode) : null;
      return {
        ref: (element) => {
          if (element === null) items.current.delete(id);
          else items.current.set(id, element);
        },
        'data-carry-item': id,
        'data-carried': carried,
        'aria-pressed': carried,
        style: {
          touchAction: 'none',
          translate: offset === null ? undefined : translateOf(offset),
          // Only a moving item lets the pointer reach the target under it; during `pressing`,
          // keeping pointer events ensures the button still receives its native `click`.
          pointerEvents: carried && active.kind !== 'keyboard' && active.kind !== 'pressing' ? 'none' : undefined,
        },
        onPointerDown(event) {
          if (event.button !== 0 || isKitResting(kit)) return;
          const now = live.current.active;
          // A click while another item is carried is the placing click, handled on release.
          if (now !== null) return;
          event.preventDefault();
          if (mode.kind !== 'targets' || mode.quietPress?.(id) !== true) play('pick-up');
          pickUpPress.current = event.nativeEvent;
          const startValue = mode.kind === 'axis' ? mode.value(id) : 0;
          startCarry({
            kind: 'pressing',
            item: id,
            start: { x: event.clientX, y: event.clientY },
            home: event.currentTarget.getBoundingClientRect(),
            startValue,
            currentValue: startValue,
            pointerId: event.pointerId,
          });
        },
        onKeyDown(event) {
          if (isKitResting(kit)) return;
          if (isHeldPress(event)) {
            // Also stops the button turning the repeat into a click.
            event.preventDefault();
            return;
          }
          const now = live.current.active;
          const isPick = event.key === 'Enter' || event.key === ' ';
          if (now === null) {
            if (!isPick) return;
            if (mode.kind === 'targets' && mode.placeOnClick === true) return;
            event.preventDefault();
            if (mode.kind === 'targets' && mode.onClick?.(id) === true) return;
            play('pick-up');
            const start = center(event.currentTarget.getBoundingClientRect());
            const startValue = mode.kind === 'axis' ? mode.value(id) : 0;
            startCarry({
              kind: 'keyboard',
              item: id,
              start,
              offset: ZERO_OFFSET,
              startValue,
              currentValue: startValue,
            });
            if (mode.kind === 'targets') setOver(firstTarget(id), 'keyboard');
            return;
          }
          if (now.item !== id) return;
          if (event.key === 'Escape') {
            event.preventDefault();
            finish(false);
            return;
          }
          if (now.kind !== 'keyboard') return;
          if (isPick) {
            event.preventDefault();
            finish(true);
            return;
          }
          const direction = ARROWS[event.key];
          if (direction === undefined) return;
          event.preventDefault();
          moveByKey(now, direction);
        },
        onBlur() {
          const now = live.current.active;
          if (now?.kind !== 'keyboard' || now.item !== id) return;
          if (mode.kind === 'targets' && mode.keepWhenFocusLeaves === true) return;
          finish(false);
        },
      };
    },
    [active, finish, firstTarget, kit, mode, moveByKey, play, setOver, startCarry],
  );

  const target = useCallback(
    (id: T): CarryTargetProps => ({
      ref: (element) => {
        if (element === null) targets.current.delete(id);
        else targets.current.set(id, element);
      },
      'data-carry-target': id,
      'data-carry-valid': active !== null && modeAccepts(mode, active.item, id),
      'data-carry-over': over === id,
    }),
    [active, mode, over],
  );

  const pickUp = useCallback(
    (id: I, how: 'clicked' | 'keyboard' = 'clicked'): void => {
      if (isKitResting(kit)) return;
      if (live.current.active !== null) {
        finish(false);
        return;
      }
      const element = items.current.get(id);
      if (element === undefined) return;
      const modeNow = live.current.mode;
      play('pick-up');
      const rect = element.getBoundingClientRect();
      const start = center(rect);
      const startValue = modeNow.kind === 'axis' ? modeNow.value(id) : 0;
      if (how === 'keyboard') {
        startCarry({
          kind: 'keyboard',
          item: id,
          start,
          offset: ZERO_OFFSET,
          startValue,
          currentValue: startValue,
        });
        element.focus();
        if (modeNow.kind === 'targets') setOver(firstTarget(id), 'keyboard');
        return;
      }
      startCarry({
        kind: 'clicked',
        item: id,
        start,
        home: rect,
        offset: ZERO_OFFSET,
        scrolled: ZERO_OFFSET,
        startValue,
        currentValue: startValue,
      });
    },
    [finish, firstTarget, kit, play, setOver, startCarry],
  );

  const place = useCallback(
    (targetId: T): void => {
      const { active: now, mode: modeNow } = live.current;
      // An item held by a pointer lands where that pointer lets go, whatever another finger clicks.
      if (now === null || carryHow(now) === 'held' || modeNow.kind !== 'targets') return;
      if (!stillTakes(now.item, targetId)) return;
      stopListeners();
      setActive(null);
      setOver(null);
      play('put-down');
      modeNow.onDrop(now.item, targetId, carryHow(now));
    },
    [play, setActive, setOver, stillTakes, stopListeners],
  );

  const focusCarried = useCallback((): void => {
    const now = live.current.active;
    if (now === null) return;
    items.current.get(now.item)?.focus();
  }, []);

  const cancel = useCallback(() => finish(false), [finish]);

  return useMemo(
    () => ({
      carried: active?.item ?? null,
      how: active === null ? null : carryHow(active),
      over,
      copyTranslate: active === null ? undefined : translateOf(carryOffset(active)),
      item,
      target,
      pickUp,
      place,
      focusCarried,
      cancel,
    }),
    [active, over, item, target, pickUp, place, focusCarried, cancel],
  );
}

const ARROWS: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
