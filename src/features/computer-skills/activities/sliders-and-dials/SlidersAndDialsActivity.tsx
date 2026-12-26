import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useCarry, type Point } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { colors, feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { ALL_MATCHED_MS, type Control, type DialsLevel } from './level.ts';
import './slidersAndDials.css';
import { strings } from './strings.ts';

/** Drops away from the flag on one control before its flag grows bigger. */
const MISSES_BEFORE_HELP = 2;

const STEP_KEYS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };

/**
 * Sliders and dials, each with a flag. A child drags a knob, or clicks it to pick it up, moves the
 * pointer, and clicks to put it down. A focused knob also moves with the arrow keys. Putting a
 * control down at its flag gives a check mark; elsewhere, a quiet ring. After two misses on one
 * control its flag grows and a faint knob shows the spot.
 *
 * Moves and keys can come faster than the screen draws, so the handlers read and write the
 * values, the misses, and whether all are matched in one live record, never the last render's.
 */
export default function SlidersAndDialsActivity({ level, kit }: ActivityProps<DialsLevel>) {
  const [values, setValues] = useState<Readonly<Record<string, number>>>(() =>
    Object.fromEntries(level.controls.map((control) => [control.id, control.start])),
  );
  const [misses, setMisses] = useState<Readonly<Record<string, number>>>({});
  const [finished, setFinished] = useState(false);
  const live = useRef({ values, misses, finished });

  function change(control: Control, value: number): void {
    if (live.current.finished) return;
    const next = { ...live.current.values, [control.id]: value };
    live.current = { ...live.current, values: next };
    setValues(next);
  }

  /** The control was put down at `value`, by the pointer or the keyboard. */
  function settle(control: Control, value: number, at: HTMLElement | null): void {
    if (live.current.finished) return;
    change(control, value);
    const next = live.current.values;
    if (value !== control.target) {
      kit.feedback.wrong({ at: at ?? undefined, silent: true });
      const count = (live.current.misses[control.id] ?? 0) + 1;
      const missed = { ...live.current.misses, [control.id]: count };
      live.current = { ...live.current, misses: missed };
      setMisses(missed);
      if (count === MISSES_BEFORE_HELP) kit.hint(strings.lookForFlag);
      return;
    }
    const all = level.controls.every((item) => next[item.id] === item.target);
    kit.feedback.correct({ at: at ?? undefined, ...(all ? { say: feedback.thatsIt } : {}) });
    if (!all) return;
    live.current = { ...live.current, finished: true };
    setFinished(true);
    kit.scope.setTimeout(() => kit.roundComplete(), ALL_MATCHED_MS);
  }

  const sliders = level.controls.filter((control) => control.kind === 'slider');
  const dials = level.controls.filter((control) => control.kind === 'dial');
  const props = (control: Control) => ({
    control,
    kit,
    value: values[control.id] ?? control.start,
    current: () => live.current.values[control.id] ?? control.start,
    helped: (misses[control.id] ?? 0) >= MISSES_BEFORE_HELP,
    locked: finished,
    onChange: (value: number) => change(control, value),
    onSettle: (value: number, at: HTMLElement | null) => settle(control, value, at),
  });

  return (
    <div className='dials-stage' data-finished={finished}>
      {sliders.length > 0 && (
        <div className='dials-sliders'>
          {sliders.map((control) => (
            <Slider key={control.id} {...props(control)} />
          ))}
        </div>
      )}
      {dials.length > 0 && (
        <div className='dials-dials'>
          {dials.map((control) => (
            <Dial key={control.id} {...props(control)} />
          ))}
        </div>
      )}
    </div>
  );
}

interface ControlProps {
  readonly control: Control;
  readonly kit: ActivityKit;
  readonly value: number;
  /** The newest value, which a key or move that lands before the next render reads. */
  readonly current: () => number;
  readonly helped: boolean;
  readonly locked: boolean;
  readonly onChange: (value: number) => void;
  readonly onSettle: (value: number, at: HTMLElement | null) => void;
}

