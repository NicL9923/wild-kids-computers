/**
 * Original art for the parts of a computer across desktop, laptop, and tablet scenes: plain,
 * friendly shapes with a thick outline, each drawn to fill its own box in the scene. Nothing here
 * copies a real product's look.
 */
import type { ReactElement } from 'react';
import { BOARD, LAYOUTS, type PartId, type SceneKind } from './level.ts';

const INK = '#1f2b3a';
const LINE = 6;

/** The wall, desk, and device body shell behind the clickable parts. */
export function DeskArt({ scene }: { readonly scene: SceneKind }) {
  return (
    <svg
      className='poc-desk'
      viewBox={`0 0 ${String(BOARD.width)} ${String(BOARD.height)}`}
      preserveAspectRatio='none'
      aria-hidden='true'
    >
      <rect width={BOARD.width} height='400' fill='#e8f0f6' />
      <rect y='392' width={BOARD.width} height='208' fill='#d9b48a' />
      <rect y='392' width={BOARD.width} height='18' fill='#c49a6c' />
      {scene === 'laptop' && (
        <g>
          {/* Laptop lid frame behind screen and camera */}
          <rect x='232' y='80' width='536' height='226' rx='22' fill='#38424f' stroke={INK} strokeWidth={LINE} />
          {/* Hinge bar */}
          <rect x='246' y='296' width='508' height='16' rx='6' fill='#2a333e' stroke={INK} strokeWidth='4' />
          {/* Laptop keyboard deck */}
          <path
            d='M240 302 H760 L778 580 H222 Z'
            fill='#c9d2dc'
            stroke={INK}
            strokeWidth={LINE}
            strokeLinejoin='round'
          />
        </g>
      )}
      {scene === 'tablet' && (
        <g>
          {/* Tablet body shell */}
          <rect x='210' y='84' width='580' height='456' rx='36' fill='#38424f' stroke={INK} strokeWidth={LINE} />
        </g>
      )}
    </svg>
  );
}

function sizeOf(scene: SceneKind, part: PartId) {
  return LAYOUTS[scene][part] ?? { width: 100, height: 100 };
}

function Screen({ scene }: { readonly scene: SceneKind }) {
  const { width, height } = sizeOf(scene, 'screen');
  if (scene === 'desktop') {
    return (
      <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
        {/* Neck and foot */}
        <rect x='175' y='214' width='50' height='40' fill='#5b6878' stroke={INK} strokeWidth={LINE} />
        <rect x='120' y='248' width='160' height='20' rx='10' fill='#5b6878' stroke={INK} strokeWidth={LINE} />
        {/* Frame and glass with a sunny hill on it */}
        <rect x='8' y='6' width='384' height='214' rx='18' fill='#38424f' stroke={INK} strokeWidth={LINE} />
        <rect x='28' y='24' width='344' height='178' rx='8' fill='#9fd3f5' />
        <path d='M28 164 Q130 104 230 154 T372 144 V202 H28 Z' fill='#7cc46e' />
        <circle cx='300' cy='70' r='26' fill='#ffd54a' />
      </svg>
    );
  }
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
      <rect x='6' y='6' width={width - 12} height={height - 12} rx='12' fill='#9fd3f5' stroke={INK} strokeWidth='4' />
      <path
        d={`M8 ${String(height - 52)} Q${String(width * 0.35)} ${String(height - 120)} ${String(width * 0.6)} ${String(height - 68)} T${String(width - 8)} ${String(height - 78)} V${String(height - 8)} H8 Z`}
        fill='#7cc46e'
      />
      <circle cx={width - 88} cy={Math.max(48, Math.round(height * 0.28))} r='28' fill='#ffd54a' />
    </svg>
  );
}

function Keyboard({ scene }: { readonly scene: SceneKind }) {
  const { width, height } = sizeOf(scene, 'keyboard');
  const rows = 3;
  const cols = 12;
  const padX = 20;
  const padY = scene === 'laptop' ? 10 : 18;
  const gapX = scene === 'laptop' ? 33.5 : 35;
  const keyW = scene === 'laptop' ? 27 : 28;
  const keyH = scene === 'laptop' ? 19 : 22;
  const stepY = scene === 'laptop' ? 23 : 28;
  const keys = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      keys.push(
        <rect
          key={`${String(row)}-${String(col)}`}
          x={padX + col * gapX}
          y={padY + row * stepY}
          width={keyW}
          height={keyH}
          rx='5'
          fill='#fbfcfd'
          stroke='#7a8796'
          strokeWidth='2'
        />,
      );
    }
  }
  const spaceY = padY + rows * stepY - 1;
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
      <rect
        x='6'
        y='4'
        width={width - 12}
        height={height - 8}
        rx='14'
        fill={scene === 'laptop' ? '#aeb9c6' : '#c9d2dc'}
        stroke={INK}
        strokeWidth={scene === 'laptop' ? '4' : LINE}
      />
      {keys}
      {/* The long space bar */}
      <rect
        x={width * 0.28}
        y={spaceY}
        width={width * 0.44}
        height='10'
        rx='4'
        fill='#fbfcfd'
        stroke='#7a8796'
        strokeWidth='2'
      />
    </svg>
  );
}

