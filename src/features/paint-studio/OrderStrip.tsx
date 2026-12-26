import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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
  readonly isCarryingRef: React.RefObject<boolean>;
  readonly liveLabel: string;
  readonly selectCard: (id: string) => void;
  readonly toggleMove: (
    activeId: string | null,
    event: React.MouseEvent<HTMLButtonElement>,
    onBeforePickUp?: () => string | null | undefined,
  ) => void;
  readonly handleMovePointerDown: () => void;
  readonly registerTarget: (id: string, element: HTMLElement | null, label: string) => void;
}

type OrderCarryKit = Pick<ActivityKit<unknown>, 'scope' | 'play'> &
  Partial<Pick<ActivityKit<unknown>, 'holdCheckpoint'>>;

/**
 * Shared reordering controller for Make a book pages and Moving pictures frames:
 * - Click, tap, DOM click, or Enter on a card opens it (`onSelect`). Focus never selects anything.
 * - Dragging a card moves it through `useCarry` (`topmost: true`, self-drop excluded).
 * - The Move button picks up the open card through `useCarry` so click-to-place and keyboard
 *   arrow + Enter reordering work identically in every age band.
 * - Strip paging arrows and Replay keep the active move alive.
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
  const targetLabelsRef = useRef(new Map<string, string>());
  const skipMoveClickRef = useRef(false);
  const [liveLabel, setLiveLabel] = useState('');

  const registerTarget = useCallback((id: string, element: HTMLElement | null, label: string) => {
    if (element === null) {
      targetElementsRef.current.delete(id);
      targetLabelsRef.current.delete(id);
    } else {
      targetElementsRef.current.set(id, element);
      targetLabelsRef.current.set(id, label);
    }
  }, []);

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    topmost: true,
    accepts: (sourceId, targetId) => sourceId !== targetId,
    quietPress: () => true,
    ignoreRelease: (target) =>
      target instanceof Element &&
      target.closest('[data-scroll], [data-control="replay"], [data-paint-replay]') !== null,
    onClick: (id) => {
      onSelect(id);
      return true;
    },
    onOverChange: (targetId, how) => {
      if (targetId === null) {
        setLiveLabel('');
        return;
      }
      if (how !== 'keyboard') return;
      targetElementsRef.current.get(targetId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      setLiveLabel(targetLabelsRef.current.get(targetId) ?? '');
    },
    onDrop: (sourceId, targetId) => {
      if (sourceId === targetId) return;
      setLiveLabel('');
      onReorder(sourceId, targetId);
    },
  });

  const carriedRef = useRef<string | null>(carry.carried);
  const isCarryingRef = useRef(carry.carried !== null);
  useLayoutEffect(() => {
    carriedRef.current = carry.carried;
    isCarryingRef.current = carry.carried !== null;
  }, [carry.carried]);
  const effectiveLiveLabel = carry.carried === null ? '' : liveLabel;

  const handleMovePointerDown = useCallback(() => {
    // When a card is already carried, window pointerup cancels it right before this button's click fires.
    skipMoveClickRef.current = carriedRef.current !== null;
  }, []);

  const toggleMove = useCallback(
    (
      activeId: string | null,
      event: React.MouseEvent<HTMLButtonElement>,
      onBeforePickUp?: () => string | null | undefined,
    ) => {
      if (skipMoveClickRef.current) {
        skipMoveClickRef.current = false;
        return;
      }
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

  return {
    carry,
    isCarryingRef,
    liveLabel: effectiveLiveLabel,
    selectCard: onSelect,
    toggleMove,
    handleMovePointerDown,
    registerTarget,
  };
}

/** Shared horizontal/vertical strip rendering page or frame cards with wheel scroll, arrows, and topmost carry. */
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
  const stripRef = useRef<HTMLFieldSetElement | null>(null);
  const sawPointerRef = useRef(new Set<string>());
  const scroll = useHorizontalOverflow(stripRef);

  return (
    <div className='wk-paint-scroll-strip wk-paint-order-strip'>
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
                controller.registerTarget(entry.id, el, entry.label);
              }}
              data-carry-target={targetProps['data-carry-target']}
              data-carry-valid={targetProps['data-carry-valid']}
              data-carry-over={targetProps['data-carry-over']}
              aria-pressed={entry.selected || itemProps['aria-pressed']}
              onPointerDown={(event) => {
                sawPointerRef.current.add(entry.id);
                itemProps.onPointerDown(event);
              }}
              onClick={() => {
                if (sawPointerRef.current.delete(entry.id)) return;
                if (controller.isCarryingRef.current) return;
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
        {controller.liveLabel}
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
      onPointerDown={controller.handleMovePointerDown}
      onClick={(event) => {
        controller.toggleMove(activeId, event, onBeforePickUp);
      }}
    />
  );
}
