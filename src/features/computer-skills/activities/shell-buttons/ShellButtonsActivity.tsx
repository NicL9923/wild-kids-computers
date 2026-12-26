import { useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { InterfaceIcon } from '../../../../components/ui/InterfaceIcon.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { strings as controls } from '../../../../core/strings/shared/controls.ts';
import { useInputKind } from '../../shared/inputKind.ts';
import { useInstruction } from '../../shared/instruction.ts';
import { useStillHint } from '../../shared/stillHint.ts';
import { BUTTON_STEPS, EXIT_PAUSE_MS, STEP_PAUSE_MS, type ButtonStep, type ShellButtonsLevel } from './level.ts';
import { strings } from './strings.ts';
import './shellButtons.css';

type ToyButtonId = 'exit' | 'replay' | 'sound' | 'next';

function promptFor(step: ButtonStep, touch: boolean): SpokenHandle {
  switch (step) {
    case 'replay':
      return touch ? strings.promptReplayTouch : strings.instruction;
    case 'sound-off':
      return strings.promptSoundOff;
    case 'sound-on':
      return strings.promptSoundOn;
    case 'next':
      return strings.promptNext;
    case 'exit':
      return touch ? strings.promptExitTouch : strings.promptExit;
  }
}

function targetButtonFor(step: ButtonStep): ToyButtonId {
  switch (step) {
    case 'replay':
      return 'replay';
    case 'sound-off':
    case 'sound-on':
      return 'sound';
    case 'next':
      return 'next';
    case 'exit':
      return 'exit';
  }
}

function nameOfButton(button: ToyButtonId): SpokenHandle {
  switch (button) {
    case 'exit':
      return controls.goBack;
    case 'replay':
      return controls.replay;
    case 'sound':
      return controls.soundOff;
    case 'next':
      return strings.nextPage;
  }
}

/**
 * A framed pretend game inside the real activity screen with the four common buttons around it:
 * door (go back), replay (hear it again), speaker (sound off/on), and arrow (next page). Pressing
 * any button performs its pretend job and says its name.
 */
export default function ShellButtonsActivity({ level, band, kit }: ActivityProps<ShellButtonsLevel>) {
  const { touch } = useInputKind();
  const [stepIndex, setStepIndex] = useState(0);
  const [pretendMuted, setPretendMuted] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [wrongCount, setWrongCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const live = useRef({ stepIndex: 0, pretendMuted: false, busy: false, wrongCount: 0 });
  const step = BUTTON_STEPS[stepIndex] ?? 'exit';
  const prompt = promptFor(step, touch);
  const targetId = targetButtonFor(step);

  useInstruction(kit, `${String(stepIndex)}-${step}`, [prompt]);
  const still = useStillHint(kit, band, [prompt], `${String(stepIndex)}-${step}`);
  const glowId = !busy && (still || wrongCount >= level.wrongBeforeHint) ? targetId : null;

  function doPretendEffect(button: ToyButtonId): boolean {
    let nextMuted = live.current.pretendMuted;
    if (button === 'replay') {
      setReplaying(true);
      kit.play('sparkle');
      kit.scope.setTimeout(() => setReplaying(false), 500);
    } else if (button === 'sound') {
      nextMuted = !live.current.pretendMuted;
      live.current = { ...live.current, pretendMuted: nextMuted };
      setPretendMuted(nextMuted);
      kit.play('tap');
    } else if (button === 'next') {
      setPageIndex((current) => (current + 1) % 2);
      kit.play('whoosh');
    } else {
      kit.play('open');
    }
    return nextMuted;
  }

  function press(button: ToyButtonId, element: HTMLButtonElement): void {
    if (live.current.busy) return;
    const currentStep = BUTTON_STEPS[live.current.stepIndex];
    if (currentStep === undefined) return;
    const wasRight =
      (currentStep === 'replay' && button === 'replay') ||
      (currentStep === 'sound-off' && button === 'sound' && !live.current.pretendMuted) ||
      (currentStep === 'sound-on' && button === 'sound' && live.current.pretendMuted) ||
      (currentStep === 'next' && button === 'next') ||
      (currentStep === 'exit' && button === 'exit');

    if (!wasRight) {
      const nextWrong = live.current.wrongCount + 1;
      live.current = { ...live.current, wrongCount: nextWrong };
      setWrongCount(nextWrong);
      kit.feedback.wrong({ at: element, say: nameOfButton(button) });
      if (nextWrong === level.wrongBeforeHint) kit.hint();
      return;
    }

    doPretendEffect(button);

    live.current = { ...live.current, busy: true, wrongCount: 0 };
    setBusy(true);
    setWrongCount(0);
    if (currentStep === 'exit') {
      setLeaving(true);
      kit.feedback.correct({ at: element });
      kit.scope.setTimeout(() => kit.roundComplete(), EXIT_PAUSE_MS);
      return;
    }
    kit.feedback.correct({ at: element });
    kit.scope.setTimeout(() => {
      const nextIndex = live.current.stepIndex + 1;
      live.current = { ...live.current, stepIndex: nextIndex, busy: false };
      setStepIndex(nextIndex);
      setBusy(false);
    }, STEP_PAUSE_MS);
  }

  const friend = pageIndex === 0 ? level.friend : level.secondFriend;

  return (
    <div
      className='sbtn-stage'
      data-step={step}
      data-step-index={stepIndex}
      data-muted={pretendMuted}
      data-resting={busy}
    >
      <fieldset className='sbtn-toy-frame' aria-label={t(strings.pretendGame)}>
        <div className='sbtn-top-bar'>
          <button
            type='button'
            className='sbtn-btn'
            data-toy-button='exit'
            data-still-hint={glowId === 'exit'}
            aria-label={t(controls.goBack)}
            onClick={(event) => press('exit', event.currentTarget)}
          >
            <InterfaceIcon name='exit' />
          </button>
          <button
            type='button'
            className='sbtn-btn sbtn-btn-primary'
            data-toy-button='replay'
            data-still-hint={glowId === 'replay'}
            aria-label={t(controls.replay)}
            onClick={(event) => press('replay', event.currentTarget)}
          >
            <InterfaceIcon name='replay' />
          </button>
          <button
            type='button'
            className='sbtn-btn'
            data-toy-button='sound'
            data-still-hint={glowId === 'sound'}
            aria-pressed={pretendMuted}
            aria-label={t(controls.soundOff)}
            onClick={(event) => press('sound', event.currentTarget)}
          >
            <InterfaceIcon name={pretendMuted ? 'sound-off' : 'sound-on'} />
          </button>
        </div>

        <div className='sbtn-screen' data-page={pageIndex} data-replaying={replaying} data-leaving={leaving}>
          <div className='sbtn-friend'>
            <Emoji id={friend} decorative />
          </div>
          {replaying && (
            <span className='sbtn-wave' aria-hidden='true'>
              <InterfaceIcon name='replay' />
            </span>
          )}
          <div className='sbtn-dots' aria-hidden='true'>
            <span className='sbtn-dot' data-active={pageIndex === 0} />
            <span className='sbtn-dot' data-active={pageIndex === 1} />
          </div>
          <button
            type='button'
            className='sbtn-btn sbtn-btn-next'
            data-toy-button='next'
            data-still-hint={glowId === 'next'}
            aria-label={t(strings.nextPage)}
            onClick={(event) => press('next', event.currentTarget)}
          >
            <InterfaceIcon name='page-next' />
          </button>
        </div>
      </fieldset>
    </div>
  );
}
