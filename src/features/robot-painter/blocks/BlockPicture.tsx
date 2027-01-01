import type { ReactNode } from 'react';
import { Emoji } from '../../../components/ui/Emoji.tsx';
import { PEN_COLOR_VALUES } from '../engine/colors.ts';
import type { BlockDraft, IfCondition, MoveDirection, PenColor, UntilCondition } from '../engine/program.ts';
import { COLOR_SHAPES, NAME_PICTURES } from './speech.ts';

/**
 * The picture of each block. Lines use `currentColor`, so a block takes its ink from the theme;
 * only a pen color shows its own paint. Every picture is decorative: the button around it is
 * named and speaks.
 */

/** A pen color as CSS, from the same paint values the drawing uses. */
export function penColorCss(color: PenColor): string {
  const { r, g, b } = PEN_COLOR_VALUES[color];
  return `rgb(${String(r)} ${String(g)} ${String(b)})`;
}

const ARROW_TURNS: Readonly<Record<MoveDirection, number>> = { up: 0, right: 90, down: 180, left: 270 };

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg className='rp-picture' viewBox='0 0 48 48' aria-hidden='true' focusable='false'>
      {children}
    </svg>
  );
}

export function ArrowPicture({ direction }: { direction: MoveDirection }) {
  return (
    <Svg>
      <g transform={`rotate(${String(ARROW_TURNS[direction])} 24 24)`}>
        <path d='M24 6 40 24H30v18H18V24H8z' fill='currentColor' />
      </g>
    </Svg>
  );
}

/** A shape cue for a pen color, so a color is never told by hue alone. */
export function ColorShape({ color }: { color: PenColor }) {
  const shape = COLOR_SHAPES[color];
  const common = { className: 'rp-color-shape', strokeWidth: 3, strokeLinejoin: 'round' as const };
  switch (shape) {
    case 'circle':
      return <circle cx='24' cy='24' r='9' {...common} />;
    case 'square':
      return <rect x='15' y='15' width='18' height='18' {...common} />;
    case 'triangle':
      return <path d='M24 13 35 33H13z' {...common} />;
    case 'diamond':
      return <path d='M24 12 36 24 24 36 12 24z' {...common} />;
    case 'hexagon':
      return <path d='M24 13 34 19v12l-10 6-10-6V19z' {...common} />;
    case 'ring':
      return <circle cx='24' cy='24' r='10' className='rp-color-shape rp-color-ring' strokeWidth='5' />;
  }
}

export function ColorPicture({ color }: { color: PenColor }) {
  return (
    <Svg>
      <rect x='4' y='4' width='40' height='40' rx='10' style={{ fill: penColorCss(color) }} />
      <ColorShape color={color} />
    </Svg>
  );
}

function RepeatPicture() {
  return (
    <Svg>
      <path d='M38 24a14 14 0 1 1-5-10.7' fill='none' stroke='currentColor' strokeWidth='5' strokeLinecap='round' />
      <path d='M28 6h11v11z' fill='currentColor' />
    </Svg>
  );
}

function PenPicture({ down }: { down: boolean }) {
  // Pen down: an upright pencil whose tip touches a solid line. Pen up: the pencil lifted high
  // with an arrow pointing up, over a dashed line it does not draw.
  return (
    <Svg>
      {down ? (
        <>
          <path d='M4 43h40' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
          <rect x='19' y='4' width='10' height='22' rx='2' fill='currentColor' />
          <path d='M19 26h10l-5 12z' fill='currentColor' />
          <path d='M14 33l-6 4M34 33l6 4' stroke='currentColor' strokeWidth='3' strokeLinecap='round' />
        </>
      ) : (
        <>
          <path d='M4 43h40' stroke='currentColor' strokeWidth='3' strokeLinecap='round' strokeDasharray='4 5' />
          <rect x='25' y='2' width='10' height='20' rx='2' fill='currentColor' />
          <path d='M25 22h10l-5 10z' fill='currentColor' />
          <path
            d='M12 30V10M6 16l6-7 6 7'
            fill='none'
            stroke='currentColor'
            strokeWidth='4'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </>
      )}
    </Svg>
  );
}

function ForwardPicture() {
  return (
    <Svg>
      <circle cx='24' cy='40' r='5' fill='currentColor' />
      <path d='M24 34V12' stroke='currentColor' strokeWidth='5' strokeLinecap='round' />
      <path d='M14 18 24 6l10 12z' fill='currentColor' />
    </Svg>
  );
}

function TurnPicture({ direction }: { direction: 'left' | 'right' }) {
  return (
    <Svg>
      <g transform={direction === 'left' ? 'translate(48 0) scale(-1 1)' : undefined}>
        <path
          d='M12 42V26a12 12 0 0 1 12-12h10'
          fill='none'
          stroke='currentColor'
          strokeWidth='5'
          strokeLinecap='round'
        />
        <path d='M32 4l12 10-12 10z' fill='currentColor' />
      </g>
    </Svg>
  );
}

export function NewBlockPicture() {
  return (
    <Svg>
      <rect
        x='5'
        y='9'
        width='38'
        height='30'
        rx='8'
        fill='none'
        stroke='currentColor'
        strokeWidth='4'
        strokeDasharray='6 4'
      />
      <path d='M24 16v16M16 24h16' stroke='currentColor' strokeWidth='5' strokeLinecap='round' />
    </Svg>
  );
}

