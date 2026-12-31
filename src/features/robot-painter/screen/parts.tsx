import type { ComponentProps, ReactNode } from 'react';
import freeDrawArt from '../../../../assets/art/activities/robot-painter/free-draw.svg';
import { useCarry } from '../../../activityShell/carry/useCarry.ts';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { emojiUrl } from '../../../registry/emoji.ts';
import { ArrowPicture, BlockPicture, ColorPicture, penColorCss } from '../blocks/BlockPicture.tsx';
import { blockSpeech } from '../blocks/speech.ts';
import type { Canvas, Point, Segment } from '../engine/geometry.ts';
import type { Block, BlockDraft, MoveDirection, PenColor } from '../engine/program.ts';
import type { Puzzle } from '../engine/puzzle.ts';
import { strings } from '../strings.ts';

/** The controls the robot painter screens share: the arrow pad, the plan strip, and labelled buttons. */

type SpeechKit = Pick<ActivityKit<unknown>, 'speakLabel'>;

/** A button that shows a picture, says its name on hover and focus, and shows the word from band-6-8 up. */
export function ControlButton({
  kit,
  speech,
  picture,
  showLabel = true,
  className,
  ...props
}: {
  kit: SpeechKit;
  speech: readonly SpokenHandle[];
  picture: ReactNode;
  showLabel?: boolean;
} & Omit<ComponentProps<'button'>, 'type' | 'aria-label' | 'children'>) {
  const say = () => void kit.speakLabel(speech);
  const label = speech.map((handle) => t(handle)).join(' ');
  return (
    <button
      type='button'
      className={['wk-button', 'rp-control', className].filter(Boolean).join(' ')}
      aria-label={label}
      onPointerEnter={say}
      onFocus={say}
      {...props}
    >
      {picture}
      {showLabel && (
        <span className='wk-reading-text rp-control-label' aria-hidden='true'>
          {label}
        </span>
      )}
    </button>
  );
}

const PAD_PLACES: Readonly<Record<MoveDirection, string>> = {
  up: 'rp-pad-up',
  left: 'rp-pad-left',
  right: 'rp-pad-right',
  down: 'rp-pad-down',
};

/**
 * Four big arrows in a cross, with an optional control in the middle such as go. An arrow the
 * puzzle does not offer leaves its place empty, so the others never move.
 */
export function ArrowPad({
  kit,
  directions,
  onArrow,
  center,
  disabled,
}: {
  kit: SpeechKit;
  directions: readonly MoveDirection[];
  onArrow: (direction: MoveDirection) => void;
  center?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <fieldset className='rp-pad' aria-label={t(strings.arrows)}>
      {directions.map((direction) => (
        <ControlButton
          key={direction}
          kit={kit}
          speech={[strings[direction]]}
          showLabel={false}
          picture={<ArrowPicture direction={direction} />}
          className={`rp-pad-arrow ${PAD_PLACES[direction]}`}
          data-arrow={direction}
          disabled={disabled}
          onClick={() => onArrow(direction)}
        />
      ))}
      {center !== undefined && <div className='rp-pad-center'>{center}</div>}
    </fieldset>
  );
}

/** Pen color swatches, each with its own shape. */
export function ColorChoices({
  kit,
  colors,
  current,
  onColor,
  disabled,
}: {
  kit: SpeechKit;
  colors: readonly PenColor[];
  current: PenColor;
  onColor: (color: PenColor) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className='rp-colors' aria-label={t(strings.pens)}>
      {colors.map((color) => {
        const draft: BlockDraft = { kind: 'color', color };
        return (
          <ControlButton
            key={color}
            kit={kit}
            speech={blockSpeech(draft)}
            showLabel={false}
            picture={<ColorPicture color={color} />}
            className='rp-color'
            data-color={color}
            aria-pressed={current === color}
            disabled={disabled}
            onClick={() => onColor(color)}
          />
        );
      })}
    </fieldset>
  );
}

/**
 * The youngest children's plan: a row of places, one per block the puzzle allows. A placed arrow
 * comes out again when the child presses it.
 */
