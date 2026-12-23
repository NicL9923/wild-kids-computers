import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import type { Cancel } from '../../../../core/activityKit/scheduler.ts';
import { ignoreHeldEnter } from '../../shared/heldKey.ts';
import { useDeviceInstruction } from '../../shared/instruction.ts';
import { liftedInside } from '../../shared/pointer.ts';
import { DOUBLE_TAP_MS, HOLD_MS, SAME_CLICK_MS } from './press.ts';
import { SORTED_PAUSE_MS, TRIES_BEFORE_HINT, type ButtonsLevel, type MouseButton } from './level.ts';
import { strings } from './strings.ts';
import './twoButtons.css';

/**
 * A computer mouse seen from above. The button to press is filled and carries a fingertip dot,
 * so it differs from the other in shape as well as color. Original art.
 */
function MouseArt({ lit, className }: { lit: MouseButton; className: string }) {
  return (
    <svg className={className} viewBox='0 0 100 140' aria-hidden='true'>
      <path
        d='M50 6C24 6 10 26 10 52v46c0 24 18 38 40 38s40-14 40-38V52C90 26 76 6 50 6z'
        className='buttons-mouse-body'
      />
      <path d='M50 6C24 6 10 26 10 52v8h40z' className='buttons-mouse-key' data-lit={lit === 'left'} />
      <path d='M50 6c26 0 40 20 40 46v8H50z' className='buttons-mouse-key' data-lit={lit === 'right'} />
      <rect x='45' y='22' width='10' height='22' rx='5' className='buttons-mouse-wheel' />
      <circle cx={lit === 'left' ? 30 : 70} cy='38' r='8' className='buttons-mouse-finger' />
    </svg>
  );
}

/**
 * A fingertip on the glass, with one ripple for a tap or a thick ring for touch and hold.
 * Original art.
 */
function FingerArt({ lit, className }: { lit: MouseButton; className: string }) {
  return (
    <svg className={className} viewBox='0 0 100 140' aria-hidden='true'>
      <circle cx='50' cy='62' r={lit === 'left' ? 34 : 38} className='buttons-ring' data-gesture={lit} />
      <path d='M38 130V66a12 12 0 0 1 24 0v64' className='buttons-mouse-body' />
      <circle cx='50' cy='62' r='8' className='buttons-mouse-finger' />
    </svg>
  );
}

/** A trackpad with two fingertips on it. Original art. */
function TrackpadArt() {
  return (
    <svg className='buttons-trackpad-art' viewBox='0 0 120 80' aria-hidden='true'>
      <rect x='4' y='4' width='112' height='72' rx='12' className='buttons-mouse-body' />
      <circle cx='48' cy='40' r='10' className='buttons-mouse-finger' />
      <circle cx='72' cy='40' r='10' className='buttons-mouse-finger' />
    </svg>
  );
}

/**
 * Things come one at a time in the middle, each with a small picture of how to send it to its box.
 * With a mouse or trackpad, a click sends it left and a right-click right. With a finger, a tap
 * sends it left and touch and hold, which is a tablet's right-click, sends it right. The wrong one
 * gets a calm word naming the right one; after two tries the big picture over that box lights up
 * too. The keyboard's menu key opens the same right-click.
 */
