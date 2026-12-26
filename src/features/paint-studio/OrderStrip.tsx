import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useCarry, type Carry } from '../../activityShell/carry/useCarry.ts';
import type { ActivityKit } from '../../activityShell/kit.ts';
import { strings as shellStrings } from '../../activityShell/strings.ts';
import { IconButton } from '../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../components/ui/InterfaceIcon.tsx';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';
import { useHorizontalOverflow } from './studio/ScrollStrip.tsx';

export interface OrderStripItem {
  readonly id: string;
  readonly label: string;
  readonly selected: boolean;
  readonly playing?: boolean;
  readonly content: ReactNode;
}

export interface OrderStripController {
  readonly carry: Carry<string, string>;
  readonly stripRef: React.RefObject<HTMLFieldSetElement | null>;
  readonly isCarryingRef: React.RefObject<boolean>;
  readonly clearSwallow: () => void;
  readonly consumeSwallow: () => boolean;
  readonly selectCard: (id: string) => void;
  readonly focusCarried: () => void;
  readonly toggleMove: (
    activeId: string | null,
    event: React.MouseEvent<HTMLButtonElement>,
    onBeforePickUp?: () => string | null | undefined,
  ) => void;
  readonly registerTarget: (id: string, element: HTMLElement | null) => void;
}

type OrderCarryKit = Pick<ActivityKit<unknown>, 'scope' | 'play'> &
  Partial<Pick<ActivityKit<unknown>, 'holdCheckpoint'>>;

const KEEP_CARRY_SELECTOR = '[data-order-strip], [data-paint-move], [data-control="replay"], [data-paint-replay]';

/** Keys that move the focus past a control. Enter and Space use one, and its click says so. */
const PASSING_KEYS: ReadonlySet<string> = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Enter', ' ', 'Escape']);

/**
 * One simple rule for Make a book pages and Moving pictures frames:
 * - A press that turns into a drag drops on release and swallows its single trailing click in the
 *   strip capture phase (cleared on the next pointerdown so it never affects a later gesture).
 * - Any other press acts on `click`: nothing carried selects the card, a card carried places it
 *   there. Pointer-up never selects or places without a drag, so finger, mouse, keyboard, switch,
 *   screen reader, and DOM `click()` all behave the same.
 * - A picked-up card stays picked up while the focus goes to Replay or another card. Using any
 *   other control puts it back.
 * - Scrolling a moved card into view happens after the click finishes, so layout never moves under
 *   a finger.
 * - The highlight and live announcement both come from `carry.over`.
 */
