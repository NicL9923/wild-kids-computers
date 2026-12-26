import { useRef, useState, type PointerEvent } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { useDeviceInstruction } from '../../shared/instruction.ts';
import { useStillHint } from '../../shared/stillHint.ts';
import {
  ARRIVE_PAUSE_MS,
  arrived,
  FIELD,
  follow,
  lengthOf,
  pointAt,
  type Point,
  type TrailLevel,
  type Walk,
} from './level.ts';
import { strings } from './strings.ts';
import './followTheTrail.css';

/** A soft step sound every this many field units the bug walks. */
const STEP_SOUND_EVERY = 90;
/** Every this many times the pointer leaves the bug, the voice says how to carry on, as a hint. */
const LEAVES_PER_HINT = 3;

/** Where a pointer event falls on the field, in field units. */
function toField(event: PointerEvent<HTMLDivElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
    y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
  };
}

/** A left and top in percent of the field, for an element centered on a field point. */
function placeAt(point: Point, size: number) {
  return {
    left: `${String((point.x / FIELD.width) * 100)}%`,
    top: `${String((point.y / FIELD.height) * 100)}%`,
    width: `${String((size / FIELD.width) * 100)}cqw`,
  };
}

/**
 * A winding sandy path across the grass, with a bug at one end and its flower at the other. The
 * bug walks along with the pointer, or a sliding finger, while it is on the path beside the bug,
 * leaving a trail of footprints. When it leaves, the bug waits with a soft ring around it, and
 * nothing goes back. Lifting a finger to rest is not leaving. A second finger or a resting palm
 * off the path changes nothing. The round ends when the bug reaches its flower.
 *
 * Pointer moves can come faster than the screen draws, so the handlers read and write the walk and
 * the arrival in one live record, never the values of the last render.
 */
export default function FollowTheTrailActivity({ level, band, kit }: ActivityProps<TrailLevel>) {
  const [walk, setWalk] = useState<Walk>({ progress: 0, with: false });
  const [done, setDone] = useState(false);
  /** Where each pointer over the field was last. */
  const last = useRef(new Map<number, Point>());
  /** The pointer the bug is walking with. Only it can leave the bug behind. */
  const walker = useRef<number | null>(null);
  const touch = useDeviceInstruction(kit, { mouse: [strings.instruction], touch: [strings.slideInstruction] });
  const still = useStillHint(kit, band, [touch ? strings.slideInstruction : strings.instruction]);
  const leaves = useRef(0);
  const home = useRef<HTMLDivElement>(null);
  const live = useRef({ walk, done });
  const line = level.points.map((point) => `${String(point.x)},${String(point.y)}`).join(' ');
  const walked = [
    ...level.points.filter((_, index) => (level.along[index] ?? 0) <= walk.progress),
    pointAt(level, walk.progress),
  ]
    .map((point) => `${String(point.x)},${String(point.y)}`)
    .join(' ');
  const bugSize = Math.max(level.width * 1.1, 96);

  function moveTo(next: Walk): void {
    const before = live.current.walk;
    if (Math.floor(next.progress / STEP_SOUND_EVERY) > Math.floor(before.progress / STEP_SOUND_EVERY)) kit.play('tap');
    if (before.with && !next.with) {
      leaves.current += 1;
      if (leaves.current % LEAVES_PER_HINT === 0) kit.hint(touch ? strings.putOnBug : strings.findTheBug);
    }
    live.current = { walk: next, done: false };
    setWalk(next);
    if (!arrived(level, next.progress)) return;
    const end = { progress: lengthOf(level), with: true };
    live.current = { walk: end, done: true };
    setDone(true);
    setWalk(end);
    kit.feedback.correct({ at: home.current ?? undefined });
    kit.scope.setTimeout(() => kit.roundComplete({ mistakes: leaves.current }), ARRIVE_PAUSE_MS);
  }

  function moved(event: PointerEvent<HTMLDivElement>): void {
    const { walk: now, done: over } = live.current;
    if (over) return;
    const at = toField(event);
    const from = last.current.get(event.pointerId) ?? at;
    last.current.set(event.pointerId, at);
    const next = follow(level, now.progress, from, at);
    if (next.with) walker.current = event.pointerId;
    else if (now.with && walker.current !== event.pointerId) return;
    if (next.progress !== now.progress || next.with !== now.with) moveTo(next);
  }

  /** A finger that lifts is resting, not leaving the path: the bug waits, and nothing is counted. */
  function lifted(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === 'mouse') return;
    last.current.delete(event.pointerId);
    const { walk: now, done: over } = live.current;
    if (over || walker.current !== event.pointerId) return;
    walker.current = null;
    const waiting = { progress: now.progress, with: false };
    live.current = { walk: waiting, done: false };
    setWalk(waiting);
  }

  function left(event: PointerEvent<HTMLDivElement>): void {
    last.current.delete(event.pointerId);
    if (walker.current !== event.pointerId) return;
    walker.current = null;
    const { walk: now, done: over } = live.current;
    if (!over && now.with) moveTo({ progress: now.progress, with: false });
  }

  const bug = pointAt(level, walk.progress);
  const end = level.points.at(-1) ?? bug;
  return (
    <div className='trail-stage'>
      <div
        className='trail-field'
        data-traveler={level.traveler.bug}
        data-progress={Math.round(walk.progress)}
        data-with={walk.with}
        data-arrived={done}
        onPointerMove={moved}
        onPointerDown={moved}
        onPointerUp={lifted}
        onPointerCancel={lifted}
        onPointerLeave={left}
      >
        <svg className='trail-path' viewBox={`0 0 ${String(FIELD.width)} ${String(FIELD.height)}`} aria-hidden='true'>
          <polyline points={line} className='trail-edge' style={{ strokeWidth: level.width + 10 }} />
          <polyline points={line} className='trail-ground' style={{ strokeWidth: level.width }} />
          <polyline points={walked} className='trail-steps' style={{ strokeWidth: level.width * 0.2 }} />
        </svg>
        <div ref={home} className='trail-home' style={placeAt(end, bugSize)}>
          <Emoji id={level.traveler.home} decorative className='trail-picture' />
        </div>
        <div
          className='trail-bug'
          data-waiting={!walk.with && !done}
          data-still-hint={still && !done}
          data-facing={level.traveler.bug === 'bee' || level.traveler.bug === 'snail' ? 'left' : 'right'}
          style={placeAt(bug, bugSize)}
        >
          <Emoji id={level.traveler.bug} decorative className='trail-picture' />
        </div>
      </div>
    </div>
  );
}