export default function TwoButtonsActivity({ level, kit }: ActivityProps<ButtonsLevel>) {
  const [sorted, setSorted] = useState(0);
  const [lit, setLit] = useState<MouseButton | null>(null);
  const tries = useRef(0);
  const live = useRef(0);
  const boxes = useRef(new Map<MouseButton, HTMLElement>());
  /** The finger on the card, and the timer that will make it a touch and hold. */
  const finger = useRef<{ readonly id: number; readonly cancel: Cancel } | null>(null);
  const lastPointer = useRef<'finger' | 'other'>('other');
  const lastTap = useRef(Number.NEGATIVE_INFINITY);
  const lastRight = useRef(Number.NEGATIVE_INFINITY);
  const current = level.things[sorted];

  // With a mouse, replay adds how to right-click on a trackpad.
  // The second sentence is spoken, and printed under the card, not repeated at the top.
  const touch = useDeviceInstruction(kit, {
    mouse: [strings.instruction, strings.trackpad],
    touch: [strings.tapInstruction, strings.holdTip],
    shownFirstOnly: true,
  });

  function press(button: MouseButton, card: HTMLElement): void {
    const at = live.current;
    const thing = level.things[at];
    if (thing === undefined) return;
    if (button !== thing.button) {
      const byTouch = thing.button === 'left' ? strings.tapOnce : strings.holdDown;
      const byMouse = thing.button === 'left' ? strings.useLeft : strings.useRight;
      kit.feedback.wrong({ at: card, say: touch ? byTouch : byMouse });
      tries.current += 1;
      if (tries.current === TRIES_BEFORE_HINT) {
        setLit(thing.button);
        kit.hint();
      }
      return;
    }
    tries.current = 0;
    setLit(null);
    live.current = at + 1;
    setSorted(at + 1);
    kit.feedback.correct({ at: boxes.current.get(button) });
    if (at + 1 === level.things.length) kit.scope.setTimeout(() => kit.roundComplete(), SORTED_PAUSE_MS);
  }

  function lift(): void {
    finger.current?.cancel();
    finger.current = null;
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>): void {
    const card = event.currentTarget;
    lastPointer.current = event.pointerType === 'mouse' ? 'other' : 'finger';
    if (event.pointerType === 'mouse') {
      // A right button counts as it goes down: not every browser follows it with a menu event.
      if (event.button === 2) {
        lastRight.current = event.timeStamp;
        press('right', card);
      }
      return;
    }
    if (finger.current !== null || event.timeStamp - lastTap.current < DOUBLE_TAP_MS) return;
    finger.current = {
      id: event.pointerId,
      cancel: kit.scope.setTimeout(() => {
        finger.current = null;
        press('right', card);
      }, HOLD_MS),
    };
  }

  function pointerUp(event: PointerEvent<HTMLButtonElement>): void {
    if (finger.current?.id !== event.pointerId) return;
    lift();
    if (!liftedInside(event)) return;
    lastTap.current = event.timeStamp;
    press('left', event.currentTarget);
  }

  function clicked(event: MouseEvent<HTMLButtonElement>): void {
    // A finger already answered. The second click of a double-click is the same answer.
    if (event.detail > 1 || (event.detail === 1 && lastPointer.current === 'finger')) return;
    press('left', event.currentTarget);
  }

  function contextMenu(event: MouseEvent<HTMLButtonElement>): void {
    // No menu here: the right click is the answer.
    event.preventDefault();
    if (lastPointer.current === 'finger' || event.timeStamp - lastRight.current < SAME_CLICK_MS) return;
    press('right', event.currentTarget);
  }

  const Art = touch ? FingerArt : MouseArt;
  const names = touch ? { left: strings.tap, right: strings.hold } : { left: strings.left, right: strings.right };

  return (
    <div className='buttons-stage'>
      <div className='buttons-board' data-sorted={sorted} onContextMenu={(event) => event.preventDefault()}>
        {(['left', 'right'] as const).map((side) => (
          <div
            key={side}
            ref={(element) => {
              if (element === null) boxes.current.delete(side);
              else boxes.current.set(side, element);
            }}
            className='buttons-side'
            data-side={side}
            data-hint={lit === side}
          >
            <Art lit={side} className='buttons-mouse-big' />
            <p className='buttons-side-name'>{t(names[side])}</p>
            <div className='buttons-box' data-box={side}>
              {level.things
                .slice(0, sorted)
                .filter((thing) => thing.button === side)
                .map((thing) => (
                  <Emoji key={thing.id} id={thing.picture} decorative className='buttons-boxed' />
                ))}
            </div>
          </div>
        ))}
        <div className='buttons-middle'>
          {current !== undefined && (
            <button
              key={current.id}
              type='button'
              className='buttons-card'
              data-thing={current.id}
              data-button={current.button}
              aria-label={t(emojiNames[current.picture])}
              onPointerDown={pointerDown}
              onPointerUp={pointerUp}
              onPointerCancel={lift}
              onClick={clicked}
              onContextMenu={contextMenu}
              onKeyDown={ignoreHeldEnter}
            >
              <Emoji id={current.picture} decorative className='buttons-picture' />
              <span className='buttons-badge' data-side={current.button}>
                <Art lit={current.button} className='buttons-mouse-small' />
                <svg className='buttons-arrow' viewBox='0 0 40 24' aria-hidden='true'>
                  <path d='M4 12h28M22 4l10 8-10 8' />
                </svg>
              </span>
            </button>
          )}
          <p className='buttons-tip'>
            {touch ? <FingerArt lit='right' className='buttons-finger-tip' /> : <TrackpadArt />}
            <span>{t(touch ? strings.holdTip : strings.trackpad)}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