/**
 * The knob's move: useCarry along x over `track`, plus arrow keys on the focused knob when it is
 * not picked up, which move one stop and count only when they reach the flag.
 */
function useKnob(
  { control, kit, current, locked, onChange, onSettle }: ControlProps,
  valueAt?: (point: Point, track: DOMRect) => number,
) {
  const track = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLButtonElement | null>(null);
  const max = control.stops - 1;
  const carry = useCarry<string>(kit, {
    kind: 'axis',
    axis: 'x',
    track,
    min: 0,
    max,
    step: 1,
    value: current,
    valueAt,
    onChange: (_id, next) => {
      if (!locked) onChange(next);
    },
    onDrop: (_id, next) => {
      if (!locked) onSettle(next, knob.current);
    },
  });
  const item = carry.item(control.id);
  const button = {
    ...item,
    ref: (element: HTMLButtonElement | null) => {
      knob.current = element;
      item.ref(element);
    },
    disabled: locked,
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      item.onKeyDown(event);
      const delta = STEP_KEYS[event.key];
      if (event.defaultPrevented || carry.carried !== null || delta === undefined) return;
      event.preventDefault();
      const next = Math.min(max, Math.max(0, current() + delta));
      onChange(next);
      if (next === control.target) onSettle(next, event.currentTarget);
    },
  };
  return { track, button, carried: carry.carried !== null };
}

/** A visually hidden name for the knob: its kind and color, then its value. */
function KnobName({ control, value, kind }: { control: Control; value: number; kind: string }) {
  return (
    <>
      <span id={`${control.id}-name`} className='wk-visually-hidden'>
        {kind} {t(colors[control.color])}
      </span>
      <span id={`${control.id}-value`} className='wk-visually-hidden'>
        {t(numberHandle(value + 1))}
      </span>
    </>
  );
}

const percent = (value: number, max: number) => `${String((value / max) * 100)}%`;

function Flag(): ReactNode {
  return (
    <svg viewBox='0 0 40 56' className='dials-flag-art' aria-hidden='true'>
      <path d='M6 4 V54' className='dials-flag-pole' />
      <path d='M8 6 H36 L28 16 L36 26 H8 Z' className='dials-flag-cloth' />
    </svg>
  );
}

function Check(): ReactNode {
  return (
    <svg viewBox='0 0 24 24' className='dials-check' aria-hidden='true'>
      <path d='M5 12.5 L10 17.5 L19 7' />
    </svg>
  );
}

/** A rising sun above a hill: sliding the knob lifts the sun to meet the dashed target ring. */
function SunScene({ value, target, max, matched }: { value: number; target: number; max: number; matched: boolean }) {
  const frac = max <= 0 ? 0 : value / max;
  const targetFrac = max <= 0 ? 0 : target / max;
  const sunY = 58 - frac * 38;
  const targetY = 58 - targetFrac * 38;
  const rayOpacity = 0.25 + frac * 0.75;
  return (
    <svg className='dials-scene dials-sun-scene' viewBox='0 0 220 72' aria-hidden='true' data-matched={matched}>
      <rect
        className='dials-sun-sky'
        x='2'
        y='2'
        width='216'
        height='68'
        rx='14'
        style={{ fillOpacity: 0.28 + frac * 0.72 }}
      />
      <circle className='dials-sun-target' cx='110' cy={targetY} r='13' />
      <g transform={`translate(110 ${String(sunY)})`}>
        <g className='dials-sun-rays' style={{ opacity: rayOpacity }}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <line key={angle} x1={0} y1={-15} x2={0} y2={-20 - frac * 3} transform={`rotate(${String(angle)})`} />
          ))}
        </g>
        <circle className='dials-sun-disc' r='11' />
      </g>
      <path className='dials-sun-hill' d='M2 54 Q110 38 218 54 V56 A14 14 0 0 1 204 70 H16 A14 14 0 0 1 2 56 Z' />
      <rect className='dials-scene-frame' x='2' y='2' width='216' height='68' rx='14' />
    </svg>
  );
}

