import { useState, type PointerEvent } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { useInputKind } from '../../shared/inputKind.ts';
import { useInstruction } from '../../shared/instruction.ts';
import { TapButton } from '../../shared/TapButton.tsx';
import podArt from '../../../../../assets/art/activities/pop-the-seed-pods/pod.svg';
import poppedArt from '../../../../../assets/art/activities/pop-the-seed-pods/popped.svg';
import { BOARD, LAST_POP_PAUSE_MS, type PodsLevel } from './level.ts';
import './popTheSeedPods.css';
import { strings } from './strings.ts';

/**
 * Shows what a click is on the first round: a mouse with its left button lit and pressed, or a
 * finger tapping on touch. Original art, matching the style of Two buttons.
 */
function ClickHint({ touch }: { touch: boolean }) {
  return (
    <span className='pods-click-hint' data-kind={touch ? 'touch' : 'mouse'} aria-hidden='true'>
      {touch ? (
        <svg viewBox='0 0 100 120'>
          <circle cx='50' cy='46' r='30' className='pods-hint-ring' />
          <path d='M38 110V52a12 12 0 0 1 24 0v58' className='pods-hint-body' />
          <circle cx='50' cy='48' r='8' className='pods-hint-dot' />
        </svg>
      ) : (
        <svg viewBox='0 0 100 120'>
          <path
            d='M50 6C24 6 10 26 10 52v26c0 22 18 36 40 36s40-14 40-36V52C90 26 76 6 50 6z'
            className='pods-hint-body'
          />
          <path d='M50 6C24 6 10 26 10 52v8h40z' className='pods-hint-key' />
          <path d='M50 6c26 0 40 20 40 46v8H50z' className='pods-hint-side' />
          <rect x='45' y='22' width='10' height='22' rx='5' className='pods-hint-wheel' />
          <circle cx='30' cy='38' r='8' className='pods-hint-dot' />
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
export default function PopTheSeedPodsActivity({ level, kit, round }: ActivityProps<PodsLevel>) {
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
    <div className='pods-stage'>
      <div className='pods-board' onPointerDown={missed} data-pods-left={level.pods.length - popped.size}>
        {firstRound && popped.size === 0 && <ClickHint touch={touch} />}
        {level.pods.map((pod) => {
          const isPopped = popped.has(pod.id);
          return (
            <TapButton
              key={pod.id}
              className='pods-pod'
              data-pod={pod.id}
              data-popped={isPopped}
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
