import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { useInputKind } from '../../shared/inputKind.ts';
import { useInstruction } from '../../shared/instruction.ts';
import { DECOR_SIZE, LAST_TAP_MS, SCREEN, THING_SIZE, type Direction, type Find, type TrackpadLevel } from './level.ts';
import { strings } from './strings.ts';
import './trackpadMoves.css';

const SAY_SCROLL: Readonly<Record<Direction, typeof strings.scrollDown>> = {
  down: strings.scrollDown,
  up: strings.scrollUp,
  right: strings.scrollRight,
  left: strings.scrollLeft,
};

/** The other way round for a finger, which pushes the scene: to see lower down, swipe up. */
const SAY_SWIPE: Readonly<Record<Direction, typeof strings.swipeUp>> = {
  down: strings.swipeUp,
  up: strings.swipeDown,
  right: strings.swipeLeft,
  left: strings.swipeRight,
};

/** How much of a hidden thing must be in the window before it can be tapped. */
const SEEN_SHARE = 0.6;

/** The share of a box `inner` that lies inside `outer`. */
function shareInside(inner: DOMRect, outer: DOMRect): number {
  const width = Math.max(0, Math.min(inner.right, outer.right) - Math.max(inner.left, outer.left));
  const height = Math.max(0, Math.min(inner.bottom, outer.bottom) - Math.max(inner.top, outer.top));
  const area = inner.width * inner.height;
  return area === 0 ? 0 : (width * height) / area;
}

