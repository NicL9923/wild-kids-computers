import { outlines } from '../../core/curriculum/outlines.ts';
import type { Page, Stroke } from '../../core/curriculum/sync.ts';

export const palette: Record<Stroke['color'], string> = {
  red: 'var(--wk-profile-poppy)',
  orange: 'var(--wk-profile-marigold)',
  yellow: 'var(--wk-profile-sun)',
  green: 'var(--wk-profile-fern)',
  blue: 'var(--wk-profile-sky)',
  purple: 'var(--wk-profile-clover)',
  white: 'var(--wk-color-surface)',
};

export function GuideArt({
  topic,
  page,
  preview = false,
  draft,
}: {
  topic: string;
  page?: Page;
  preview?: boolean;
  draft?: Stroke;
}) {
  const shapes = outlines[topic];
  const colors = Object.values(palette);
  return (
    <>
      <g stroke='var(--wk-color-text)' strokeWidth={preview ? 16 : 7} strokeLinejoin='round'>
        {shapes?.map((d, i) => {
          const fill = page?.fills[i];
          const base = preview ? colors[(i + topic.length) % 6] : undefined;
          return <path key={d} d={d} data-region={i} fill={fill ? palette[fill] : (base ?? palette.white)} />;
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