const LAMP_RAY_ANGLES = [-70, -35, 0, 35, 70] as const;
const lampRayEnd = (amount: number) => 22 + amount * 14;

/** A lamp bulb whose rays grow as the dial turns up, matched against dashed target rays. */
function LampScene({ value, target, max, matched }: { value: number; target: number; max: number; matched: boolean }) {
  const frac = max <= 0 ? 0 : value / max;
  const targetFrac = max <= 0 ? 0 : target / max;
  return (
    <svg className='dials-scene dials-lamp-scene' viewBox='0 0 96 76' aria-hidden='true' data-matched={matched}>
      <g transform='translate(48 38)'>
        {LAMP_RAY_ANGLES.map((angle) => (
          <line
            key={`t-${String(angle)}`}
            className='dials-lamp-target-ray'
            x1={0}
            y1={-19}
            x2={0}
            y2={-lampRayEnd(targetFrac)}
            transform={`rotate(${String(angle)})`}
          />
        ))}
        {frac > 0 &&
          LAMP_RAY_ANGLES.map((angle) => (
            <line
              key={`r-${String(angle)}`}
              className='dials-lamp-ray'
              x1={0}
              y1={-19}
              x2={0}
              y2={-lampRayEnd(frac)}
              transform={`rotate(${String(angle)})`}
            />
          ))}
        <circle className='dials-lamp-glow' r={12 + frac * 14} style={{ fillOpacity: frac * 0.45 }} />
        <path
          className='dials-lamp-bulb'
          d='M-12 -2 A13 13 0 1 1 12 -2 C12 5 7 9 7 15 H-7 C-7 9 -12 5 -12 -2 Z'
          style={{ fillOpacity: 0.15 + frac * 0.85 }}
        />
        <path className='dials-lamp-outline' d='M-12 -2 A13 13 0 1 1 12 -2 C12 5 7 9 7 15 H-7 C-7 9 -12 5 -12 -2 Z' />
        <rect className='dials-lamp-base' x='-7' y='16' width='14' height='10' rx='3' />
        <line className='dials-lamp-thread' x1='-6' y1='21' x2='6' y2='21' />
      </g>
    </svg>
  );
}

function Slider(props: ControlProps) {
  const { control, value, helped } = props;
  const { track, button, carried } = useKnob(props);
  const max = control.stops - 1;
  const matched = value === control.target;
  return (
    <div
      className='dials-control dials-slider'
      data-control={control.id}
      data-kind='slider'
      data-value={value}
      data-matched={matched}
      data-helped={helped}
      data-color={control.color}
    >
      <SunScene value={value} target={control.target} max={max} matched={matched} />
      <div ref={track} className='dials-track'>
        {Array.from({ length: control.stops }, (_, stop) => (
          <span key={stop} className='dials-tick' style={{ left: percent(stop, max) }} />
        ))}
        <span className='dials-flag' style={{ left: percent(control.target, max) }}>
          <Flag />
        </span>
        {helped && !matched && <span className='dials-ghost' style={{ left: percent(control.target, max) }} />}
        <button
          type='button'
          className='dials-knob'
          data-carried-now={carried}
          aria-labelledby={`${control.id}-name`}
          aria-describedby={`${control.id}-value`}
          {...button}
          style={{ ...button.style, left: percent(value, max) }}
        >
          {matched && <Check />}
        </button>
      </div>
      <KnobName control={control} value={value} kind={t(strings.slider)} />
    </div>
  );
}

/** The dial picture's viewBox dimensions, and the center and radii inside it. */
const DIAL_VIEW = { width: 200, height: 118 } as const;
const DIAL = { cx: 100, cy: 104, arm: 74, ticksIn: 82, ticksOut: 94 } as const;