function ForwardSizePicture() {
  return (
    <Svg>
      <circle cx='12' cy='40' r='4' fill='currentColor' />
      <path d='M12 34V18' stroke='currentColor' strokeWidth='4' strokeLinecap='round' strokeDasharray='4 3' />
      <path d='M5 20 12 10l7 10z' fill='currentColor' />
      <rect x='25' y='14' width='18' height='22' rx='4' fill='none' stroke='currentColor' strokeWidth='4' />
      <path d='M30 22h8M30 28h8' stroke='currentColor' strokeWidth='3' strokeLinecap='round' />
    </Svg>
  );
}

function SetSizePicture() {
  return (
    <Svg>
      <rect x='6' y='10' width='36' height='28' rx='6' fill='none' stroke='currentColor' strokeWidth='4' />
      <path d='M16 20h16M16 28h16' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
    </Svg>
  );
}

function ChangeSizePicture({ delta }: { delta: number }) {
  return (
    <Svg>
      <rect x='6' y='10' width='36' height='28' rx='6' fill='none' stroke='currentColor' strokeWidth='4' />
      {delta >= 0 ? (
        <path d='M24 16v16M16 24h16' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
      ) : (
        <path d='M16 24h16' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
      )}
    </Svg>
  );
}

function ConditionGlyph({ condition }: { condition: IfCondition }) {
  switch (condition) {
    case 'rock-ahead':
      return <path d='M16 30l4-10 6-3 6 4 2 9z' fill='currentColor' />;
    case 'tile-red':
      return <rect x='17' y='17' width='14' height='14' rx='3' style={{ fill: penColorCss('red') }} />;
    case 'edge-ahead':
      return (
        <>
          <path d='M30 14v20' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
          <path
            d='M15 24h10M21 19l5 5-5 5'
            fill='none'
            stroke='currentColor'
            strokeWidth='3.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </>
      );
  }
}

function IfPicture({ condition }: { condition: IfCondition }) {
  return (
    <Svg>
      <path d='M24 4 44 24 24 44 4 24z' fill='none' stroke='currentColor' strokeWidth='4' strokeLinejoin='round' />
      <ConditionGlyph condition={condition} />
    </Svg>
  );
}

function IfElsePicture({ condition }: { condition: IfCondition }) {
  return (
    <Svg>
      <path d='M24 3 41 19 24 35 7 19z' fill='none' stroke='currentColor' strokeWidth='3.5' strokeLinejoin='round' />
      <g transform='translate(0 -4) scale(0.85) translate(4.2 3.5)'>
        <ConditionGlyph condition={condition} />
      </g>
      <path d='M14 36v7M34 36v7M14 39h20' fill='none' stroke='currentColor' strokeWidth='3.5' strokeLinecap='round' />
    </Svg>
  );
}

function RepeatUntilPicture({ condition }: { condition: UntilCondition }) {
  return (
    <Svg>
      <path d='M40 24a16 16 0 1 1-5.5-12' fill='none' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
      <path d='M29 5h10v10z' fill='currentColor' />
      {condition === 'at-flower' ? (
        <>
          <circle cx='24' cy='24' r='4.5' style={{ fill: penColorCss('orange') }} />
          <circle cx='24' cy='16' r='3' fill='currentColor' />
          <circle cx='24' cy='32' r='3' fill='currentColor' />
          <circle cx='16' cy='24' r='3' fill='currentColor' />
          <circle cx='32' cy='24' r='3' fill='currentColor' />
        </>
      ) : condition === 'rock-ahead' ? (
        <path d='M18 30l3-8 5-2 4 3 2 7z' fill='currentColor' />
      ) : (
        <>
          <path d='M30 16v16' stroke='currentColor' strokeWidth='3.5' strokeLinecap='round' />
          <path
            d='M17 24h9M23 20l4 4-4 4'
            fill='none'
            stroke='currentColor'
            strokeWidth='3'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </>
      )}
    </Svg>
  );
}

export function EventTriggerPicture() {
  return (
    <Svg>
      <path d='M27 5 11 26h12l-2 17 16-21H25z' fill='currentColor' />
    </Svg>
  );
}

/** The picture of any block. A defined block shows the picture of its name. */
export function BlockPicture({ block }: { block: BlockDraft }) {
  switch (block.kind) {
    case 'move':
      return <ArrowPicture direction={block.direction} />;
    case 'forward':
      return <ForwardPicture />;
    case 'forward-size':
      return <ForwardSizePicture />;
    case 'set-size':
      return <SetSizePicture />;
    case 'change-size':
      return <ChangeSizePicture delta={block.delta} />;
    case 'turn':
      return <TurnPicture direction={block.direction} />;
    case 'repeat':
      return <RepeatPicture />;
    case 'repeat-until':
      return <RepeatUntilPicture condition={block.condition} />;
    case 'if':
      return <IfPicture condition={block.condition} />;
    case 'if-else':
      return <IfElsePicture condition={block.condition} />;
    case 'pen-up':
      return <PenPicture down={false} />;
    case 'pen-down':
      return <PenPicture down />;
    case 'color':
      return <ColorPicture color={block.color} />;
    case 'call':
      return <Emoji id={NAME_PICTURES[block.name]} decorative className='rp-picture' />;
  }
}