function Mouse({ scene }: { readonly scene: SceneKind }) {
  const { width, height } = sizeOf(scene, 'mouse');
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
      <path
        d='M60 8 C98 8 112 44 112 84 C112 124 92 144 60 144 C28 144 8 124 8 84 C8 44 22 8 60 8 Z'
        fill='#f2f5f8'
        stroke={INK}
        strokeWidth={LINE}
      />
      <path d='M8 66 H112 M60 8 V66' stroke={INK} strokeWidth='4' />
      <rect x='52' y='26' width='16' height='28' rx='8' fill='#5b6878' stroke={INK} strokeWidth='3' />
    </svg>
  );
}

function Trackpad({ scene }: { readonly scene: SceneKind }) {
  const { width, height } = sizeOf(scene, 'trackpad');
  const cx = width / 2;
  const cy = height / 2;
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
      <rect x='6' y='6' width={width - 12} height={height - 12} rx='14' fill='#b8c3cf' stroke={INK} strokeWidth='5' />
      <rect x='16' y='16' width={width - 32} height={height - 32} rx='8' fill='#d3dbe3' />
      {scene === 'desktop' && (
        <>
          <path d='M22 96 H148 V112 Q148 122 138 122 H32 Q22 122 22 112 Z' fill='#c3ccd6' />
          <path d='M22 96 H148 M85 96 V122' stroke='#7a8796' strokeWidth='3' />
        </>
      )}
      <circle
        cx={cx}
        cy={cy - 4}
        r={scene === 'laptop' ? '14' : '20'}
        fill='none'
        stroke='#7a8796'
        strokeWidth='3'
        strokeDasharray='6 5'
      />
      <path
        d={`M${String(cx - 3)} ${String(cy - 12)} L${String(cx - 3)} ${String(cy + 14)} L${String(cx + 4)} ${String(cy + 8)} L${String(cx + 10)} ${String(cy + 17)} L${String(cx + 15)} ${String(cy + 14)} L${String(cx + 9)} ${String(cy + 5)} L${String(cx + 18)} ${String(cy + 5)} Z`}
        fill='#fbfcfd'
        stroke={INK}
        strokeWidth='2.5'
        strokeLinejoin='round'
      />
    </svg>
  );
}

function Speaker({ scene }: { readonly scene: SceneKind }) {
  const { width, height } = sizeOf(scene, 'speaker');
  if (scene === 'desktop') {
    return (
      <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
        <rect x='8' y='8' width='104' height='224' rx='18' fill='#4a5666' stroke={INK} strokeWidth={LINE} />
        <circle cx='60' cy='68' r='24' fill='#2a333e' stroke='#9aa7b6' strokeWidth='4' />
        <circle cx='60' cy='68' r='8' fill='#9aa7b6' />
        <circle cx='60' cy='160' r='38' fill='#2a333e' stroke='#9aa7b6' strokeWidth='5' />
        <circle cx='60' cy='160' r='13' fill='#9aa7b6' />
      </svg>
    );
  }
  const dots = [];
  const cols = Math.floor((width - 40) / 18);
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      dots.push(
        <circle
          key={`${String(row)}-${String(col)}`}
          cx={28 + col * 18}
          cy={height / 2 - 8 + row * 16}
          r='3.5'
          fill='#2a333e'
        />,
      );
    }
  }
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
      <rect x='6' y='12' width={width - 12} height={height - 24} rx='18' fill='#6d7b8c' stroke={INK} strokeWidth='4' />
      {dots}
    </svg>
  );
}