export function useOrderStrip({
  kit,
  onSelect,
  onReorder,
  say,
}: {
  kit: OrderCarryKit;
  onSelect: (id: string) => void;
  onReorder: (sourceId: string, targetId: string) => void;
  say: (handle: SpokenHandle) => void;
}): OrderStripController {
  const targetElementsRef = useRef(new Map<string, HTMLElement>());
  const swallowClickRef = useRef(false);
  const stripRef = useRef<HTMLFieldSetElement | null>(null);

  const registerTarget = useCallback((id: string, element: HTMLElement | null) => {
    if (element === null) targetElementsRef.current.delete(id);
    else targetElementsRef.current.set(id, element);
  }, []);

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    topmost: true,
    placeOnClick: true,
    accepts: (sourceId, targetId) => sourceId !== targetId,
    quietPress: () => true,
    keepWhenFocusLeaves: true,
    scroller: stripRef,
    onOverChange: (targetId, how) => {
      if (targetId === null || how !== 'keyboard') return;
      targetElementsRef.current.get(targetId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    onDrop: (sourceId, targetId, how) => {
      if (sourceId === targetId) return;
      if (how === 'held') swallowClickRef.current = true;
      onReorder(sourceId, targetId);
      // Scroll after the click finishes so layout never shifts underneath a tap.
      queueMicrotask(() => {
        targetElementsRef.current.get(sourceId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    },
  });

  const carriedRef = useRef<string | null>(carry.carried);
  const isCarryingRef = useRef(carry.carried !== null);
  useLayoutEffect(() => {
    carriedRef.current = carry.carried;
    isCarryingRef.current = carry.carried !== null;
  }, [carry.carried]);

  // While a picked-up card waits for its place, using any control outside the strip, arrows, Move, or Replay
  // cancels the carry before that control's own action runs.
  useEffect(() => {
    if (carry.carried === null || carry.how === 'held') return undefined;
    const onUse = (event: Event): void => {
      if (event.target instanceof Element && event.target.closest(KEEP_CARRY_SELECTOR) !== null) return;
      if (event instanceof KeyboardEvent && PASSING_KEYS.has(event.key)) return;
      carry.cancel();
    };
    const uses = ['click', 'keydown', 'input'] as const;
    for (const use of uses) window.addEventListener(use, onUse, true);
    return () => {
      for (const use of uses) window.removeEventListener(use, onUse, true);
    };
  }, [carry]);

  const toggleMove = useCallback(
    (
      activeId: string | null,
      event: React.MouseEvent<HTMLButtonElement>,
      onBeforePickUp?: () => string | null | undefined,
    ) => {
      if (carriedRef.current !== null) {
        carry.cancel();
        return;
      }
      const resolvedId = onBeforePickUp?.() ?? activeId;
      if (resolvedId === null) return;
      const how = event.detail === 0 ? 'keyboard' : 'clicked';
      carry.pickUp(resolvedId, how);
      say(strings.moveCardHint);
    },
    [carry, say],
  );

  const clearSwallow = useCallback(() => {
    swallowClickRef.current = false;
  }, []);

  const consumeSwallow = useCallback(() => {
    if (!swallowClickRef.current) return false;
    swallowClickRef.current = false;
    return true;
  }, []);

  const focusCarried = useCallback(() => {
    carry.focusCarried();
  }, [carry]);

  return {
    carry,
    stripRef,
    isCarryingRef,
    clearSwallow,
    consumeSwallow,
    selectCard: onSelect,
    focusCarried,
    toggleMove,
    registerTarget,
  };
}

/** Shared horizontal/vertical strip rendering page or frame cards with wheel scroll, arrows, and drag/click carry. */
export function OrderStrip({
  className,
  cardClassName,
  cardDataAttr,
  ariaLabel,
  items,
  leading,
  controller,
}: {
  className: string;
  cardClassName: string;
  cardDataAttr: 'data-page-index' | 'data-frame-index';
  ariaLabel: string;
  items: readonly OrderStripItem[];
  leading?: ReactNode;
  controller: OrderStripController;
}) {
  const { stripRef } = controller;
  const scroll = useHorizontalOverflow(stripRef);

  // One source of truth for both the visual highlight and the live-region announcement.
  const announcedTarget =
    controller.carry.carried !== null && controller.carry.over !== null
      ? (items.find((entry) => entry.id === controller.carry.over)?.label ?? '')
      : '';

  return (
    <div
      className='wk-paint-scroll-strip wk-paint-order-strip'
      data-order-strip='true'
      onPointerDownCapture={() => {
        controller.clearSwallow();
      }}
      onClickCapture={(event) => {
        // A click from a keyboard or a screen reader has no pointer count, and never ends a drag.
        if (!controller.consumeSwallow() || event.detail === 0) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {scroll.showArrows && (
        <IconButton
          className='wk-paint-scroll-arrow'
          data-scroll='back'
          label={t(shellStrings.pageBefore)}
          icon={<InterfaceIcon name='page-back' />}
          disabled={!scroll.canBack}
          onClick={() => scroll.step(-1)}
        />
      )}
      <fieldset ref={stripRef} className={className} aria-label={ariaLabel}>
        {leading}
        {items.map((entry, index) => {
          const itemProps = controller.carry.item(entry.id);
          const targetProps = controller.carry.target(entry.id);
          const cardData = { [cardDataAttr]: index };
          return (
            <button
              key={entry.id}
              type='button'
              className={cardClassName}
              {...cardData}
              data-selected={entry.selected ? 'true' : undefined}
              data-playing-now={entry.playing === true ? 'true' : undefined}
              aria-label={entry.label}
              {...itemProps}
              ref={(el) => {
                itemProps.ref(el);
                targetProps.ref(el);
                controller.registerTarget(entry.id, el);
              }}
              data-carry-target={targetProps['data-carry-target']}
              data-carry-valid={targetProps['data-carry-valid']}
              data-carry-over={targetProps['data-carry-over']}
              aria-pressed={entry.selected || itemProps['aria-pressed']}
              onClick={() => {
                if (controller.isCarryingRef.current) {
                  controller.carry.place(entry.id);
                  return;
                }
                controller.selectCard(entry.id);
              }}
            >
              {entry.content}
            </button>
          );
        })}
      </fieldset>
      {scroll.showArrows && (
        <IconButton
          className='wk-paint-scroll-arrow'
          data-scroll='next'
          label={t(shellStrings.nextPage)}
          icon={<InterfaceIcon name='page-next' />}
          disabled={!scroll.canNext}
          onClick={() => scroll.step(1)}
        />
      )}
      <output aria-live='polite' aria-atomic='true' className='wk-paint-sr-only'>
        {announcedTarget}
      </output>
    </div>
  );
}

/** Move button placed beside Copy and Take away in both editors across every age band. */
export function OrderMoveButton({
  activeId,
  disabled,
  controller,
  onBeforePickUp,
}: {
  activeId: string | null;
  disabled: boolean;
  controller: OrderStripController;
  onBeforePickUp?: () => string | null | undefined;
}) {
  const isCarrying = controller.carry.carried !== null;
  return (
    <IconButton
      data-paint-move='true'
      label={t(strings.moveCard)}
      icon={
        <svg className='wk-paint-glyph' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
          <path
            d='M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.4'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      }
      pressed={isCarrying}
      disabled={disabled || (activeId === null && onBeforePickUp === undefined)}
      onClick={(event) => {
        controller.toggleMove(activeId, event, onBeforePickUp);
      }}
    />
  );
}
