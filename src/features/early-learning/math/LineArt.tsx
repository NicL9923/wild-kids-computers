/** The line runs across a board 1000 units wide, with a margin at each end. */
const LINE_START = 60;
const LINE_LENGTH = 880;

const xOf = (index: number, count: number) => LINE_START + (index * LINE_LENGTH) / (count - 1);

/** Where the mark at `index` of `count` sits, from the left of the board. */
export const percentAlong = (index: number, count: number) => `${String((xOf(index, count) / 1000) * 100)}%`;

/** The space between two marks, as a share of the board, which sizes the buttons on them. */
export const spacingOf = (count: number) => `${String((LINE_LENGTH / (count - 1) / 1000) * 100)}%`;

/**
 * A number line with arrowheads at both ends and `count` marks at equal steps. One mark can be
 * lit while an explanation counts it, and an arrow can point down at one. Labels and buttons go
 * over it, placed with percentAlong. Decorative: the labels and buttons carry the names.
 */
export function LineArt({
  count,
  litIndex,
  arrowIndex,
}: {
  count: number;
  litIndex: number | null;
  arrowIndex?: number | undefined;
}) {
  const arrow = arrowIndex === undefined ? null : xOf(arrowIndex, count);
  return (
    <svg className='line-art' viewBox='0 0 1000 200' aria-hidden='true' focusable='false'>
      <line x1={LINE_START - 30} y1={70} x2={LINE_START + LINE_LENGTH + 30} y2={70} />
      <polyline points='1000,70 975,55 975,85' className='line-arrow' />
      <polyline points='0,70 25,55 25,85' className='line-arrow' />
      {Array.from({ length: count }, (_, index) => (
        <line
          key={index}
          x1={xOf(index, count)}
          y1={40}
          x2={xOf(index, count)}
          y2={100}
          className='line-tick'
          data-lit={index === litIndex}
        />
      ))}
      {arrow !== null && (
        <path className='line-pointer' d={`M${String(arrow - 22)} -10h44l-22 40z`} data-pointer={arrowIndex} />
      )}
    </svg>
  );
}
