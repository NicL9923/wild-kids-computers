import {
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { IconButton } from './IconButton.tsx';
import { InterfaceIcon } from './InterfaceIcon.tsx';
import { pageLayout, pageOf, type PageLayout } from './pageLayout.ts';

interface PagedItem {
  readonly key: string;
  readonly content: ReactNode;
}

/** What an arrow is called, and how it says so to a child who cannot read. */
export interface PageArrow {
  readonly label: string;
  readonly onPointerEnter?: () => void;
  readonly onFocus?: () => void;
  /** Label and action used when turning past the first or last page of this grid. */
  readonly edge?:
    | {
        readonly label: string;
        readonly onPointerEnter?: () => void;
        readonly onFocus?: () => void;
        readonly onTurn: () => void;
      }
    | undefined;
}

export interface PagedGridProps {
  /** Tiles of one width, in reading order. */
  items: readonly PagedItem[];
  /** The item whose page shows. Null shows the first page. */
  anchor: string | null;
  /** An arrow or a swipe turned the page; the argument is that page's first item. */
  onAnchorChange: (key: string) => void;
  /** Reserve gutter room for arrows even when this grid fits on one page. */
  reserveArrows?: boolean;
  back: PageArrow;
  next: PageArrow;
}

/** The shortest sideways movement that turns a page, in CSS px. */
const SWIPE_PX = 60;

const sameLayout = (a: PageLayout | null, b: PageLayout) =>
  a !== null && a.columns === b.columns && a.rows === b.rows && a.perPage === b.perPage && a.pages === b.pages;

/** Measures the tiles and the space they have, and says how they divide into pages. */
function measure(box: HTMLElement, reserveArrows: boolean): { layout: PageLayout; tileHeight: number } | null {
  const list = box.querySelector('ul');
  const arrow = box.querySelector<HTMLElement>('[data-pages]');
  const marks = box.querySelector<HTMLElement>('.wk-pages-marks');
  if (list === null || arrow === null || marks === null) return null;
  // Tiles stretch to the tallest one, so read their own heights without that.
  box.style.removeProperty('--wk-page-tile-height');
  const cells = [...list.children].filter((child) => child instanceof HTMLElement);
  const item = {
    width: Math.max(0, ...cells.map((cell) => cell.offsetWidth)),
    height: Math.max(0, ...cells.map((cell) => cell.offsetHeight)),
  };
  const style = getComputedStyle(box);
  const sideControls = 2 * (arrow.offsetWidth + (Number.parseFloat(getComputedStyle(list).columnGap) || 0));
  const space = {
    width: box.clientWidth - Number.parseFloat(style.paddingLeft || '0') - Number.parseFloat(style.paddingRight || '0'),
    height:
      box.clientHeight - Number.parseFloat(style.paddingTop || '0') - Number.parseFloat(style.paddingBottom || '0'),
  };
  const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
  const layout = pageLayout(space, item, gap, cells.length, {
    width: reserveArrows ? 0 : sideControls,
    height: marks.offsetHeight,
  });
  return { layout, tileHeight: item.height };
}

/**
 * A grid that pages instead of scrolling, which young children find hard. Large arrows turn the
 * page, and so does a sideways swipe of a finger or pen. Every tile stays in the page's markup,
 * so tiles are measured and keep their order; the ones on other pages are hidden.
 */
export function PagedGrid({ items, anchor, onAnchorChange, reserveArrows = false, back, next }: PagedGridProps) {
  const box = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<PageLayout | null>(null);
  const press = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiped = useRef(false);
  const keys = items.map((item) => item.key);
  const perPage = layout?.perPage ?? Math.max(1, items.length);
  const pages = layout?.pages ?? 1;
  const paged = pages > 1;
  const page = Math.min(pageOf(keys, anchor, perPage), pages - 1);
  const hasArrows = paged || back.edge !== undefined || next.edge !== undefined;

  // After every render, as the tiles themselves may have changed; an unchanged layout is kept.
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return undefined;
    const update = () => {
      const measured = measure(element, reserveArrows);
      if (measured === null) return;
      if (measured.tileHeight > 0) {
        element.style.setProperty('--wk-page-tile-height', `${String(measured.tileHeight)}px`);
      }
      setLayout((current) => (sameLayout(current, measured.layout) ? current : measured.layout));
    };
    update();
    // jsdom has no ResizeObserver, and there is nothing to measure in it either.
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    for (const tile of element.querySelectorAll('li > *')) observer.observe(tile);
    return () => observer.disconnect();
  });

  const turn = (by: number) => {
    const target = keys[(page + by) * perPage];
    if (target !== undefined) onAnchorChange(target);
    else if (by < 0 && back.edge !== undefined) back.edge.onTurn();
    else if (by > 0 && next.edge !== undefined) next.edge.onTurn();
  };

  const onPointerDown = (event: PointerEvent) => {
    swiped.current = false;
    // A mouse that slips while clicking must not turn the page under a small child's hand.
    press.current = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY, id: event.pointerId };
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = press.current;
    press.current = null;
    if (!hasArrows || start === null || start.id !== event.pointerId) return;
    const across = event.clientX - start.x;
    if (Math.abs(across) < SWIPE_PX || Math.abs(across) < Math.abs(event.clientY - start.y) * 1.5) return;
    swiped.current = true;
    turn(across < 0 ? 1 : -1);
  };
  // The finger that swiped may have started on a tile. It chose a page, not that tile. Cancelling
  // the touch's end stops the click the browser, or the app's forgiving tap, would make of it.
  const onTouchEnd = (event: TouchEvent) => {
    if (swiped.current) event.preventDefault();
  };
  // A pen's click can still follow. A click with no pointer, from a key or switch control, passes.
  const onClickCapture = (event: MouseEvent) => {
    if (!swiped.current || event.detail === 0) return;
    swiped.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const arrow = (which: 'back' | 'next', control: PageArrow, atEdge: boolean) => {
    const active = atEdge && control.edge !== undefined ? control.edge : control;
    return (
      <IconButton
        className='wk-pages-arrow'
        data-pages={which}
        label={active.label}
        icon={<InterfaceIcon name={which === 'back' ? 'page-back' : 'page-next'} />}
        // Not `disabled`: a disabled button drops keyboard focus to the top of the page.
        aria-disabled={atEdge && control.edge === undefined}
        onClick={() => turn(which === 'back' ? -1 : 1)}
        onPointerEnter={active.onPointerEnter}
        onFocus={active.onFocus}
      />
    );
  };

  return (
    <div
      ref={box}
      className='wk-pages'
      data-paged={paged}
      data-arrows={hasArrows}
      data-gutter={reserveArrows}
      style={{ '--wk-page-columns': layout?.columns, '--wk-page-rows': layout?.rows }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        press.current = null;
      }}
      onTouchEnd={onTouchEnd}
      onClickCapture={onClickCapture}
    >
      {arrow('back', back, page === 0)}
      <ul className='wk-pages-list'>
        {items.map((item, index) => (
          <li key={item.key} data-off={Math.floor(index / perPage) !== page}>
            {item.content}
          </li>
        ))}
      </ul>
      {arrow('next', next, page === pages - 1)}
      <div className='wk-pages-marks' aria-hidden='true'>
        {Array.from({ length: pages }, (_, index) => (
          <span key={index} data-current={index === page} />
        ))}
      </div>
    </div>
  );
}
