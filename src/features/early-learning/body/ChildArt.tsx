import type { ChildLook, HairStyle } from './children.ts';

/**
 * One original drawing of a child, in parts, so the two body activities show the same child: flat
 * colors, one dark ink line, round ends. Every part is drawn in board units around the points it
 * is given, so a pose is only a set of points.
 */

export type Point = readonly [number, number];

const INK = '#2d3b45';
const LINE = 4;

/** How a part is painted: in the child's colors, or as the pale shape of an empty place. */
export interface Paint extends Omit<ChildLook, 'hairStyle'> {
  readonly hairStyle: HairStyle;
  readonly ink: string;
  /** False leaves out the face, the glints, and the creases. */
  readonly detail: boolean;
}

export function colorPaint(child: ChildLook): Paint {
  return { ...child, ink: INK, detail: true };
}

/** The empty place a part goes: the same shape, all pale, with a quiet edge. */
export function ghostPaint(child: ChildLook): Paint {
  const pale = '#fbfdf9';
  return {
    ...child,
    skin: pale,
    hair: pale,
    shirt: pale,
    shorts: pale,
    ink: '#6f8873',
    detail: false,
  };
}

const pathOf = (points: readonly Point[]) => points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join('');

/** A limb: a thick round-ended line with an ink edge. */
function Tube({ points, width, fill, ink }: { points: readonly Point[]; width: number; fill: string; ink: string }) {
  const d = pathOf(points);
  return (
    <g fill='none' strokeLinecap='round' strokeLinejoin='round'>
      <path d={d} stroke={ink} strokeWidth={width + LINE * 2} />
      <path d={d} stroke={fill} strokeWidth={width} />
    </g>
  );
}

const between = ([ax, ay]: Point, [bx, by]: Point, t: number): Point => [ax + (bx - ax) * t, ay + (by - ay) * t];

/** The direction from one point to another, in degrees, for turning a hand to follow its arm. */
export function heading([ax, ay]: Point, [bx, by]: Point): number {
  return (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
}

/**
 * A hand at the wrist, fingers along `angle`. `thumb` is the side the thumb sticks out on, seen
 * along the fingers.
 */
export function HandArt({ wrist, angle, thumb, paint }: { wrist: Point; angle: number; thumb: 1 | -1; paint: Paint }) {
  const fingers: readonly (readonly [Point, Point])[] = [
    [
      [26, -13],
      [50, -20],
    ],
    [
      [30, -5],
      [58, -7],
    ],
    [
      [30, 5],
      [57, 8],
    ],
    [
      [26, 13],
      [48, 21],
    ],
  ];
  return (
    <g transform={`translate(${wrist[0]} ${wrist[1]}) rotate(${angle})`}>
      <circle cx='20' cy='0' r='21' fill={paint.ink} />
      <g transform={`scale(1 ${thumb})`}>
        <Tube
          points={[
            [14, 12],
            [28, 33],
          ]}
          width={11}
          fill={paint.skin}
          ink={paint.ink}
        />
      </g>
      {fingers.map((finger) => (
        <Tube key={finger[0][1]} points={finger} width={9} fill={paint.skin} ink={paint.ink} />
      ))}
      <circle cx='20' cy='0' r={21 - LINE / 2} fill={paint.skin} />
    </g>
  );
}

/** A short sleeve, straight across at its open end, long enough to cover the top of the arm. */
function Sleeve({ from, to, paint }: { from: Point; to: Point; paint: Paint }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const top = between(from, to, -20 / length);
  const hem = between(from, to, 1 + LINE / length);
  return (
    <g fill='none'>
      <path
        d={pathOf([between(from, to, -(20 + LINE) / length), hem])}
        stroke={paint.ink}
        strokeWidth={44 + LINE * 2}
      />
      <path d={pathOf([top, to])} stroke={paint.shirt} strokeWidth={44} />
    </g>
  );
}

/** A whole arm: the skin, a short sleeve from the shoulder, and the hand unless it is left off. */
export function ArmArt({
  shoulder,
  elbow,
  wrist,
  thumb,
  hand,
  paint,
}: {
  shoulder: Point;
  elbow: Point;
  wrist: Point;
  thumb: 1 | -1;
  hand: boolean;
  paint: Paint;
}) {
  return (
    <g>
      <Tube points={[shoulder, elbow, wrist]} width={30} fill={paint.skin} ink={paint.ink} />
      <Sleeve from={shoulder} to={between(shoulder, elbow, 0.55)} paint={paint} />
      {paint.detail && (
        <path
          d={`M${elbow[0] - 7} ${elbow[1] - 5}q7 8 14 0`}
          fill='none'
          stroke={paint.shade}
          strokeWidth='3.5'
          strokeLinecap='round'
        />
      )}
      {hand && <HandArt wrist={wrist} angle={heading(elbow, wrist)} thumb={thumb} paint={paint} />}
    </g>
  );
}

/** A bare foot under the ankle, toes turned out to `side`. */
function FootArt({ ankle, side, paint }: { ankle: Point; side: 1 | -1; paint: Paint }) {
  const toes: readonly (readonly [number, number, number])[] = [
    [31, 30, 7],
    [20, 34, 7.5],
    [8, 36, 8],
    [-5, 36, 9],
  ];
  return (
    <g transform={`translate(${ankle[0]} ${ankle[1]}) scale(${side} 1)`}>
      <path d='M-16-6C-18 12-20 30-6 34L26 34C44 32 38 14 24 8C18 4 16 0 16-6Z' fill={paint.skin} />
      <path
        d='M-18-6C-19 12-20 30-6 34L26 34C44 32 38 14 24 8C20 5 18 1 18-6'
        fill='none'
        stroke={paint.ink}
        strokeWidth={LINE}
        strokeLinejoin='round'
        strokeLinecap='round'
      />
      {toes.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill={paint.skin} stroke={paint.ink} strokeWidth={LINE * 0.75} />
      ))}
    </g>
  );
}

