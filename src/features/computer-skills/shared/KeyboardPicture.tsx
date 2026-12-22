import { ISO_PICTURE_KEYS, PICTURE_KEYS, PICTURE_ROWS, PICTURE_WIDTH, type PictureKey } from './keyboardLayout.ts';
import { KeySymbol } from './KeySymbol.tsx';
import { US_LAYOUT, type BoardLayout } from './layouts.ts';
import './keyboardPicture.css';

/**
 * A picture of the child's keyboard for the keyboard activities, with the characters its own
 * layout prints. It is a picture, not a control: the child presses the real keys. A key can be marked as the one to press, which draws it in the accent
 * color with a thick ring, or as just pressed. A row can be tinted as a softer hint.
 */

export type KeyMark = 'target' | 'pressed';

export interface KeyboardPictureProps {
  /** The accessible name of the picture. */
  readonly label: string;
  /** Marks by key code, such as `{ Space: 'target' }`. */
  readonly marks?: Readonly<Record<string, KeyMark>>;
  /** A row to tint, 0 at the top. */
  readonly rowHint?: number | null;
  /** Shows only the arrow keys, larger. */
  readonly arrowsOnly?: boolean;
  /** What the keys print, and whether the keyboard has the extra ISO key. */
  readonly layout?: BoardLayout;
  readonly className?: string;
}

const UNIT = 100;
const GAP = 8;

/** A key cap prints a letter as a capital. ß has no capital that fits on a key. */
const printed = (char: string): string => (char === 'ß' ? char : char.toUpperCase());

function Face({ keyCap, width, char }: { keyCap: PictureKey; width: number; char: string | null }) {
  const cx = width / 2;
  const cy = (keyCap.rows ?? 1) * (UNIT / 2);
  const face = keyCap.face;
  if (face.kind === 'symbol') {
    const turn = keyCap.turn === undefined ? '' : ` rotate(${String(keyCap.turn)})`;
    return <KeySymbol symbol={face.symbol} transform={`translate(${String(cx)} ${String(cy)})${turn}`} />;
  }
  if (char === null) return null;
  return (
    <text x={cx} y={cy} className='keypic-label' dominantBaseline='central' textAnchor='middle'>
      {printed(char)}
    </text>
  );
}

export function KeyboardPicture({
  label,
  marks = {},
  rowHint = null,
  arrowsOnly = false,
  layout = US_LAYOUT,
  className,
}: KeyboardPictureProps) {
  const all = layout.iso ? ISO_PICTURE_KEYS : PICTURE_KEYS;
  const keys = arrowsOnly ? all.filter((key) => key.code.startsWith('Arrow')) : all;
  const left = Math.min(...keys.map((key) => key.x));
  const top = Math.min(...keys.map((key) => key.row));
  const width = arrowsOnly ? 3 : PICTURE_WIDTH;
  const rows = arrowsOnly ? 2 : PICTURE_ROWS;
  return (
    <figure className={['keypic-figure', className].filter(Boolean).join(' ')}>
      <svg
        aria-hidden='true'
        className='keypic'
        viewBox={`${String(-GAP)} ${String(-GAP)} ${String(width * UNIT + GAP * 2)} ${String(rows * UNIT + GAP * 2)}`}
      >
        {rowHint !== null && !arrowsOnly && (
          <rect
            className='keypic-row-hint'
            x={-GAP}
            y={rowHint * UNIT - GAP / 2}
            width={PICTURE_WIDTH * UNIT + GAP * 2}
            height={UNIT + GAP}
            rx={20}
            data-row-hint={rowHint}
          />
        )}
        {keys.map((key) => {
          const keyWidth = key.width * UNIT - GAP;
          // A bare key, such as a bracket, prints its character only when it is the one in play.
          const shows = key.face.kind !== 'blank' || marks[key.code] !== undefined;
          return (
            <g
              key={key.code}
              transform={`translate(${String((key.x - left) * UNIT + GAP / 2)} ${String((key.row - top) * UNIT + GAP / 2)})`}
              className='keypic-key'
              data-key={key.code}
              data-mark={marks[key.code] ?? 'none'}
            >
              <rect className='keypic-cap' width={keyWidth} height={(key.rows ?? 1) * UNIT - GAP} rx={14} />
              <Face keyCap={key} width={keyWidth} char={shows ? layout.faceOf(key.code) : null} />
            </g>
          );
        })}
      </svg>
      <figcaption className='wk-visually-hidden'>{label}</figcaption>
    </figure>
  );
}
