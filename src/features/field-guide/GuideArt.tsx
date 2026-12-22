import { t } from '../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';
import { outlines } from '../../core/curriculum/outlines.ts';
import type { Page, Stroke } from '../../core/curriculum/sync.ts';

export const palette: Record<Stroke['color'], string> = {
  red: 'var(--wk-profile-poppy)',
  orange: 'var(--wk-profile-marigold)',
  yellow: 'var(--wk-profile-sun)',
  green: 'var(--wk-profile-fern)',
  blue: 'var(--wk-profile-sky)',
  purple: 'var(--wk-color-focus)',
  white: 'var(--wk-color-surface)',
};

export const paletteInk: Record<Stroke['color'], string> = {
  red: 'var(--wk-color-text)',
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
  topic: string;
  page?: Page;
  preview?: boolean;
  draft?: Stroke;
  fillRegion?: (index: number) => void;
}) {
  const shapes = outlines[topic];
  const colors = Object.values(palette);
  return (
    <>
      <g stroke='var(--wk-color-text)' strokeWidth={preview ? 16 : 7} strokeLinejoin='round'>
        {shapes?.map((d, i) => {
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
              // An SVG path is the actual hit area. An HTML button cannot render this outline.
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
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
