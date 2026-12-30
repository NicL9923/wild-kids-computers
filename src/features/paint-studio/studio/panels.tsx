import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { strings as shellStrings } from '../../../activityShell/strings.ts';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import type { Scope } from '../../../core/activityKit/scope.ts';
import type { Band } from '../../../core/bands.ts';
import type { Color } from '../../../core/paint/color.ts';
import type { PaintDocument } from '../../../core/paint/document.ts';
import type { Surface } from '../../../core/paint/surface.ts';
import {
  EFFECT_GROUPS,
  SHAPE_KINDS,
  type BrushTip,
  type PaintEffect,
  type ShapeKind,
} from '../../../core/paint/types.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../core/strings/shared/controls.ts';
import { strings as emojiNames, type EmojiId } from '../../../core/strings/shared/emoji.ts';
import { coloringPagesFor } from '../../../registry/coloringPages.ts';
import { stampCategories } from '../../../registry/stampCategories.ts';
import type { ColoringPage } from '../coloringPage.ts';
import { BookGlyph } from '../book/bookGlyphs.tsx';
import { strings as bookStrings } from '../book/strings.ts';
import { strings as effectNames } from '../effects/strings.ts';
import { strings as ideaStrings } from '../ideas/strings.ts';
import { MovieGlyph } from '../moving/movieGlyphs.tsx';
import { strings as movingStrings } from '../moving/strings.ts';
import { StickerGlyph } from '../stickers/stickerGlyphs.tsx';
import { strings as stickerStrings } from '../stickers/strings.ts';
import { strings } from '../strings.ts';
import { EmojiPicture, Glyph, StudioButton } from './controls.tsx';
import { effectPreview, effectPreviewBase, effectUsesColor, shapePreview, tipPreview } from './previews.ts';
import { SHAPE_NAMES, effectName, isYoungest, tipName } from './studioOptions.ts';
import { SurfaceImage } from './SurfaceImage.tsx';

/**
 * A picker that opens over the picture. Focus moves into it, Escape or the close button shuts
 * it, and focus goes back to the control that opened it. It is not modal: the rest of the studio
 * stays usable, and choosing something closes it.
 */