export function PlanStrip({
  kit,
  blocks,
  places,
  activeId,
  onRemove,
  readOnly = false,
  disabled,
}: {
  kit: SpeechKit;
  blocks: readonly Block[];
  places: number;
  activeId: string | null;
  onRemove: (id: string) => void;
  readOnly?: boolean;
  disabled?: boolean;
}) {
  return (
    <ol className='rp-plan' aria-label={t(strings.program)} data-list='main'>
      {Array.from({ length: Math.max(places, blocks.length) }, (_, index) => {
        const block = blocks[index];
        return (
          <li key={block?.id ?? `empty-${String(index)}`} className='rp-plan-place'>
            {block === undefined ? (
              <span className='rp-plan-empty' />
            ) : (
              <ControlButton
                kit={kit}
                speech={readOnly ? blockSpeech(block) : [...blockSpeech(block), strings.takeOut]}
                showLabel={false}
                picture={<BlockPicture block={block} />}
                className='rp-plan-block'
                data-block-id={block.id}
                data-running={activeId === block.id}
                disabled={disabled}
                onClick={() => {
                  if (readOnly) void kit.speakLabel(blockSpeech(block));
                  else onRemove(block.id);
                }}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Scrambled arrow strip for the youngest band: every given arrow is placed and can be swapped
 * into another slot by click-to-place, drag, or keyboard via `useCarry`.
 */
export function OrderPlanStrip({
  kit,
  blocks,
  activeId,
  disabled,
  onSwap,
}: {
  kit: Pick<ActivityKit<unknown>, 'scope' | 'play' | 'speak' | 'speakLabel'>;
  blocks: readonly Block[];
  activeId: string | null;
  disabled?: boolean;
  onSwap: (fromIndex: number, toIndex: number) => void;
}) {
  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: (item, target) => !disabled && item !== target,
    onDrop: (item, target) => {
      const fromIndex = Number(item);
      const toIndex = Number(target);
      if (Number.isInteger(fromIndex) && Number.isInteger(toIndex) && fromIndex !== toIndex) {
        kit.play('snap');
        onSwap(fromIndex, toIndex);
      }
    },
  });
  return (
    <ol className='rp-plan' aria-label={t(strings.program)} data-list='main'>
      {blocks.map((block, index) => {
        const key = String(index);
        const speech = blockSpeech(block);
        const label = speech.map((handle) => t(handle)).join(' ');
        const say = () => void kit.speakLabel(speech);
        const itemProps = carry.item(key);
        const targetProps = carry.target(key);
        return (
          <li key={block.id} className='rp-plan-place' {...targetProps} data-order-slot={key}>
            <button
              type='button'
              className='wk-button rp-control rp-plan-block'
              aria-label={label}
              data-block-id={block.id}
              data-running={activeId === block.id}
              disabled={disabled}
              onPointerEnter={say}
              onFocus={say}
              {...itemProps}
            >
              <BlockPicture block={block} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** Compact SVG drawing preview used for two-drawing prediction choices. */
export function DrawingPreview({
  canvas,
  segments,
  start,
  className,
}: {
  canvas: Canvas;
  segments: readonly Segment[];
  start: Point;
  className?: string;
}) {
  const pad = Math.max(0.8, canvas.width / 8);
  const stroke = Math.max(0.24, canvas.width / 28);
  const viewBox = `${String(-pad)} ${String(-pad)} ${String(canvas.width + pad * 2)} ${String(canvas.height + pad * 2)}`;
  return (
    <svg
      className={className}
      viewBox={viewBox}
      preserveAspectRatio='xMidYMid meet'
      aria-hidden='true'
      focusable='false'
    >
      <rect className='rp-next-thumb-sheet' x={0} y={0} width={canvas.width} height={canvas.height} rx={pad * 0.4} />
      <circle cx={start.x} cy={start.y} r={stroke * 1.1} className='rp-preview-start' />
      {segments.map((segment, index) => (
        <line
          key={index}
          x1={segment.from.x}
          y1={segment.from.y}
          x2={segment.to.x}
          y2={segment.to.y}
          stroke={penColorCss(segment.color)}
          strokeWidth={stroke}
          strokeLinecap='round'
        />
      ))}
    </svg>
  );
}

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg className='rp-picture' viewBox='0 0 48 48' aria-hidden='true' focusable='false'>
      {children}
    </svg>
  );
}

export function GoPicture() {
  return (
    <Svg>
      <path d='M14 8v32l28-16z' fill='currentColor' stroke='currentColor' strokeWidth='3' strokeLinejoin='round' />
    </Svg>
  );
}

export function StopPicture() {
  return (
    <Svg>
      <rect x='11' y='11' width='26' height='26' rx='4' fill='currentColor' />
    </Svg>
  );
}

export function StepPicture() {
  return (
    <Svg>
      <path d='M8 10v28l20-14z' fill='currentColor' />
      <rect x='32' y='10' width='7' height='28' rx='2' fill='currentColor' />
    </Svg>
  );
}

/** The robot's way home: a curved arrow back to a dot. */
export function ToStartPicture() {
  return (
    <Svg>
      <circle cx='12' cy='36' r='6' fill='currentColor' />
      <path
        d='M40 36V22a10 10 0 0 0-10-10H18'
        fill='none'
        stroke='currentColor'
        strokeWidth='5'
        strokeLinecap='round'
      />
      <path d='M20 3 9 12l11 9z' fill='currentColor' />
    </Svg>
  );
}

/** A clean sheet with a sweep across it. */
export function StartOverPicture() {
  return (
    <Svg>
      <rect x='8' y='6' width='28' height='36' rx='4' fill='none' stroke='currentColor' strokeWidth='4' />
      <path d='M30 44 44 30M36 44l8-8' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
    </Svg>
  );
}

/** Small forward chevron shown beside a thumbnail so the button reads as "go on to this". */
function ForwardChevron() {
  return (
    <svg className='rp-next-chevron' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
      <path
        d='M8 4l8 8-8 8'
        fill='none'
        stroke='currentColor'
        strokeWidth='4'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

/** A compact SVG drawing of a puzzle's target picture and finish flower. */
export function PuzzleThumb({ puzzle, className }: { puzzle: Puzzle; className?: string }) {
  const { canvas, target, finish, goal } = puzzle;
  const pad = Math.max(0.6, canvas.width / 8);
  const stroke = Math.max(0.24, canvas.width / 22);
  const viewBox = `${String(-pad)} ${String(-pad)} ${String(canvas.width + pad * 2)} ${String(canvas.height + pad * 2)}`;
  const flower = Math.max(0.9, canvas.width / 7);
  const showFinish = goal.kind === 'reach' || goal.end !== null;
  return (
    <svg className={className} viewBox={viewBox} preserveAspectRatio='xMidYMid meet' focusable='false'>
      <rect className='rp-next-thumb-sheet' x={0} y={0} width={canvas.width} height={canvas.height} rx={pad * 0.4} />
      {target.map((segment, index) => (
        <line
          key={index}
          x1={segment.from.x}
          y1={segment.from.y}
          x2={segment.to.x}
          y2={segment.to.y}
          stroke={penColorCss(segment.color)}
          strokeWidth={stroke}
          strokeLinecap='round'
        />
      ))}
      {showFinish && (
        <image
          href={emojiUrl('sunflower')}
          x={finish.x - flower / 2}
          y={finish.y - flower / 2}
          width={flower}
          height={flower}
        />
      )}
    </svg>
  );
}

/**
 * Picture for the "next" choice after solving a puzzle. Shows the next puzzle's drawing with a
 * small arrow so it never looks like a movement arrow, or the robot drawing picture after the
 * last puzzle.
 */
export function NextPicture({
  puzzle,
  freeDraw = false,
}: {
  puzzle?: Puzzle | null | undefined;
  freeDraw?: boolean | undefined;
}) {
  if (freeDraw || puzzle === null) {
    return (
      <span className='rp-next-preview' aria-hidden='true'>
        <img className='rp-next-free-art' src={freeDrawArt} alt='' />
        <ForwardChevron />
      </span>
    );
  }
  if (puzzle === undefined) {
    return <InterfaceIcon name='page-next' />;
  }
  return (
    <span className='rp-next-preview' aria-hidden='true'>
      <PuzzleThumb puzzle={puzzle} className='rp-next-thumb' />
      <ForwardChevron />
    </span>
  );
}

export function UndoPicture() {
  return <InterfaceIcon name='undo' />;
}

export function StayPicture() {
  return <InterfaceIcon name='play-again' />;
}
