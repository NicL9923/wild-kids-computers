/**
 * The board the body activities draw on, in fixed units. The stage scales the board to fit, so a
 * box of MIN_BOX units stays at least the youngest band's target in the smallest window the app
 * lays out for, 1024 by 640, and 44 points on the glass of the smallest iPhone.
 */
export const BOARD = { width: 1000, height: 500 } as const;

/** The smallest side of anything a child touches or drops onto, in board units. */
export const MIN_BOX = 78;

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function box(x: number, y: number, width: number, height: number): Box {
  return { x, y, width, height };
}

/** The same box on the other side of the board's middle. */
export function mirrored({ x, y, width, height }: Box): Box {
  return { x: BOARD.width - x - width, y, width, height };
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}