/** Direction from the viewport center to the target center along the dominant axis, or null before layout. */
function directionTo(inner: DOMRect, outer: DOMRect): Direction | null {
  if (outer.width === 0 || outer.height === 0 || inner.width === 0 || inner.height === 0) return null;
  const dx = inner.left + inner.width / 2 - (outer.left + outer.width / 2);
  const dy = inner.top + inner.height / 2 - (outer.top + outer.height / 2);
  if (dx === 0 && dy === 0) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/**
 * A window onto a scene several screens big. The window scrolls the usual ways: a finger swiping
 * on a touch screen, two fingers on a trackpad, the mouse wheel (with Shift for sideways), its scroll bars, or the arrow keys when
 * it has focus. A hidden thing can be tapped once most of it is in view. An arrow on the
 * window's edge says where to look, and a picture of the gesture shows the hand: for a finger,
 * the swipe that goes there.
 *
 * Scroll events can come faster than the screen draws, so the scroll check reads and writes
 * whether the find was seen in a live record, and says "tap it" once.
 */
export default function TrackpadMovesActivity({ level, kit }: ActivityProps<TrackpadLevel>) {
  const [index, setIndex] = useState(0);
  const [seen, setSeen] = useState(false);
  const [direction, setDirection] = useState<Direction | null>(null);
  const [tapped, setTapped] = useState<ReadonlySet<string>>(new Set());
  const viewport = useRef<HTMLElement>(null);
  const thing = useRef<HTMLButtonElement>(null);
  /** Whether the find was seen, kept ahead of React for fast scroll events. */
  const live = useRef({ seen });
  const { touch } = useInputKind();
  const [startedByTouch] = useState(touch);
  const find = level.finds[index];
  const finished = tapped.size === level.finds.length;

  // Starts the window on the starting screen.
  useLayoutEffect(() => {
    const element = viewport.current;
    if (element === null) return;
    element.scrollLeft = level.start.column * element.clientWidth;
    element.scrollTop = level.start.row * element.clientHeight;
  }, [level.start]);

  // Each find is named as the child starts looking for it. With a mouse or trackpad the first
  // find only sets replay, so the shell still speaks the main instruction, unless the find is
  // already in view. That instruction is about a trackpad, so a finger hears the find instead.
  const heading = find === undefined ? undefined : (direction ?? find.direction);
  const say = touch ? SAY_SWIPE : SAY_SCROLL;
  const searching = find === undefined || heading === undefined ? [] : [say[heading], emojiNames[find.kind]];
  const tapIt = touch ? strings.tapFound : strings.tapIt;
  useInstruction(
    kit,
    index === 0 && !seen && !startedByTouch ? null : `${String(index)}:${String(seen)}`,
    seen ? [tapIt] : searching,
  );

  const check = useCallback(() => {
    const outer = viewport.current?.getBoundingClientRect();
    const inner = thing.current?.getBoundingClientRect();
    if (outer === undefined || inner === undefined || live.current.seen) return;
    if (shareInside(inner, outer) >= SEEN_SHARE) {
      live.current = { seen: true };
      setSeen(true);
      kit.play('sparkle');
      return;
    }
    setDirection(directionTo(inner, outer));
  }, [kit]);

  // A find may already be in view when it is named, after a short scroll past the last one.
  useEffect(() => {
    if (find !== undefined) check();
  }, [check, find]);

  function tap(target: Find, element: HTMLElement): void {
    if (!seen || tapped.has(target.id)) return;
    const next = new Set(tapped).add(target.id);
    setTapped(next);
    kit.feedback.correct({ at: element });
    if (next.size === level.finds.length) {
      kit.scope.setTimeout(() => kit.roundComplete(), LAST_TAP_MS);
      return;
    }
    live.current = { seen: false };
    setIndex(index + 1);
    setSeen(false);
    setDirection(null);
  }

  const sceneWidth = level.columns * SCREEN.width;
  const sceneHeight = level.rows * SCREEN.height;
  const place = (x: number, y: number, size: number) => ({
    left: `${String((x / sceneWidth) * 100)}%`,
    top: `${String((y / sceneHeight) * 100)}%`,
    width: `${String((size / sceneWidth) * 100)}%`,
  });
  const gesture = heading === undefined || seen || finished ? 'tap' : heading;

  return (
    <div className='trackpad-stage' data-find={index} data-seen={seen} data-finished={finished}>
      <div className='trackpad-window-area'>
        <div className='trackpad-frame'>
          <section
            ref={viewport}
            className='trackpad-window'
            // A scrolling region takes focus so the arrow keys can scroll it, as axe requires.
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            aria-label={t(strings.scene)}
            onScroll={check}
          >
            <div
              className='trackpad-scene'
              style={{
                width: `${String(level.columns * 100)}%`,
                aspectRatio: `${String(sceneWidth)} / ${String(sceneHeight)}`,
              }}
            >
              {level.decorations.map((decoration) => (
                <div
                  key={decoration.id}
                  className='trackpad-decor'
                  style={place(decoration.x, decoration.y, DECOR_SIZE)}
                >
                  <Emoji id={decoration.kind} decorative />
                </div>
              ))}
              {level.finds.slice(0, index + 1).map((item) => {
                const { x, y } = centerOf(item);
                const isTapped = tapped.has(item.id);
                const current = item.id === find?.id && !isTapped;
                return (
                  <button
                    key={item.id}
                    ref={current ? thing : undefined}
                    type='button'
                    className='trackpad-thing'
                    data-thing={item.id}
                    data-tapped={isTapped}
                    data-ready={current && seen}
                    disabled={!current || !seen}
                    aria-label={t(emojiNames[item.kind])}
                    style={place(x, y, THING_SIZE)}
                    onClick={(event) => tap(item, event.currentTarget)}
                  >
                    <Emoji id={item.kind} decorative />
                  </button>
                );
              })}
            </div>
          </section>
          {gesture !== 'tap' &&
            (touch && find !== undefined ? (
              <EdgeThing direction={gesture} kind={find.kind} />
            ) : (
              <EdgeArrow direction={gesture} />
            ))}
        </div>
      </div>
      <div className='trackpad-panel'>
        <GesturePicture gesture={gesture} touch={touch} label={t(captionFor(gesture, touch))} />
      </div>
    </div>
  );
}

/** A find's center across the whole scene, in units. */
const centerOf = (item: Find) => ({
  x: item.screen.column * SCREEN.width + item.x,
  y: item.screen.row * SCREEN.height + item.y,
});

function captionFor(gesture: Direction | 'tap', touch: boolean) {
  if (touch) return gesture === 'tap' ? strings.fingerTaps : strings.fingerSwipes;
  return gesture === 'tap' ? strings.oneTap : strings.twoFingers;
}

/** A one-finger swipe to scroll each way: the finger goes against the way the scene is to go. */
const SWIPE_PATH: Readonly<Record<Direction, string>> = {
  down: 'M110 90 V30 M102 40 L110 30 L118 40',
  up: 'M110 30 V90 M102 80 L110 90 L118 80',
  right: 'M125 88 H35 M45 80 L35 88 L45 96',
  left: 'M35 88 H125 M115 80 L125 88 L115 96',
};

const TURN: Readonly<Record<Direction, number>> = { up: 0, right: 90, down: 180, left: 270 };

/** A big arrow on the window's edge, pointing the way to scroll. */
function EdgeArrow({ direction }: { direction: Direction }) {
  return (
    <span className='trackpad-edge-arrow' data-direction={direction} aria-hidden='true'>
      <svg viewBox='-30 -30 60 60' style={{ rotate: `${String(TURN[direction])}deg` }}>
        <path d='M0 -24 L22 2 H9 V24 H-9 V2 H-22 Z' />
      </svg>
    </span>
  );
}

/** On touch, a small picture of the hidden thing at the edge replaces the arrow so it never fights the swipe direction. */
function EdgeThing({ direction, kind }: { direction: Direction; kind: Find['kind'] }) {
  return (
    <span className='trackpad-edge-arrow trackpad-edge-thing' data-direction={direction} aria-hidden='true'>
      <Emoji id={kind} decorative />
    </span>
  );
}

/**
 * A trackpad with fingertips: two fingers and a two-way arrow for a scroll, one finger and
 * rings for a tap. The arrow shows the scroll's line, not its sign, because a "natural" scroll
 * setting flips which way the fingers move. On a touch screen it is one finger and the way it
 * swipes, which never flips.
 */
function GesturePicture({ gesture, touch, label }: { gesture: Direction | 'tap'; touch: boolean; label: string }) {
  const sideways = gesture === 'left' || gesture === 'right';
  return (
    <figure className='trackpad-gesture' data-gesture={gesture}>
      <svg viewBox='0 0 160 120' aria-hidden='true'>
        <rect className='trackpad-pad' x={8} y={8} width={144} height={104} rx={16} />
        {gesture === 'tap' ? (
          <g>
            <circle className='trackpad-ring' cx={80} cy={60} r={30} />
            <circle className='trackpad-ring' cx={80} cy={60} r={21} />
            <ellipse className='trackpad-finger' cx={80} cy={60} rx={11} ry={14} />
          </g>
        ) : touch ? (
          <g>
            <ellipse className='trackpad-finger' cx={80} cy={sideways ? 48 : 60} rx={11} ry={14} />
            <path className='trackpad-motion' d={SWIPE_PATH[gesture]} />
          </g>
        ) : (
          <g>
            <ellipse className='trackpad-finger' cx={68} cy={sideways ? 48 : 60} rx={10} ry={13} />
            <ellipse className='trackpad-finger' cx={92} cy={sideways ? 48 : 60} rx={10} ry={13} />
            <path
              className='trackpad-motion'
              d={
                sideways
                  ? 'M45 88 H115 M55 80 L45 88 L55 96 M105 80 L115 88 L105 96'
                  : 'M118 30 V90 M110 40 L118 30 L126 40 M110 80 L118 90 L126 80'
              }
            />
          </g>
        )}
      </svg>
      <figcaption className='trackpad-gesture-caption wk-reading-text'>{label}</figcaption>
    </figure>
  );
}