/** The dial points left at 0 and right at the last stop, through straight up. */
function dialPoint(value: number, max: number, radius: number): Point {
  const angle = Math.PI * (1 - value / max);
  return { x: DIAL.cx + radius * Math.cos(angle), y: DIAL.cy - radius * Math.sin(angle) };
}

/** Maps a pointer point on the dial face to its un-snapped angular stop in [0, max]. */
function dialValueAt(point: Point, rect: DOMRect, max: number): number {
  if (rect.width <= 0 || rect.height <= 0 || max <= 0) return 0;
  // Match SVG preserveAspectRatio="xMidYMid meet" for the dial viewBox.
  const scale = Math.min(rect.width / DIAL_VIEW.width, rect.height / DIAL_VIEW.height);
  const offsetX = (rect.width - DIAL_VIEW.width * scale) / 2;
  const offsetY = (rect.height - DIAL_VIEW.height * scale) / 2;
  const hubX = rect.left + offsetX + DIAL.cx * scale;
  const hubY = rect.top + offsetY + DIAL.cy * scale;
  const dx = point.x - hubX;
  const dy = hubY - point.y;
  // Below the hub, clamp to the nearer end instead of wrapping atan2 across -PI/+PI.
  if (dy < 0) return dx < 0 ? 0 : max;
  return (1 - Math.atan2(dy, dx) / Math.PI) * max;
}

function Dial(props: ControlProps) {
  const { control, value, helped } = props;
  const max = control.stops - 1;
  const { track, button, carried } = useKnob(props, (point, rect) => dialValueAt(point, rect, max));
  const matched = value === control.target;
  const tip = dialPoint(value, max, DIAL.arm);
  const flag = dialPoint(control.target, max, DIAL.ticksOut + 4);
  return (
    <div
      className='dials-control dials-dial'
      data-control={control.id}
      data-kind='dial'
      data-value={value}
      data-matched={matched}
      data-helped={helped}
      data-color={control.color}
    >
      <LampScene value={value} target={control.target} max={max} matched={matched} />
      <div ref={track} className='dials-face'>
        <svg viewBox='0 0 200 118' className='dials-face-art' aria-hidden='true'>
          <path
            className='dials-arc'
            d={`M${String(DIAL.cx - 96)} ${String(DIAL.cy)} A96 96 0 0 1 ${String(DIAL.cx + 96)} ${String(DIAL.cy)} Z`}
          />
          {Array.from({ length: control.stops }, (_, stop) => {
            const inner = dialPoint(stop, max, DIAL.ticksIn);
            const outer = dialPoint(stop, max, DIAL.ticksOut);
            return (
              <line
                key={stop}
                className='dials-dial-tick'
                data-flag={stop === control.target}
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
              />
            );
          })}
          {helped && !matched && (
            <line
              className='dials-ghost-arm'
              x1={DIAL.cx}
              y1={DIAL.cy}
              x2={dialPoint(control.target, max, DIAL.arm).x}
              y2={dialPoint(control.target, max, DIAL.arm).y}
            />
          )}
          <line className='dials-arm' x1={DIAL.cx} y1={DIAL.cy} x2={tip.x} y2={tip.y} />
          <circle className='dials-hub' cx={DIAL.cx} cy={DIAL.cy} r={12} />
          <circle className='dials-tip' cx={tip.x} cy={tip.y} r={matched ? 11 : 8} />
        </svg>
        <span
          className='dials-flag dials-dial-flag'
          style={{ left: `${String((flag.x / 200) * 100)}%`, top: `${String((flag.y / 118) * 100)}%` }}
        >
          <Flag />
        </span>
        <button
          type='button'
          className='dials-dial-button'
          data-carried-now={carried}
          aria-labelledby={`${control.id}-name`}
          aria-describedby={`${control.id}-value`}
          {...button}
        >
          {matched && <Check />}
        </button>
      </div>
      <KnobName control={control} value={value} kind={t(strings.dial)} />
    </div>
  );
}
