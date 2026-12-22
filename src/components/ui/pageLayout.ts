export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface PageLayout {
  readonly columns: number;
  readonly rows: number;
  readonly perPage: number;
  readonly pages: number;
}

/** How many items of one length fit along a side, with a gap between them. At least one. */
function fit(space: number, item: number, gap: number): number {
  return Math.max(1, Math.floor((space + gap) / (item + gap)));
}

/**
 * How a grid of equal tiles divides into pages that fit their box, so nothing is ever scrolled
 * to. `controls` is the room the page arrows and marks take, which a single page does not need.
 * Before the box or the tiles can be measured, everything is on one page.
 */
export function pageLayout(box: Size, item: Size, gap: number, count: number, controls: Size): PageLayout {
  const all = { columns: count, rows: 1, perPage: count, pages: 1 };
  if (box.width <= 0 || box.height <= 0 || item.width <= 0 || item.height <= 0) return all;
  const whole = { columns: fit(box.width, item.width, gap), rows: fit(box.height, item.height, gap) };
  if (count <= whole.columns * whole.rows) return { ...whole, perPage: count, pages: 1 };
  const columns = fit(box.width - controls.width, item.width, gap);
  const rows = fit(box.height - controls.height, item.height, gap);
  const perPage = columns * rows;
  return { columns, rows, perPage, pages: Math.ceil(count / perPage) };
}

/** The page that holds `key`, so a tile stays in view when the window changes. */
export function pageOf(keys: readonly string[], key: string | null, perPage: number): number {
  const index = key === null ? -1 : keys.indexOf(key);
  return index < 0 ? 0 : Math.floor(index / perPage);
}
