export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface GridFit {
  readonly columns: number;
  readonly rows: number;
  readonly perPage: number;
}

const most = (room: number, tile: number, gap: number) => Math.max(1, Math.floor((room + gap) / (tile + gap)));

/**
 * How to lay out `count` tiles in a box, none smaller than `min`. Everything goes on one page when
 * it fits, in the arrangement with the largest, best shaped tiles. Otherwise the tiles are paged,
 * and `pager` pixels of height are left for the page arrows.
 */
export function fitGrid(count: number, box: Size, min: Size, gap: number, pager: number): GridFit {
  // An unmeasured box, as before the first layout, holds everything in one list.
  if (box.width <= 0 || box.height <= 0) return { columns: 1, rows: count, perPage: count };
  const wide = most(box.width, min.width, gap);
  const tall = most(box.height, min.height, gap);
  let best: GridFit | null = null;
  let bestScore = 0;
  for (let columns = 1; columns <= Math.min(wide, count); columns += 1) {
    const rows = Math.ceil(count / columns);
    if (rows > tall) continue;
    // The largest tile in the minimum's shape that the cells hold, favoring fewer empty cells.
    const scale = Math.min(
      (box.width - gap * (columns - 1)) / columns / min.width,
      (box.height - gap * (rows - 1)) / rows / min.height,
    );
    const score = scale * (count / (columns * rows));
    if (score > bestScore) {
      bestScore = score;
      best = { columns, rows, perPage: count };
    }
  }
  if (best !== null) return best;
  const rows = most(box.height - pager, min.height, gap);
  return { columns: wide, rows, perPage: wide * rows };
}
