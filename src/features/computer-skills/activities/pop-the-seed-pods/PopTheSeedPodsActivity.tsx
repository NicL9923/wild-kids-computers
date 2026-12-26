import { useState, type PointerEvent } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { useInputKind } from '../../shared/inputKind.ts';
import { useInstruction } from '../../shared/instruction.ts';
import { useStillHint } from '../../shared/stillHint.ts';
import { TapButton } from '../../shared/TapButton.tsx';
import podArt from '../../../../../assets/art/activities/pop-the-seed-pods/pod.svg';
import poppedArt from '../../../../../assets/art/activities/pop-the-seed-pods/popped.svg';
import { BOARD, EDGE_MARGIN, EXIT_KEEP_OUT, LAST_POP_PAUSE_MS, type Pod, type PodsLevel } from './level.ts';
import './popTheSeedPods.css';
import { strings } from './strings.ts';

const HINT_WIDTH = 175;
const HINT_HEIGHT = 175;
const HINT_GAP = 16;

function overlapsKeepOut(left: number, top: number): boolean {
  return left < EXIT_KEEP_OUT.right && top < EXIT_KEEP_OUT.bottom;
}

/** Places the click guide next to the first pod without covering any pod or the exit corner. */
function hintSpot(pods: readonly Pod[]): { left: number; top: number; side: 'left' | 'right' } {
  const first = pods[0];
  if (first === undefined) return { left: 320, top: 220, side: 'left' };
  const radius = first.size / 2;
  const centeredTop = Math.min(
    Math.max(first.y - HINT_HEIGHT / 2, EDGE_MARGIN),
    BOARD.height - EDGE_MARGIN - HINT_HEIGHT,
  );
  const lowTop = Math.min(Math.max(EXIT_KEEP_OUT.bottom + 8, centeredTop), BOARD.height - EDGE_MARGIN - HINT_HEIGHT);
  const leftX = first.x - radius - HINT_GAP - HINT_WIDTH;
  const rightX = first.x + radius + HINT_GAP;
  const clearOfPods = (left: number, top: number): boolean =>
    pods.every((pod) => {
      const nearestX = Math.max(left, Math.min(pod.x, left + HINT_WIDTH));
      const nearestY = Math.max(top, Math.min(pod.y, top + HINT_HEIGHT));
      return Math.hypot(pod.x - nearestX, pod.y - nearestY) >= pod.size / 2 + 8;
    });

  const candidates: { left: number; top: number; side: 'left' | 'right' }[] = [
    { left: leftX, top: centeredTop, side: 'left' },
    { left: rightX, top: centeredTop, side: 'right' },
    { left: leftX, top: lowTop, side: 'left' },
    { left: rightX, top: lowTop, side: 'right' },
  ];
  for (const spot of candidates) {
    const inside = spot.left >= EDGE_MARGIN && spot.left + HINT_WIDTH <= BOARD.width - EDGE_MARGIN;
    if (inside && !overlapsKeepOut(spot.left, spot.top) && clearOfPods(spot.left, spot.top)) return spot;
  }
  const fallbackSide = first.x > BOARD.width / 2 ? 'left' : 'right';
  const fallbackLeft = Math.min(
    Math.max(fallbackSide === 'left' ? leftX : rightX, EDGE_MARGIN),
    BOARD.width - EDGE_MARGIN - HINT_WIDTH,
  );
  return {
    left: fallbackLeft,
    top: overlapsKeepOut(fallbackLeft, centeredTop) ? lowTop : centeredTop,
    side: fallbackSide,
  };
}

/**
 * Shows what a click is on the first round: a friendly hand pressing a mouse's left button, or a
 * hand tapping with one finger on touch. Original art sized and placed beside the first pod so a
 * 3-year-old sees the action without covering the target.
 */