/** A leg with its own leg of the shorts, so a loose leg is dressed too. */
export function LegArt({
  hip,
  knee,
  ankle,
  side,
  paint,
}: {
  hip: Point;
  knee: Point;
  ankle: Point;
  side: 1 | -1;
  paint: Paint;
}) {
  const hem = between(hip, knee, 0.55);
  return (
    <g>
      {/* The skin starts inside the shorts, so its round end never shows above them. */}
      <Tube points={[between(hip, knee, 0.3), knee, ankle]} width={32} fill={paint.skin} ink={paint.ink} />
      <FootArt ankle={ankle} side={side} paint={paint} />
      {paint.detail && (
        <path
          d={`M${knee[0] - 8} ${knee[1]}q8 7 16 0`}
          fill='none'
          stroke={paint.shade}
          strokeWidth='3.5'
          strokeLinecap='round'
        />
      )}
      <path
        d={`M${hip[0] - 28} ${hip[1] - 4}L${hip[0] + 28} ${hip[1] - 4}L${hem[0] + 23} ${hem[1] + 8}Q${hem[0]} ${hem[1] + 13} ${hem[0] - 23} ${hem[1] + 8}Z`}
        fill={paint.shorts}
        stroke={paint.ink}
        strokeWidth={LINE}
        strokeLinejoin='round'
      />
    </g>
  );
}

/** The t-shirt with the waist of the shorts under it, `top` at the collar and `middle` across. */
export function TorsoArt({
  middle,
  top,
  paint,
  loose = false,
}: {
  middle: number;
  top: number;
  paint: Paint;
  /** A shirt on its own, not on a body, closes the bottom of the shorts. */
  loose?: boolean;
}) {
  return (
    <g transform={`translate(${middle} ${top})`} stroke={paint.ink} strokeWidth={LINE} strokeLinejoin='round'>
      {/* The waist of the shorts has no bottom edge, so it runs on into the legs of the shorts. */}
      <path d='M-62 112L62 112L67 140L13 141Q0 130-13 141L-67 140Z' fill={paint.shorts} stroke='none' />
      <path d='M-62 112L-67 140M62 112L67 140M-13 141Q0 130 13 141' fill='none' />
      {loose && <path d='M-67 140L-13 141M13 141L67 140' fill='none' />}
      <path
        d='M-24 4Q-58 8-69 22Q-74 30-68 46L-62 122Q0 134 62 122L68 46Q74 30 69 22Q58 8 24 4Q0 22-24 4Z'
        fill={paint.shirt}
      />
      {paint.detail && <path d='M-26 5Q0 30 26 5' fill='none' strokeLinecap='round' />}
    </g>
  );
}

/* ---- the head, drawn 200 wide and 224 high around its middle, and scaled to size ---- */

function HairBehind({ style }: { style: HairStyle }) {
  if (style === 'bob')
    return <path d='M-112 66C-134-40-108-128 0-128S134-40 112 66Q92 82 66 70L-66 70Q-92 82-112 66Z' />;
  if (style === 'puffs') {
    return (
      <>
        <circle cx='-90' cy='-84' r='44' />
        <circle cx='90' cy='-84' r='44' />
      </>
    );
  }
  if (style === 'curls') {
    return (
      <path d='M-100 0Q-136-12-122-42Q-142-70-108-82Q-108-114-70-108Q-52-132-20-118Q0-136 26-120Q58-134 74-108Q112-116 110-82Q142-70 122-42Q136-12 100 0Z' />
    );
  }
  return null;
}

