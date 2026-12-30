import { t } from '../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';
import { outlines } from '../../core/curriculum/outlines.ts';
import type { Page, Stroke } from '../../core/curriculum/journal.ts';
import type { TopicId } from '../../core/curriculum/topicIds.ts';

/** The size of a coloring page in its own units. Saved points are in these. */
export const PAGE_WIDTH = 800;
export const PAGE_HEIGHT = 500;
export const OUTLINE_WIDTH = 7;

/** Every color is a token, because saving a picture to the gallery looks its color up by token name. */
export const palette: Record<Stroke['color'], `var(--${string})`> = {
  red: 'var(--wk-paint-red)',
  orange: 'var(--wk-profile-marigold)',
  yellow: 'var(--wk-profile-sun)',
  green: 'var(--wk-profile-fern)',
  blue: 'var(--wk-profile-sky)',
  purple: 'var(--wk-color-focus)',
  white: 'var(--wk-color-surface)',
};

export const paletteInk: Record<Stroke['color'], string> = {
  red: 'var(--wk-color-on-primary)',
  orange: 'var(--wk-color-text)',
  yellow: 'var(--wk-color-text)',
  green: 'var(--wk-color-text)',
  blue: 'var(--wk-color-text)',
  purple: 'var(--wk-color-on-primary)',
  white: 'var(--wk-color-text)',
};

export function GuideArt({
  topic,
  page,
  preview = false,
  draft,
  fillRegion,
}: {
  topic: TopicId;
  page?: Page | undefined;
  preview?: boolean | undefined;
  draft?: Stroke | undefined;
  fillRegion?: ((index: number) => void) | undefined;
}) {
  const shapes = outlines[topic];
  const colors = Object.values(palette);
  return (
    <>
      <g stroke='var(--wk-color-text)' strokeWidth={preview ? 16 : OUTLINE_WIDTH} strokeLinejoin='round'>
        {shapes.map((d, i) => {
          const fill = page?.fills[i];
          const base = preview ? colors[(i + topic.length) % 6] : undefined;
          const paint = fill ? palette[fill] : (base ?? palette.white);
          if (!fillRegion) return <path key={d} d={d} fill={paint} />;
          return (
            <path
              key={d}
              d={d}
              data-region={i}
              fill={paint}
              tabIndex={0}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- SVG path is the actual hit area; an HTML button cannot render this outline
              role='button'
              onClick={(event) => {
                if (event.detail === 0) fillRegion(i);
              }}
              aria-label={[t(strings.region), i + 1].join(' ')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fillRegion(i);
                }
              }}
            />
          );
        })}
      </g>
      <g pointerEvents='none' strokeLinecap='round' strokeLinejoin='round'>
        {[...(page?.lines ?? []), draft].map(
          (line, index) =>
            line && (
              <polyline
                key={index}
                points={line.points.map(([x, y]) => [x, y].join(',')).join(' ')}
                strokeWidth={line.width}
                stroke={palette[line.color]}
                fill='none'
              />
            ),
        )}
      </g>
    </>
  );
}
