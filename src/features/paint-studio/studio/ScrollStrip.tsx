import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { strings as shellStrings } from '../../../activityShell/strings.ts';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { t } from '../../../core/strings/defineStrings.ts';

/** Converts ordinary vertical mouse-wheel scrolling into horizontal scrolling when a strip overflows sideways. */
export function useHorizontalWheel<E extends HTMLElement>(ref: React.RefObject<E | null>): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return undefined;
    const onWheel = (event: WheelEvent): void => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || event.shiftKey) return;
      const before = el.scrollLeft;
      el.scrollLeft += event.deltaY;
      if (el.scrollLeft !== before) event.preventDefault();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ref]);
}

interface ScrollState {
  readonly overflows: boolean;
  readonly showArrows: boolean;
  readonly canBack: boolean;
  readonly canNext: boolean;
}

const EMPTY_STATE: ScrollState = { overflows: false, showArrows: false, canBack: false, canNext: false };

/** Tracks horizontal (or vertical column) overflow and exposes step-scrolling for visible arrow controls. */
export function useHorizontalOverflow<E extends HTMLElement>(
  ref: React.RefObject<E | null>,
): ScrollState & { readonly step: (direction: -1 | 1) => void } {
  const [state, setState] = useState<ScrollState>(EMPTY_STATE);

  useHorizontalWheel(ref);

  const measure = useCallback((): void => {
    const el = ref.current;
    if (el === null) return;
    const vertical = getComputedStyle(el).flexDirection === 'column';
    if (vertical) {
      const maxScroll = el.scrollHeight - el.clientHeight;
      const overflows = maxScroll > 2;
      const showArrows = overflows;
      const canBack = overflows && el.scrollTop > 1;
      const canNext = overflows && el.scrollTop < maxScroll - 1;
      setState((prev) =>
        prev.overflows === overflows &&
        prev.showArrows === showArrows &&
        prev.canBack === canBack &&
        prev.canNext === canNext
          ? prev
          : { overflows, showArrows, canBack, canNext },
      );
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    const overflows = maxScroll > 2;
    const stripWidth = el.parentElement?.clientWidth ?? el.clientWidth;
    // Only show full-size back/next buttons when the strip has room for both arrows plus at least one control.
    const showArrows = overflows && stripWidth >= 260;
    const canBack = overflows && el.scrollLeft > 1;
    const canNext = overflows && el.scrollLeft < maxScroll - 1;
    setState((prev) =>
      prev.overflows === overflows &&
      prev.showArrows === showArrows &&
      prev.canBack === canBack &&
      prev.canNext === canNext
        ? prev
        : { overflows, showArrows, canBack, canNext },
    );
  }, [ref]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return undefined;
    measure();
    const onScroll = () => measure();
    el.addEventListener('scroll', onScroll, { passive: true });
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resizeObserver?.observe(el);
    const mutationObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(measure);
    mutationObserver?.observe(el, { childList: true, subtree: true, attributes: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [ref, measure]);

  const step = useCallback(
    (direction: -1 | 1): void => {
      const el = ref.current;
      if (el === null) return;
      if (getComputedStyle(el).flexDirection === 'column') {
        const delta = Math.max(60, Math.round(el.clientHeight * 0.75)) * direction;
        el.scrollTop += delta;
      } else {
        const delta = Math.max(80, Math.round(el.clientWidth * 0.75)) * direction;
        el.scrollLeft += delta;
      }
      measure();
    },
    [ref, measure],
  );

  return { ...state, step };
}

/**
 * Wraps a single-row horizontal strip with full-target back/next buttons when it overflows
 * and converts ordinary vertical mouse-wheel input into horizontal scrolling.
 */
export function ScrollStrip({
  className,
  innerClassName,
  scrollRef,
  children,
}: {
  className?: string;
  innerClassName?: string;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const localRef = useRef<HTMLDivElement | null>(null);
  const trackRef = scrollRef ?? localRef;
  const scroll = useHorizontalOverflow(trackRef);

  return (
    <div className={className === undefined ? 'wk-paint-scroll-strip' : `wk-paint-scroll-strip ${className}`}>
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
      <div
        ref={trackRef}
        className={innerClassName === undefined ? 'wk-paint-scroll-track' : `wk-paint-scroll-track ${innerClassName}`}
      >
        {children}
      </div>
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