function ClickHint({ touch, pods }: { touch: boolean; pods: readonly Pod[] }) {
  const spot = hintSpot(pods);
  return (
    <span
      className='pods-click-hint'
      data-kind={touch ? 'touch' : 'mouse'}
      data-side={spot.side}
      aria-hidden='true'
      style={{
        left: `${String((spot.left / BOARD.width) * 100)}%`,
        top: `${String((spot.top / BOARD.height) * 100)}%`,
        width: `${String((HINT_WIDTH / BOARD.width) * 100)}cqw`,
      }}
    >
      {touch ? (
        <svg viewBox='0 0 180 180'>
          <g className='pods-hint-ripples'>
            <circle cx='88' cy='58' r='26' className='pods-hint-ring' />
            <circle cx='88' cy='58' r='44' className='pods-hint-ring pods-hint-ring-outer' />
          </g>
          <g className='pods-hint-hand'>
            {/* Tucked fingers, thumb, palm, and raised pointer finger */}
            <path
              d='M56 168V122c0-18 8-30 20-32V60a12 12 0 0 1 24 0v32h5a11 11 0 0 1 11 11v4h4a11 11 0 0 1 11 11v4h3a10 10 0 0 1 10 10v16c0 16-9 26-22 28H64c-5-2-8-5-8-8z'
              className='pods-hint-skin'
            />
            <path d='M56 130c-10-2-18-10-18-21 0-10 8-17 18-15l12 12v24z' className='pods-hint-skin' />
            <rect x='78' y='52' width='20' height='16' rx='8' className='pods-hint-nail' />
            <line x1='100' y1='96' x2='100' y2='122' className='pods-hint-crease' />
            <line x1='116' y1='104' x2='116' y2='126' className='pods-hint-crease' />
            <line x1='131' y1='114' x2='131' y2='132' className='pods-hint-crease' />
          </g>
          <circle cx='88' cy='58' r='9' className='pods-hint-dot' />
        </svg>
      ) : (
        <svg viewBox='0 0 180 180'>
          {/* Mouse body, slightly angled down and forward */}
          <path
            d='M90 38c-30 0-48 22-48 54v28c0 28 20 46 48 46s48-18 48-46V92c0-32-18-54-48-54z'
            className='pods-hint-body'
          />
          <path d='M90 38c-30 0-48 22-48 54v10h48z' className='pods-hint-key' />
          <path d='M90 38c30 0 48 22 48 54v10H90z' className='pods-hint-side' />
          <rect x='84' y='56' width='12' height='26' rx='6' className='pods-hint-wheel' />
          {/* Click spark arcs above the left mouse button */}
          <g className='pods-hint-ripples'>
            <path d='M36 44 L22 34' className='pods-hint-spark' />
            <path d='M50 28 L44 12' className='pods-hint-spark' />
            <path d='M72 22 L72 6' className='pods-hint-spark' />
          </g>
          {/* Friendly hand reaching down onto the left button */}
          <g className='pods-hint-hand'>
            <path
              d='M56 76a12 12 0 0 1 24 0v30c8 2 14 7 18 14 5-1 11 2 13 8 6 1 11 6 11 13v20c0 14-12 20-28 20H72c-16 0-26-10-28-24l-2-28c-1-11 6-18 14-18z'
              className='pods-hint-skin'
            />
            <rect x='59' y='67' width='18' height='14' rx='7' className='pods-hint-nail' />
            <line x1='80' y1='106' x2='80' y2='132' className='pods-hint-crease' />
            <line x1='98' y1='118' x2='98' y2='138' className='pods-hint-crease' />
            <line x1='111' y1='128' x2='111' y2='144' className='pods-hint-crease' />
          </g>
        </svg>
      )}
    </span>
  );
}

/**
 * Large pods that stay still on a calm board. A click or a tap on a pod pops it. Any mouse button
 * counts on a pod, going down, so beginners are forgiven a trackpad two-finger press or a wobble.
 * One on empty ground shows a soft ring where the click landed, with no sound, and counts toward
 * easing the level. On the first round a small picture shows what a click or tap is.
 */
export default function PopTheSeedPodsActivity({ level, band, kit, round }: ActivityProps<PodsLevel>) {
  const [popped, setPopped] = useState<ReadonlySet<string>>(new Set());
  const { touch } = useInputKind();
  const [startedByTouch] = useState(touch);
  const firstRound = round === 0;
  const words = touch
    ? [strings.tapInstruction]
    : firstRound
      ? [strings.instruction, strings.clickHow]
      : [strings.instruction];
  const about = firstRound ? (startedByTouch ? 'first-touch' : 'first-mouse') : startedByTouch ? 'round' : null;
  useInstruction(kit, about, words, words.slice(0, 1));
  const still = useStillHint(kit, band, words.slice(0, 1));
  const firstLeftPodId = level.pods.find((pod) => !popped.has(pod.id))?.id ?? null;

  function pop(id: string, element: HTMLElement): void {
    if (popped.has(id)) return;
    const next = new Set(popped).add(id);
    setPopped(next);
    kit.play('pop');
    kit.feedback.correct({ at: element, silent: true });
    if (next.size === level.pods.length) kit.scope.setTimeout(() => kit.roundComplete(), LAST_POP_PAUSE_MS);
  }

  function missed(event: PointerEvent<HTMLDivElement>): void {
    // Only a press on the ground itself; a press on a pod is that pod's click.
    if (event.target !== event.currentTarget) return;
    kit.feedback.wrong({ at: { x: event.clientX, y: event.clientY }, silent: true });
  }

  return (
    <div className='pods-stage' data-resting={popped.size === level.pods.length}>
      <div className='pods-board' onPointerDown={missed} data-pods-left={level.pods.length - popped.size}>
        {firstRound && popped.size === 0 && <ClickHint touch={touch} pods={level.pods} />}
        {level.pods.map((pod) => {
          const isPopped = popped.has(pod.id);
          return (
            <TapButton
              key={pod.id}
              className='pods-pod'
              data-pod={pod.id}
              data-popped={isPopped}
              data-still-hint={still && pod.id === firstLeftPodId}
              disabled={isPopped}
              aria-label={t(strings.pod)}
              anyMouseDown
              style={{
                left: `${String((pod.x / BOARD.width) * 100)}%`,
                top: `${String((pod.y / BOARD.height) * 100)}%`,
                width: `${String((pod.size / BOARD.width) * 100)}cqw`,
              }}
              onTap={(element) => pop(pod.id, element)}
            >
              <img src={isPopped ? poppedArt : podArt} alt='' draggable={false} />
            </TapButton>
          );
        })}
      </div>
    </div>
  );
}
