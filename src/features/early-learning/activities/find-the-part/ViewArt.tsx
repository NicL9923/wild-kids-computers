import type { ReactNode } from 'react';
import { BOARD } from '../../body/board.ts';
import { ArmArt, HeadArt, LegArt, TorsoArt, type Paint, type Point } from '../../body/ChildArt.tsx';
import type { ViewId } from './views.ts';

const LINE = 4;
const stroke = { strokeWidth: LINE, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** The soft ground a child stands on. */
const Ground = ({ x, y, width }: { x: number; y: number; width: number }) => (
  <ellipse cx={x} cy={y} rx={width / 2} ry='13' fill='#2d3b45' opacity='0.12' />
);

function WholeChild({ paint }: { paint: Paint }) {
  return (
    <>
      <Ground x={500} y={490} width={300} />
      {([-1, 1] as const).map((side) => {
        const x = 500 + side * 40;
        return <LegArt key={side} hip={[x, 292]} knee={[x, 383]} ankle={[x, 456]} side={side} paint={paint} />;
      })}
      {([-1, 1] as const).map((side) => {
        const across = (dx: number, y: number): Point => [500 + side * dx, y];
        return (
          <ArmArt
            key={side}
            shoulder={across(52, 190)}
            elbow={across(182, 240)}
            wrist={across(248, 212)}
            thumb={side === 1 ? -1 : 1}
            hand
            paint={paint}
          />
        );
      })}
      <TorsoArt middle={500} top={162} paint={paint} />
      <HeadArt center={[500, 95]} width={144} paint={paint} />
    </>
  );
}

function Face({ paint }: { paint: Paint }) {
  return (
    <>
      <path d='M448 320L448 440Q500 464 552 440L552 320Z' fill={paint.skin} stroke={paint.ink} {...stroke} />
      <path
        d='M448 420C400 432 310 436 280 470Q266 486 262 504L738 504Q734 486 720 470C690 436 600 432 552 420Q500 470 448 420Z'
        fill={paint.shirt}
        stroke={paint.ink}
        {...stroke}
      />
      <HeadArt center={[500, 196]} width={300} paint={paint} />
    </>
  );
}

/** A big open hand reaching up, thumb turned to `thumb`. */
function RaisedHand({ x, thumb, paint }: { x: number; thumb: 1 | -1; paint: Paint }) {
  const fingers: readonly (readonly [number, number])[] = [
    [-57, 96],
    [-19, 62],
    [19, 66],
    [57, 100],
  ];
  const skin = { fill: paint.skin, stroke: paint.ink, ...stroke };
  const thumbLine = `M${thumb * 46} 322L${thumb * 94} 206`;
  return (
    <g transform={`translate(${x} 0)`}>
      <path d='M-50 330L-50 470L50 470L50 330Z' {...skin} />
      <g fill='none' strokeLinecap='round' strokeLinejoin='round'>
        <path d={thumbLine} stroke={paint.ink} strokeWidth='46' />
        <path d={thumbLine} stroke={paint.skin} strokeWidth='38' />
        {fingers.map(([dx, top]) => (
          <path key={dx} d={`M${dx * 0.9} 270L${dx} ${top}`} stroke={paint.ink} strokeWidth='40' />
        ))}
        {fingers.map(([dx, top]) => (
          <path key={dx} d={`M${dx * 0.9} 270L${dx} ${top}`} stroke={paint.skin} strokeWidth='32' />
        ))}
      </g>
      <path d='M-76 246L76 246L74 300Q72 372 0 372T-74 300Z' fill={paint.skin} />
      <path d='M-76 246L-74 300Q-72 372 0 372T74 300L76 246' fill='none' stroke={paint.ink} {...stroke} />
      <path d={`M${thumb * 18} 268Q${thumb * 8} 316 ${thumb * 50} 344`} fill='none' stroke={paint.shade} {...stroke} />
      <path d='M-62 420L62 420L66 478L-66 478Z' fill={paint.shirt} stroke={paint.ink} {...stroke} />
    </g>
  );
}

/** A big foot seen from the front, standing, the big toe turned to `inner`. */
function StandingFoot({ x, inner, paint }: { x: number; inner: 1 | -1; paint: Paint }) {
  const skin = { fill: paint.skin, stroke: paint.ink, ...stroke };
  // Across the foot, smallest first: middle, height, and half width.
  const toes: readonly (readonly [number, number, number])[] = [
    [-76, 376, 15],
    [-47, 391, 17],
    [-14, 401, 19],
    [22, 405, 20],
    [65, 401, 28],
  ];
  const outline = 'M-40 196C-48 250-92 300-92 372Q0 412 94 372C94 306 50 248 40 196';
  return (
    <g transform={`translate(${x} 0) scale(${inner} 1)`}>
      <path d='M-40 40L-40 204L40 204L40 40Z' fill={paint.skin} />
      <path d='M-40 40L-40 198M40 40L40 198' fill='none' stroke={paint.ink} {...stroke} />
      <path d={`${outline}Z`} fill={paint.skin} />
      <path d={outline} fill='none' stroke={paint.ink} {...stroke} />
      <path d='M-60 24L60 24L56 108Q0 122-56 108Z' fill={paint.shorts} stroke={paint.ink} {...stroke} />
      {toes.map(([dx, cy, r]) => (
        <g key={dx}>
          <ellipse cx={dx} cy={cy} rx={r} ry={r * 1.3} {...skin} />
          <ellipse cx={dx} cy={cy + r * 0.6} rx={r * 0.5} ry={r * 0.38} fill='#ffffff' opacity='0.55' />
        </g>
      ))}
    </g>
  );
}

function HandsAndFeet({ paint }: { paint: Paint }) {
  return (
    <>
      {[30, 528].map((x) => (
        <rect key={x} x={x} y='8' width='442' height='484' rx='28' fill='#ffffff' stroke='#c9d9c0' strokeWidth={LINE} />
      ))}
      <RaisedHand x={144} thumb={-1} paint={paint} />
      <RaisedHand x={356} thumb={1} paint={paint} />
      <Ground x={750} y={446} width={400} />
      <StandingFoot x={644} inner={1} paint={paint} />
      <StandingFoot x={856} inner={-1} paint={paint} />
    </>
  );
}

const PICTURES: Readonly<Record<ViewId, (props: { paint: Paint }) => ReactNode>> = {
  body: WholeChild,
  face: Face,
  hands: HandsAndFeet,
};

/** Decorative: the places to touch over it name the parts. */
export function ViewArt({ view, paint }: { view: ViewId; paint: Paint }) {
  const Picture = PICTURES[view];
  return (
    <svg className='body-art' viewBox={`0 0 ${BOARD.width} ${BOARD.height}`} aria-hidden='true' focusable='false'>
      <Picture paint={paint} />
    </svg>
  );
}
