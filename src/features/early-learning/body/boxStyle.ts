import type { CSSProperties } from 'react';
import { BOARD, type Box } from './board.ts';

const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

/** Places an element over its box on the board, in percentages so it follows the board's size. */
export function boxStyle({ x, y, width, height }: Box): CSSProperties {
  return {
    left: percent(x, BOARD.width),
    top: percent(y, BOARD.height),
    width: percent(width, BOARD.width),
    height: percent(height, BOARD.height),
  };
}
