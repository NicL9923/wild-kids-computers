import { useCallback, useLayoutEffect, useRef, type ReactNode } from 'react';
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
  readonly toggleMove: (activeId: string, event: React.MouseEvent<HTMLButtonElement>) => void;
  readonly handleMovePointerDown: () => void;
  readonly registerTarget: (id: string, element: HTMLElement | null) => void;
}

type OrderCarryKit = Pick<ActivityKit<unknown>, 'scope' | 'play'> &
  Partial<Pick<ActivityKit<unknown>, 'holdCheckpoint'>>;

/**
 * Shared reordering controller for Make a book pages and Moving pictures frames:
 * - Click, tap, or Enter on a card opens it (`onSelect`). Focus never selects anything.
 * - Dragging a card moves it through `useCarry` (`topmost: true`, self-drop excluded).
 * - The Move button picks up the open card through `useCarry` so click-to-place and keyboard
 *   arrow + Enter reordering work identically in every age band.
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
  const skipMoveClickRef = useRef(false);

  const registerTarget = useCallback((id: string, element: HTMLElement | null) => {
    if (element === null) targetElementsRef.current.delete(id);
    else targetElementsRef.current.set(id, element);
  }, []);

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    topmost: true,
    accepts: (sourceId, targetId) => sourceId !== targetId,
    quietPress: () => true,
    onClick: (id) => {
      onSelect(id);
      return true;
    },
    onOverChange: (targetId, how) => {
      if (targetId === null || how !== 'keyboard') return;
      targetElementsRef.current.get(targetId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    onDrop: (sourceId, targetId) => {
      if (sourceId === targetId) return;
      onReorder(sourceId, targetId);
    },
  });

  const carriedRef = useRef<string | null>(carry.carried);
  useLayoutEffect(() => {
    carriedRef.current = carry.carried;
  }, [carry.carried]);

  const handleMovePointerDown = useCallback(() => {
    // When a card is already carried, window pointerup cancels it right before this button's click fires.
    skipMoveClickRef.current = carriedRef.current !== null;
  }, []);

  const toggleMove = useCallback(
    (activeId: string, event: React.MouseEvent<HTMLButtonElement>) => {
      if (skipMoveClickRef.current) {
        skipMoveClickRef.current = false;
        return;
      }
      if (carriedRef.current !== null) {
        carry.cancel();
        return;
      }
      const how = event.detail === 0 ? 'keyboard' : 'clicked';
      carry.pickUp(activeId, how);
      say(strings.moveCardHint);
    },
    [carry, say],
  );

  return { carry, toggleMove, handleMovePointerDown, registerTarget };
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
                controller.registerTarget(entry.id, el);
              }}
              data-carry-target={targetProps['data-carry-target']}
              data-carry-valid={targetProps['data-carry-valid']}
              data-carry-over={targetProps['data-carry-over']}
              aria-pressed={entry.selected || itemProps['aria-pressed']}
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
    </div>
  );
}

/** Move button placed beside Copy and Take away in both editors across every age band. */
export function OrderMoveButton({
  activeId,
  disabled,
  controller,
}: {
  activeId: string | null;
  disabled: boolean;
  controller: OrderStripController;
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
      aria-pressed={isCarrying}
      disabled={disabled || activeId === null}
      onPointerDown={controller.handleMovePointerDown}
      onClick={(event) => {
        if (activeId !== null) controller.toggleMove(activeId, event);
      }}
    />
  );
}