function Camera({ scene }: { readonly scene: SceneKind }) {
  const { width, height } = sizeOf(scene, 'camera');
  if (scene === 'desktop') {
    return (
      <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
        <rect x='52' y='58' width='36' height='22' rx='4' fill='#5b6878' stroke={INK} strokeWidth='4' />
        <rect x='10' y='8' width='120' height='56' rx='28' fill='#38424f' stroke={INK} strokeWidth={LINE} />
        <circle cx='70' cy='36' r='19' fill='#16202b' stroke='#9aa7b6' strokeWidth='5' />
        <circle cx='64' cy='30' r='6' fill='#cfe8ff' />
        <circle cx='112' cy='24' r='5' fill='#7cc46e' />
      </svg>
    );
  }
  const cx = width / 2;
  const cy = height / 2;
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
      <rect x='8' y='12' width={width - 16} height={height - 24} rx='28' fill='#38424f' stroke={INK} strokeWidth='5' />
      <circle cx={cx} cy={cy} r='20' fill='#16202b' stroke='#9aa7b6' strokeWidth='4.5' />
      <circle cx={cx - 6} cy={cy - 6} r='6' fill='#cfe8ff' />
      <circle cx={cx + 22} cy={cy - 12} r='4' fill='#7cc46e' />
    </svg>
  );
}

function Headphones({ scene }: { readonly scene: SceneKind }) {
  const { width, height } = sizeOf(scene, 'headphones');
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
      {/* Headband arch */}
      <path
        d={`M${String(width * 0.2)} ${String(height * 0.56)} A${String(width * 0.3)} ${String(height * 0.38)} 0 0 1 ${String(width * 0.8)} ${String(height * 0.56)}`}
        fill='none'
        stroke={INK}
        strokeWidth='14'
        strokeLinecap='round'
      />
      <path
        d={`M${String(width * 0.2)} ${String(height * 0.56)} A${String(width * 0.3)} ${String(height * 0.38)} 0 0 1 ${String(width * 0.8)} ${String(height * 0.56)}`}
        fill='none'
        stroke='#5e8fb8'
        strokeWidth='6'
        strokeLinecap='round'
      />
      {/* Left and right ear cups */}
      <rect
        x={width * 0.08}
        y={height * 0.44}
        width={width * 0.22}
        height={height * 0.42}
        rx='16'
        fill='#3e7fa8'
        stroke={INK}
        strokeWidth='5'
      />
      <rect x={width * 0.24} y={height * 0.48} width={width * 0.1} height={height * 0.34} rx='8' fill='#2a333e' />
      <rect
        x={width * 0.7}
        y={height * 0.44}
        width={width * 0.22}
        height={height * 0.42}
        rx='16'
        fill='#3e7fa8'
        stroke={INK}
        strokeWidth='5'
      />
      <rect x={width * 0.66} y={height * 0.48} width={width * 0.1} height={height * 0.34} rx='8' fill='#2a333e' />
    </svg>
  );
}

function Charger({ scene }: { readonly scene: SceneKind }) {
  const { width, height } = sizeOf(scene, 'charger');
  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} aria-hidden='true'>
      {/* Cord looping from brick to tip */}
      <path
        d={`M${String(width * 0.48)} ${String(height * 0.58)} Q${String(width * 0.74)} ${String(height * 0.88)} ${String(width * 0.82)} ${String(height * 0.45)}`}
        fill='none'
        stroke={INK}
        strokeWidth='7'
        strokeLinecap='round'
      />
      {/* Power prongs */}
      <rect x='14' y={height * 0.32} width='22' height='10' rx='3' fill='#aeb9c6' stroke={INK} strokeWidth='3' />
      <rect x='14' y={height * 0.56} width='22' height='10' rx='3' fill='#aeb9c6' stroke={INK} strokeWidth='3' />
      {/* Power brick */}
      <rect
        x='30'
        y={height * 0.22}
        width={width * 0.36}
        height={height * 0.54}
        rx='12'
        fill='#f2f5f8'
        stroke={INK}
        strokeWidth='5'
      />
      {/* Lightning bolt */}
      <path
        d={`M${String(width * 0.38)} ${String(height * 0.35)} L${String(width * 0.33)} ${String(height * 0.51)} H${String(width * 0.39)} L${String(width * 0.36)} ${String(height * 0.65)} L${String(width * 0.44)} ${String(height * 0.47)} H${String(width * 0.38)} Z`}
        fill='#e6a800'
      />
      {/* Plug tip */}
      <rect
        x={width * 0.74}
        y={height * 0.22}
        width='24'
        height='26'
        rx='5'
        fill='#38424f'
        stroke={INK}
        strokeWidth='4'
      />
    </svg>
  );
}

const ART: Readonly<Record<PartId, (props: { readonly scene: SceneKind }) => ReactElement>> = {
  screen: Screen,
  keyboard: Keyboard,
  mouse: Mouse,
  trackpad: Trackpad,
  speaker: Speaker,
  camera: Camera,
  headphones: Headphones,
  charger: Charger,
};

export function PartArt({ part, scene }: { readonly part: PartId; readonly scene: SceneKind }) {
  const Art = ART[part];
  return <Art scene={scene} />;
}