export function PickerPanel({
  title,
  onClose,
  onReplay,
  children,
  wide,
  placement,
}: {
  title: string;
  onClose: () => void;
  /** Optional replay control for dialogs whose active instruction differs from the screen behind them. */
  onReplay?: () => void;
  children: ReactNode;
  wide?: boolean;
  /** `beside` opens next to the control that opened it, such as the color mixer beside the colors. */
  placement?: 'beside';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  // Layout effect so cleanup runs while the panel is still mounted and panel.contains(activeElement) is accurate.
  useLayoutEffect(() => {
    const panel = ref.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const chosen = panel?.querySelector<HTMLElement>('.wk-paint-panel-body [aria-pressed="true"]');
    const first = panel?.querySelector<HTMLElement>('.wk-paint-panel-body :is(button, input)');
    (chosen ?? first)?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      closeRef.current();
    };
    panel?.addEventListener('keydown', onKey);
    return () => {
      panel?.removeEventListener('keydown', onKey);
      if (panel !== null && panel.contains(document.activeElement)) opener?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      open
      className='wk-paint-panel'
      data-wide={wide === true ? 'true' : undefined}
      data-has-replay={onReplay !== undefined ? 'true' : undefined}
      data-placement={placement}
      aria-label={title}
    >
      <header className='wk-paint-panel-header'>
        <h2 className='wk-paint-panel-title wk-reading-text'>{title}</h2>
        <div className='wk-paint-panel-actions'>
          {onReplay !== undefined && (
            <IconButton label={t(controls.replay)} icon={<InterfaceIcon name='replay' />} onClick={onReplay} />
          )}
          <button
            type='button'
            className='wk-button wk-paint-close'
            data-shape='icon'
            aria-label={t(strings.close)}
            onClick={onClose}
          >
            <svg className='wk-paint-glyph' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
              <path d='M6 6l12 12M18 6L6 18' stroke='currentColor' strokeWidth='3.5' strokeLinecap='round' />
            </svg>
          </button>
        </div>
      </header>
      <div className='wk-paint-panel-body'>{children}</div>
    </dialog>
  );
}

/** Fallback page sizes for ages 3 to 5 when no layout box can be measured (such as jsdom). */
export const YOUNGEST_CATEGORIES_PER_PAGE = 6;
export const YOUNGEST_STAMPS_PER_PAGE = 12;
export const YOUNGEST_PAGES_PER_PAGE = 6;

interface PageCapacity {
  readonly cols: number;
  readonly rows: number;
  readonly perPage: number;
}

/** Computes how many rows and columns fit inside an area without clipping or scrolling, reserving pager height when needed. */
export function computePageCapacity({
  availableWidth,
  availableHeight,
  cols,
  minCols = 1,
  cellWidth,
  cellHeight,
  gap,
  pagerHeight,
  itemCount,
  fallbackPerPage,
}: {
  availableWidth: number;
  availableHeight: number;
  cols: number;
  minCols?: number;
  cellWidth: number;
  cellHeight: number;
  gap: number;
  pagerHeight: number;
  itemCount: number;
  fallbackPerPage: number;
}): PageCapacity {
  if (availableHeight <= 0 || availableWidth <= 0 || cellWidth <= 0 || cellHeight <= 0) {
    const safeCols = Math.max(1, cols);
    return { cols: safeCols, rows: Math.max(1, Math.ceil(fallbackPerPage / safeCols)), perPage: fallbackPerPage };
  }
  const fittedCols = Math.floor((availableWidth + gap) / (cellWidth + gap));
  const resolvedCols = Math.max(minCols, Math.min(cols, fittedCols));
  const neededRows = Math.max(1, Math.ceil(itemCount / resolvedCols));
  const neededHeight = neededRows * cellHeight + (neededRows - 1) * gap;
  if (neededHeight <= availableHeight + 0.5) {
    return { cols: resolvedCols, rows: neededRows, perPage: Math.max(1, itemCount) };
  }
  const gridHeight = Math.max(0, availableHeight - pagerHeight - gap);
  const rows = Math.max(1, Math.floor((gridHeight + gap) / (cellHeight + gap)));
  return { cols: resolvedCols, rows, perPage: resolvedCols * rows };
}

interface MeasuredMetrics {
  readonly width: number;
  readonly height: number;
  readonly targetMin: number;
  readonly gap: number;
  readonly pressDepth: number;
}

function useContainerMetrics(enabled: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const [metrics, setMetrics] = useState<MeasuredMetrics>({
    width: 0,
    height: 0,
    targetMin: 72,
    gap: 12,
    pressDepth: 4,
  });

  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const node = containerRef.current;
    if (node === null) return undefined;
    const measure = (): void => {
      const rect = node.getBoundingClientRect();
      const probeRect = probeRef.current?.getBoundingClientRect();
      const targetMin = probeRect !== undefined && probeRect.width > 0 ? probeRect.width : 72;
      const gap = probeRect !== undefined && probeRect.height > 0 ? probeRect.height : 12;
      const pressDepth = 4;
      setMetrics((prev) =>
        Math.abs(prev.width - rect.width) < 0.5 &&
        Math.abs(prev.height - rect.height) < 0.5 &&
        Math.abs(prev.targetMin - targetMin) < 0.5 &&
        Math.abs(prev.gap - gap) < 0.5
          ? prev
          : { width: rect.width, height: rect.height, targetMin, gap, pressDepth },
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return { containerRef, probeRef, metrics };
}

function StudioPager({
  page,
  pages,
  onPage,
  say,
  compact,
  label,
  dataPager,
}: {
  page: number;
  pages: number;
  onPage: (next: number) => void;
  say?: ((handle: SpokenHandle) => void) | undefined;
  compact?: boolean | undefined;
  label?: string | undefined;
  dataPager?: string | undefined;
}) {
  if (pages <= 1) return null;
  const turn = (step: -1 | 1, handle: SpokenHandle, icon: 'page-back' | 'page-next') => {
    const atEnd = page + step < 0 || page + step >= pages;
    return (
      <IconButton
        className='wk-paint-pager-arrow'
        label={t(handle)}
        icon={<InterfaceIcon name={icon} />}
        aria-disabled={atEnd}
        onClick={() => {
          if (atEnd) return;
          say?.(handle);
          onPage(page + step);
        }}
      />
    );
  };
  return (
    <nav
      className='wk-paint-pager'
      data-compact={compact === true ? 'true' : undefined}
      data-pager={dataPager}
      aria-label={label}
    >
      {turn(-1, shellStrings.pageBefore, 'page-back')}
      <span className='wk-paint-pager-dots' aria-hidden='true'>
        {Array.from({ length: pages }, (_, index) => (
          <span key={index} data-current={index === page} />
        ))}
      </span>
      {turn(1, shellStrings.nextPage, 'page-next')}
    </nav>
  );
}

export function StampPanel({
  band,
  chosen,
  onPick,
  onCategory,
  onClose,
  say,
}: {
  band: Band;
  chosen: EmojiId;
  onPick: (id: EmojiId) => void;
  onCategory: (title: (typeof stampCategories)[number]) => void;
  onClose: () => void;
  say?: (handle: SpokenHandle) => void;
}) {
  const youngest = isYoungest(band);
  const { containerRef, probeRef, metrics } = useContainerMetrics(youngest);
  const initialCategoryIndex = Math.max(
    0,
    stampCategories.findIndex((category) => category.stamps.includes(chosen)),
  );
  const initial = stampCategories[initialCategoryIndex] ?? stampCategories[0];
  const [categoryId, setCategoryId] = useState(initial?.id);
  const category = stampCategories.find((item) => item.id === categoryId) ?? initial;
  const allStamps = category?.stamps ?? [];
  const initialIndex = allStamps.indexOf(chosen);

  const catGap = Math.max(4, Math.round(metrics.gap * 0.5));
  const stampGap = Math.max(6, Math.round(metrics.gap * 0.75));
  const buttonHeight = metrics.targetMin + metrics.pressDepth;
  const catCols =
    metrics.width > 0 &&
    3 * metrics.targetMin + 2 * catGap + stampGap + 2 * metrics.targetMin + stampGap > metrics.width
      ? 2
      : 3;
  const catAreaWidth = metrics.width > 0 ? catCols * metrics.targetMin + (catCols - 1) * catGap : 0;
  const stampAreaWidth = metrics.width > 0 ? Math.max(metrics.targetMin, metrics.width - catAreaWidth - stampGap) : 0;
  const catCapacity = youngest
    ? computePageCapacity({
        availableWidth: catAreaWidth,
        availableHeight: metrics.height,
        cols: catCols,
        minCols: catCols,
        cellWidth: metrics.targetMin,
        cellHeight: buttonHeight,
        gap: catGap,
        pagerHeight: buttonHeight,
        itemCount: stampCategories.length,
        fallbackPerPage: YOUNGEST_CATEGORIES_PER_PAGE,
      })
    : { cols: 2, rows: stampCategories.length, perPage: stampCategories.length };
  const stampCapacity = youngest
    ? computePageCapacity({
        availableWidth: stampAreaWidth,
        availableHeight: metrics.height,
        cols: 4,
        minCols: 1,
        cellWidth: metrics.targetMin,
        cellHeight: buttonHeight,
        gap: stampGap,
        pagerHeight: buttonHeight,
        itemCount: allStamps.length,
        fallbackPerPage: YOUNGEST_STAMPS_PER_PAGE,
      })
    : { cols: 4, rows: Math.ceil(allStamps.length / 4), perPage: allStamps.length };

  const catPageCount = youngest ? Math.max(1, Math.ceil(stampCategories.length / catCapacity.perPage)) : 1;
  const [catAnchor, setCatAnchor] = useState(() => (youngest ? initialCategoryIndex : 0));
  const currentCatPage = youngest ? Math.min(catPageCount - 1, Math.floor(catAnchor / catCapacity.perPage)) : 0;
  const visibleCategories = youngest
    ? stampCategories.slice(currentCatPage * catCapacity.perPage, (currentCatPage + 1) * catCapacity.perPage)
    : stampCategories;

  const [stampAnchor, setStampAnchor] = useState(() => (youngest && initialIndex >= 0 ? initialIndex : 0));
  const pageCount = youngest ? Math.max(1, Math.ceil(allStamps.length / stampCapacity.perPage)) : 1;
  const currentPage = youngest ? Math.min(pageCount - 1, Math.floor(stampAnchor / stampCapacity.perPage)) : 0;
  const visibleStamps = youngest
    ? allStamps.slice(currentPage * stampCapacity.perPage, (currentPage + 1) * stampCapacity.perPage)
    : allStamps;

  const pagedStyle: CSSProperties | undefined = youngest
    ? {
        '--wk-stamp-cat-cols': String(catCapacity.cols),
        '--wk-stamp-cat-rows': String(catCapacity.rows),
        '--wk-stamp-cat-gap': `${String(catGap)}px`,
        '--wk-stamp-cols': String(stampCapacity.cols),
        '--wk-stamp-rows': String(stampCapacity.rows),
        '--wk-stamp-gap': `${String(stampGap)}px`,
      }
    : undefined;

  return (
    <PickerPanel title={t(strings.chooseStamp)} onClose={onClose} wide>
      <div
        ref={containerRef}
        className='wk-paint-stamp-layout'
        data-paged={youngest ? 'true' : undefined}
        style={pagedStyle}
      >
        {youngest && <span ref={probeRef} className='wk-paint-size-probe' aria-hidden='true' />}
        <div className='wk-paint-category-area'>
          <fieldset className='wk-paint-categories' aria-label={t(strings.chooseStamp)}>
            {visibleCategories.map((item) => (
              <StudioButton
                key={item.id}
                data-category={item.id}
                label={t(item.title)}
                picture={<EmojiPicture id={item.icon} />}
                pressed={item.id === category?.id}
                onClick={() => {
                  setCategoryId(item.id);
                  setStampAnchor(0);
                  onCategory(item);
                }}
              />
            ))}
          </fieldset>
          {youngest && (
            <StudioPager
              page={currentCatPage}
              pages={catPageCount}
              onPage={(nextPage) => setCatAnchor(nextPage * catCapacity.perPage)}
              say={say}
              compact
              dataPager='categories'
              label={t(strings.stampGroups)}
            />
          )}
        </div>
        <div className='wk-paint-stamp-area'>
          <div className='wk-paint-grid' data-kind='stamps'>
            {visibleStamps.map((id) => (
              <StudioButton
                key={id}
                className='wk-paint-choice'
                data-stamp={id}
                label={t(emojiNames[id])}
                picture={<EmojiPicture id={id} />}
                pressed={id === chosen}
                onClick={() => onPick(id)}
              />
            ))}
          </div>
          {youngest && (
            <StudioPager
              page={currentPage}
              pages={pageCount}
              onPage={(nextPage) => setStampAnchor(nextPage * stampCapacity.perPage)}
              say={say}
              compact
              dataPager='stamps'
              label={t(strings.stampsPage)}
            />
          )}
        </div>
      </div>
    </PickerPanel>
  );
}

/** How many static effect previews compute per animation frame so opening stays responsive. */
export const EFFECT_PREVIEW_BATCH_SIZE = 6;

const EMPTY_PREVIEWS: ReadonlyMap<string, Surface> = new Map();

interface EffectPreviewState {
  readonly paint: Surface;
  readonly mask: Surface | null;
  readonly version: number;
  readonly base: Surface;
  readonly effects: readonly PaintEffect[];
  readonly previews: ReadonlyMap<string, Surface>;
}

export function EffectPanel({
  band,
  effects,
  doc,
  version,
  scope,
  color,
  chosen,
  onPick,
  onClose,
}: {
  band: Band;
  effects: readonly PaintEffect[];
  /** The child's picture right now, including any coloring-page mask. */
  doc: PaintDocument;
  /** Increments whenever the mutable paint surface changes, such as after undo or start over. */
  version: number;
  /** Owns the frame callbacks that fill non-color previews progressively. */
  scope: Scope;
  color: Color;
  chosen: string | null;
  onPick: (effect: PaintEffect) => void;
  onClose: () => void;
}) {
  const colorEffects = useMemo(() => effects.filter(effectUsesColor), [effects]);
  const staticEffects = useMemo(() => effects.filter((effect) => !effectUsesColor(effect)), [effects]);
  const [previewState, setPreviewState] = useState<EffectPreviewState | null>(null);
  const paint = doc.paint;
  const mask = doc.mask;

  useEffect(() => {
    let cancelled = false;
    let index = 0;
    let base: Surface | null = null;
    const computed = new Map<string, Surface>();
    let cancelFrame: (() => void) | null = null;

    const step = (): void => {
      if (cancelled || scope.disposed) return;
      if (base === null) {
        base = effectPreviewBase(paint, undefined, undefined, mask);
        setPreviewState({ paint, mask, version, base, effects: staticEffects, previews: EMPTY_PREVIEWS });
        cancelFrame = staticEffects.length > 0 ? scope.requestFrame(step) : null;
        return;
      }
      const end = Math.min(index + EFFECT_PREVIEW_BATCH_SIZE, staticEffects.length);
      for (; index < end; index++) {
        const effect = staticEffects[index];
        if (effect !== undefined) computed.set(effect.id, effectPreview(effect, base));
      }
      setPreviewState({ paint, mask, version, base, effects: staticEffects, previews: new Map(computed) });
      cancelFrame = index < staticEffects.length ? scope.requestFrame(step) : null;
    };

    cancelFrame = scope.requestFrame(step);
    return () => {
      cancelled = true;
      cancelFrame?.();
    };
  }, [paint, mask, version, scope, staticEffects]);

  const current =
    previewState !== null &&
    previewState.paint === paint &&
    previewState.mask === mask &&
    previewState.version === version &&
    previewState.effects === staticEffects
      ? previewState
      : null;
  const base = current?.base ?? null;
  const colorPreviews = useMemo(
    () =>
      base === null
        ? EMPTY_PREVIEWS
        : new Map(colorEffects.map((effect) => [effect.id, effectPreview(effect, base, color)])),
    [colorEffects, base, color],
  );
  const staticPreviews = current?.previews ?? EMPTY_PREVIEWS;
  const tile = (effect: PaintEffect) => {
    const preview = colorPreviews.get(effect.id) ?? staticPreviews.get(effect.id);
    return (
      <StudioButton
        key={effect.id}
        className='wk-paint-choice'
        data-effect={effect.id}
        label={t(effectName(effect.id))}
        picture={preview === undefined ? null : <SurfaceImage surface={preview} />}
        pressed={effect.id === chosen}
        onClick={() => onPick(effect)}
      />
    );
  };
  return (
    <PickerPanel title={t(strings.chooseEffect)} onClose={onClose} wide>
      {isYoungest(band) ? (
        <div className='wk-paint-grid' data-kind='effects'>
          {effects.map(tile)}
        </div>
      ) : (
        EFFECT_GROUPS.map((group) => (
          <section key={group} className='wk-paint-group' aria-label={t(effectNames[`group-${group}`])}>
            <h3 className='wk-paint-group-title'>{t(effectNames[`group-${group}`])}</h3>
            <div className='wk-paint-grid' data-kind='effects'>
              {effects.filter((effect) => effect.group === group).map(tile)}
            </div>
          </section>
        ))
      )}
    </PickerPanel>
  );
}

export function PagePanel({
  band,
  onPick,
  onClose,
  onNewPaper,
  onOpenIdeas,
  onOpenMoving,
  onOpenBook,
  onOpenStickers,
  say,
}: {
  band: Band;
  onPick: (page: ColoringPage) => void;
  onClose: () => void;
  onNewPaper?: () => void;
  onOpenIdeas?: () => void;
  onOpenMoving?: () => void;
  onOpenBook?: () => void;
  onOpenStickers?: () => void;
  say?: (handle: SpokenHandle) => void;
}) {
  const youngest = isYoungest(band);
  const { containerRef, probeRef, metrics } = useContainerMetrics(youngest);
  const allPages = coloringPagesFor(band);
  const [pageAnchor, setPageAnchor] = useState(0);
  const buttonHeight = metrics.targetMin + metrics.pressDepth;
  const pageCap = youngest
    ? computePageCapacity({
        availableWidth: metrics.width,
        availableHeight: metrics.height,
        cols: 3,
        minCols: 1,
        cellWidth: metrics.targetMin * 1.4,
        cellHeight: buttonHeight,
        gap: Math.max(6, Math.round(metrics.gap * 0.75)),
        pagerHeight: buttonHeight,
        itemCount: allPages.length,
        fallbackPerPage: YOUNGEST_PAGES_PER_PAGE,
      })
    : { cols: 3, rows: Math.ceil(allPages.length / 3), perPage: allPages.length };
  const pageCount = youngest ? Math.max(1, Math.ceil(allPages.length / pageCap.perPage)) : 1;
  const currentPage = youngest ? Math.min(pageCount - 1, Math.floor(pageAnchor / pageCap.perPage)) : 0;
  const visiblePages = youngest
    ? allPages.slice(currentPage * pageCap.perPage, (currentPage + 1) * pageCap.perPage)
    : allPages;
  const pagedStyle: CSSProperties | undefined = youngest
    ? {
        '--wk-pages-cols': String(pageCap.cols),
        '--wk-pages-rows': String(pageCap.rows),
      }
    : undefined;
  return (
    <PickerPanel title={t(strings.coloringPages)} onClose={onClose} wide>
      <div className={youngest ? 'wk-paint-paged-body' : undefined}>
        {(onNewPaper !== undefined ||
          onOpenIdeas !== undefined ||
          onOpenMoving !== undefined ||
          onOpenBook !== undefined ||
          onOpenStickers !== undefined) && (
          <div className='wk-paint-page-extras'>
            {onNewPaper !== undefined && (
              <StudioButton
                className='wk-paint-page-extra'
                label={t(strings.newPicture)}
                picture={<Glyph name='paper' />}
                onClick={() => {
                  onClose();
                  onNewPaper();
                }}
              />
            )}
            {onOpenIdeas !== undefined && (
              <StudioButton
                className='wk-paint-page-extra'
                label={t(ideaStrings.openButton)}
                picture={<EmojiPicture id='light-bulb' />}
                onClick={onOpenIdeas}
              />
            )}
            {onOpenMoving !== undefined && (
              <StudioButton
                className='wk-paint-page-extra'
                label={t(movingStrings.title)}
                picture={<MovieGlyph name='film' />}
                onClick={() => {
                  onClose();
                  onOpenMoving();
                }}
              />
            )}
            {onOpenBook !== undefined && (
              <StudioButton
                className='wk-paint-page-extra'
                label={t(bookStrings.title)}
                picture={<BookGlyph name='book' />}
                onClick={() => {
                  onClose();
                  onOpenBook();
                }}
              />
            )}
            {onOpenStickers !== undefined && (
              <StudioButton
                className='wk-paint-page-extra'
                label={t(stickerStrings.title)}
                picture={<StickerGlyph name='scene' />}
                onClick={() => {
                  onClose();
                  onOpenStickers();
                }}
              />
            )}
          </div>
        )}
        <div ref={containerRef} className={youngest ? 'wk-paint-pages-area' : undefined} style={pagedStyle}>
          {youngest && <span ref={probeRef} className='wk-paint-size-probe' aria-hidden='true' />}
          <div className='wk-paint-grid' data-kind='pages'>
            {visiblePages.map((item) => (
              <StudioButton
                key={item.id}
                className='wk-paint-choice'
                data-page={item.id}
                label={t(item.title)}
                picture={<img className='wk-paint-page-thumb' src={item.thumbnail} alt='' draggable={false} />}
                onClick={() => onPick(item)}
              />
            ))}
          </div>
          {youngest && (
            <StudioPager
              page={currentPage}
              pages={pageCount}
              onPage={(nextPage) => setPageAnchor(nextPage * pageCap.perPage)}
              say={say}
              compact
            />
          )}
        </div>
      </div>
    </PickerPanel>
  );
}

export function TipPanel({
  tips,
  color,
  chosen,
  onPick,
  onClose,
}: {
  tips: readonly BrushTip[];
  color: Color;
  chosen: string;
  onPick: (tip: BrushTip) => void;
  onClose: () => void;
}) {
  const previews = useMemo(() => new Map(tips.map((tip) => [tip.id, tipPreview(tip, color)])), [tips, color]);
  return (
    <PickerPanel title={t(strings.chooseTip)} onClose={onClose}>
      <div className='wk-paint-grid' data-kind='tips'>
        {tips.map((tip) => {
          const preview = previews.get(tip.id);
          return (
            <StudioButton
              key={tip.id}
              className='wk-paint-choice'
              label={t(tipName(tip.id))}
              picture={preview === undefined ? null : <SurfaceImage surface={preview} />}
              pressed={tip.id === chosen}
              onClick={() => onPick(tip)}
            />
          );
        })}
      </div>
    </PickerPanel>
  );
}

export function ShapePanel({
  color,
  style,
  chosen,
  onPick,
  onClose,
}: {
  color: Color;
  style: 'filled' | 'outline';
  chosen: ShapeKind;
  onPick: (kind: ShapeKind) => void;
  onClose: () => void;
}) {
  const previews = useMemo(
    () => new Map(SHAPE_KINDS.map((kind) => [kind, shapePreview(kind, style, color)])),
    [color, style],
  );
  return (
    <PickerPanel title={t(strings.shapes)} onClose={onClose}>
      <div className='wk-paint-grid' data-kind='shapes'>
        {SHAPE_KINDS.map((kind) => {
          const preview = previews.get(kind);
          return (
            <StudioButton
              key={kind}
              className='wk-paint-choice'
              label={t(SHAPE_NAMES[kind])}
              picture={preview === undefined ? null : <SurfaceImage surface={preview} />}
              pressed={kind === chosen}
              onClick={() => onPick(kind)}
            />
          );
        })}
      </div>
    </PickerPanel>
  );
}