const CURLY_HAIRLINE =
  'M-99-32Q-104-60-84-66Q-84-90-58-86Q-46-108-20-94Q0-112 20-94Q46-108 58-86Q84-90 84-66Q104-60 99-32';

const HAIRLINE: Readonly<Partial<Record<HairStyle, string>>> = {
  bob: 'M-103-10C-92-42-84-56-72-66Q0-48 72-66C84-56 92-42 103-10',
  curls: CURLY_HAIRLINE,
};

/** The hair over the forehead. It ends above the ears, so both ears always show. */
const HAIR_FRONT: Readonly<Record<HairStyle, string>> = {
  short: 'M-101-20C-112-96-62-126 0-126S112-96 101-20C92-44 82-60 66-72C24-52-38-54-70-70C-84-58-96-40-101-20Z',
  bob: 'M-103-10C-108-92-62-124 0-124S108-92 103-10C92-42 84-56 72-66Q0-48-72-66C-84-56-92-42-103-10Z',
  curls: `${CURLY_HAIRLINE}Q112-110 0-118Q-112-110-99-32Z`,
  puffs: 'M-101-18C-112-94-62-122 0-122S112-94 101-18C90-56 60-74 0-72S-90-56-101-18Z',
  swoop:
    'M-101-16C-116-98-60-130 4-130C72-130 116-92 101-16C92-44 84-58 74-64C30-60-12-74-30-92C-44-70-72-56-86-52C-92-42-97-30-101-16Z',
};

/**
 * The head with its ears, face, and hair. `width` is the width of the face in board units, and
 * the chin is 0.56 widths under `center`.
 */
export function HeadArt({ center, width, paint }: { center: Point; width: number; paint: Paint }) {
  const scale = width / 200;
  const line = LINE / scale;
  return (
    <g transform={`translate(${center[0]} ${center[1]}) scale(${scale})`} strokeLinejoin='round' strokeLinecap='round'>
      <g fill={paint.hair} stroke={paint.ink} strokeWidth={line}>
        <HairBehind style={paint.hairStyle} />
      </g>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 100} 16) scale(${side} 1)`}>
          <ellipse rx='22' ry='27' fill={paint.skin} stroke={paint.ink} strokeWidth={line} />
          {paint.detail && <path d='M0-12Q14-8 10 6Q8 12 2 12' fill='none' stroke={paint.shade} strokeWidth={line} />}
        </g>
      ))}
      <ellipse rx='100' ry='112' fill={paint.skin} stroke={paint.ink} strokeWidth={line} />
      {paint.detail && <Face paint={paint} line={line} />}
      <HairFront style={paint.hairStyle} paint={paint} line={line} />
    </g>
  );
}

function HairFront({ style, paint, line }: { style: HairStyle; paint: Paint; line: number }) {
  const edge = { stroke: paint.ink, strokeWidth: line };
  // Hair that runs on into the hair behind has an edge only along the forehead.
  const hairline = HAIRLINE[style];
  if (hairline !== undefined) {
    return (
      <>
        <path d={HAIR_FRONT[style]} fill={paint.hair} />
        <path d={hairline} fill='none' {...edge} />
      </>
    );
  }
  return <path d={HAIR_FRONT[style]} fill={paint.hair} {...edge} />;
}

function Face({ paint, line }: { paint: Paint; line: number }) {
  return (
    <>
      <g fill={paint.cheek} opacity='0.55'>
        <circle cx='-64' cy='40' r='17' />
        <circle cx='64' cy='40' r='17' />
      </g>
      {[-38, 38].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy='-8' rx='18' ry='21' fill='#ffffff' stroke={paint.ink} strokeWidth={line} />
          <circle cx={x} cy='-5' r='11.5' fill='#231c1a' />
          <circle cx={x + 4} cy='-10' r='4' fill='#ffffff' />
          <path d={`M${x - 18}-40Q${x}-52 ${x + 18}-40`} fill='none' stroke={paint.ink} strokeWidth={line * 1.3} />
        </g>
      ))}
      <path d='M-13 34Q0 50 13 34' fill='none' stroke={paint.ink} strokeWidth={line} />
      <path d='M-36 68Q0 78 36 68Q28 100 0 100T-36 68Z' fill='#8d2f35' stroke={paint.ink} strokeWidth={line} />
      <path d='M-19 92Q0 80 19 92Q10 99 0 99T-19 92Z' fill='#e9797a' />
    </>
  );
}
