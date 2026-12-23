import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { IconButton } from '../../components/ui/IconButton.tsx';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { fitGrid, type GridFit } from './fitGrid.ts';
import { strings } from './strings.ts';
import type { SpeakControlProps } from './useSpeakControl.ts';

interface Props {
  readonly items: readonly { readonly key: string; readonly node: ReactNode }[];
  readonly page: number;
  readonly onPage: (page: number) => void;
  readonly sayControl: (handle: SpokenHandle) => SpeakControlProps;
}

/** Tiles that fill the space there is. What does not fit goes on further pages; nothing scrolls. */
export function PagedGrid({ items, page, onPage, sayControl }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const count = items.length;
  const [fit, setFit] = useState<GridFit>({ columns: 1, rows: count, perPage: count });

  useLayoutEffect(() => {
    const space = box.current;
    const smallest = probe.current;
    if (!space || !smallest || typeof ResizeObserver !== 'function') return undefined;
    const measure = () => {
      const gap = Number.parseFloat(getComputedStyle(space).rowGap) || 0;
      // The probe's content is the smallest tile; its padding is the height of the page arrows.
      const arrows = Number.parseFloat(getComputedStyle(smallest).paddingBottom) || 0;
      const min = { width: smallest.offsetWidth, height: smallest.offsetHeight - arrows };
      setFit(fitGrid(count, { width: space.clientWidth, height: space.clientHeight }, min, gap, arrows + gap));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(space);
    observer.observe(smallest);
    return () => observer.disconnect();
  }, [count]);

  const pages = Math.max(1, Math.ceil(count / fit.perPage));
  const current = Math.min(page, pages - 1);
  const shown = items.slice(current * fit.perPage, (current + 1) * fit.perPage);
  const turn = (step: number, handle: SpokenHandle, icon: ReactNode) => (
    <IconButton
      label={t(handle)}
      icon={icon}
      {...sayControl(handle)}
      disabled={current + step < 0 || current + step >= pages}
      onClick={() => onPage(current + step)}
    />
  );

  return (
    <div className='fg-paged' ref={box}>
      <span className='fg-probe' ref={probe} aria-hidden='true' />
      <div
        className='fg-tiles'
        style={{
          gridTemplateColumns: `repeat(${fit.columns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${fit.rows}, minmax(0, 1fr))`,
        }}
      >
        {shown.map((item) => (
          <div className='fg-cell' key={item.key} data-key={item.key}>
            {item.node}
          </div>
        ))}
      </div>
      {pages > 1 && (
        <nav className='fg-pager'>
          {turn(-1, strings.previousPage, <ChevronLeft />)}
          <span className='fg-dots' aria-hidden='true'>
            {Array.from({ length: pages }, (_, index) => (
              <span key={index} data-current={index === current} />
            ))}
          </span>
          {turn(1, strings.nextPage, <ChevronRight />)}
        </nav>
      )}
    </div>
  );
}
