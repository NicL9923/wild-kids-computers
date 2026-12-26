import { useEffect, useRef, useState } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { useInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { afterSpeech } from '../harness/afterSpeech.ts';
import { useStallHint } from '../harness/useStallHint.ts';
import {
  LaptopPicture,
  LidCloseGlyph,
  PlugArt,
  PowerOffGlyph,
  SocketArt,
  TabletPicture,
  type CarePhase,
} from './DeviceCareArt.tsx';
import type { FinalAction, WakeChargeSleepLevel } from './level.ts';
import { strings } from './strings.ts';
import './wakeChargeSleep.css';

const CHARGE_SETTLE_MS = 900;
const ROUND_END_PAUSE_MS = 1200;
const TRIES_BEFORE_HINT = 2;

const IGNORED_WAKE_KEYS = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape', 'CapsLock']);

/**
 * Wake a pretend laptop (by pressing its drawn keyboard or any real key) or tablet (by pressing
 * the physical button on its top edge), plug in its charger using useCarry, and put it to sleep
 * (or shut it down for ages 6 to 8). No reading is needed for ages 3 to 5.
 */
export default function WakeChargeSleepActivity({ level, band, kit }: ActivityProps<WakeChargeSleepLevel>) {
  const { touch } = useInputKind();
  const [phase, setPhase] = useState<CarePhase>('asleep');
  const [plugged, setPlugged] = useState(false);
  const [lit, setLit] = useState(false);
  const [finishedAs, setFinishedAs] = useState<FinalAction>('sleep');
  const tries = useRef(0);
  const spokenTouch = useRef(false);

  const showWords = band !== 'band-3-5';
  const showSideActions = phase === 'charge' || (phase === 'finish' && (level.offerShutDown || !touch));
  const tabletEdgeActive = touch && (phase === 'asleep' || (phase === 'finish' && !level.offerShutDown));

  // Keep the spoken instruction matched to the phase and device (laptop vs tablet).
  useEffect(() => {
    if (phase === 'asleep') {
      if (touch) {
        spokenTouch.current = true;
        kit.setInstruction(strings.wakeTablet);
      } else if (spokenTouch.current) {
        kit.setInstruction(strings.instruction);
      }
      return;
    }
    if (phase === 'charge') {
      kit.setInstruction(strings.charge);
      return;
    }
    if (phase === 'finish') {
      if (level.finalAction === 'shut-down') {
        kit.setInstruction(touch ? strings.turnOffTablet : strings.shutDownPrompt);
      } else {
        kit.setInstruction(
          touch ? (level.offerShutDown ? strings.sleepButtonPrompt : strings.sleepTablet) : strings.closeLid,
        );
      }
    }
  }, [phase, touch, level.finalAction, level.offerShutDown, kit]);

  useStallHint(kit, phase === 'done' || (phase === 'charge' && plugged) ? null : phase, () => {
    if (lit) return;
    setLit(true);
    kit.hint(feedback.hereItIs);
  });

  function resetTries(): void {
    tries.current = 0;
    setLit(false);
  }

  function wake(at?: HTMLElement): void {
    if (phase !== 'asleep') return;
    resetTries();
    kit.play('open');
    kit.feedback.correct(at === undefined ? undefined : { at });
    setPhase('charge');
  }

  // On a laptop, pressing any regular key also wakes the sleeping computer.
  useEffect(() => {
    if (phase !== 'asleep') return undefined;
    return kit.scope.listen(document, 'keydown', (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || IGNORED_WAKE_KEYS.has(event.key)) return;
      if (event.target instanceof Element && event.target.closest('button') !== null) return;
      event.preventDefault();
      wake();
    });
  });

  const carry = useCarry<'plug', 'socket'>(kit, {
    kind: 'targets',
    accepts: (item, target) => item === 'plug' && target === 'socket',
    onDrop: () => {
      if (phase !== 'charge' || plugged) return;
      setPlugged(true);
      resetTries();
      kit.play('snap');
      kit.feedback.correct({});
      kit.setInstruction(strings.pluggedIn, { speak: false });
      afterSpeech(kit, strings.pluggedIn, CHARGE_SETTLE_MS, () => setPhase('finish'));
    },
  });

  function finishWith(choice: FinalAction, element: HTMLElement): void {
    if (phase !== 'finish') return;
    if (choice !== level.finalAction) {
      tries.current += 1;
      const nudge =
        level.finalAction === 'shut-down'
          ? strings.nudgeShutDown
          : touch
            ? level.offerShutDown
              ? strings.nudgeSleepButton
              : strings.nudgeSleepTablet
            : strings.nudgeCloseLid;
      kit.feedback.wrong({ at: element, say: nudge });
      if (tries.current >= TRIES_BEFORE_HINT && !lit) {
        setLit(true);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    resetTries();
    setFinishedAs(choice);
    setPhase('done');
    kit.play('close');
    const endLine = choice === 'shut-down' ? strings.shutDownNow : strings.sleepingNow;
    kit.feedback.correct({ at: element });
    kit.setInstruction(endLine, { speak: false });
    afterSpeech(kit, endLine, ROUND_END_PAUSE_MS, () => kit.roundComplete());
  }

  const shutDownWanted = level.finalAction === 'shut-down';

  return (
    <div className='wcs-stage' data-phase={phase} data-device-kind={touch ? 'tablet' : 'laptop'}>
      <section className='wcs-card' aria-label={t(strings.deviceScene)} data-has-actions={showSideActions}>
        <div className='wcs-visual'>
          <div className='wcs-device-wrap'>
            {touch ? (
              <TabletPicture
                phase={phase}
                charged={plugged}
                shutDown={finishedAs === 'shut-down'}
                theme={level.theme}
                showTopButton={tabletEdgeActive}
              />
            ) : (
              <LaptopPicture
                phase={phase}
                charged={plugged}
                shutDown={finishedAs === 'shut-down'}
                theme={level.theme}
                highlightKeys={phase === 'asleep' && lit}
              />
            )}

            {/* Physical power button mounted flush on the top-right edge of the tablet bezel */}
            {touch && phase === 'asleep' && (
              <button
                type='button'
                className='wcs-edge-button'
                data-wake-button
                data-highlight={lit}
                aria-label={t(strings.topButtonLabel)}
                onClick={(event) => wake(event.currentTarget)}
              >
                <span className='wcs-edge-cap' aria-hidden='true' />
              </button>
            )}

            {touch && phase === 'finish' && !level.offerShutDown && (
              <button
                type='button'
                className='wcs-edge-button'
                data-sleep-button
                data-highlight={lit}
                aria-label={t(strings.topButtonLabel)}
                onClick={(event) => finishWith('sleep', event.currentTarget)}
              >
                <span className='wcs-edge-cap' aria-hidden='true' />
              </button>
            )}

            {/* On a laptop, pressing the keys drawn right on the laptop wakes it up */}
            {!touch && phase === 'asleep' && (
              <button
                type='button'
                className='wcs-laptop-keys-btn'
                data-wake-button
                data-highlight={lit}
                aria-label={t(strings.wakeKeyLabel)}
                onClick={(event) => wake(event.currentTarget)}
              />
            )}
          </div>
        </div>

        {showSideActions && (
          <div className='wcs-actions'>
            {phase === 'charge' && (
              <div className='wcs-charge-row'>
                <button
                  type='button'
                  className='wcs-plug'
                  data-plug
                  data-highlight={lit && carry.carried === null}
                  aria-label={t(strings.plugLabel)}
                  disabled={plugged}
                  {...carry.item('plug')}
                >
                  <PlugArt />
                </button>
                <button
                  type='button'
                  className='wcs-socket'
                  data-socket
                  data-plugged={plugged}
                  data-highlight={lit && carry.carried !== null}
                  aria-label={t(strings.socketLabel)}
                  {...carry.target('socket')}
                >
                  <SocketArt plugged={plugged} />
                </button>
              </div>
            )}

            {phase === 'finish' && (level.offerShutDown || !touch) && (
              <div className='wcs-finish-row'>
                <button
                  type='button'
                  className='wcs-action'
                  data-sleep-button
                  data-highlight={lit && !shutDownWanted}
                  aria-label={t(touch ? strings.sleepLabel : strings.closeLidLabel)}
                  onClick={(event) => finishWith('sleep', event.currentTarget)}
                >
                  {touch ? <Emoji id='moon' decorative className='wcs-btn-emoji' /> : <LidCloseGlyph />}
                  {showWords && <span>{t(touch ? strings.sleepLabel : strings.closeLidLabel)}</span>}
                </button>
                {level.offerShutDown && (
                  <button
                    type='button'
                    className='wcs-action'
                    data-shutdown-button
                    data-highlight={lit && shutDownWanted}
                    aria-label={t(strings.shutDownLabel)}
                    onClick={(event) => finishWith('shut-down', event.currentTarget)}
                  >
                    <PowerOffGlyph />
                    {showWords && <span>{t(strings.shutDownLabel)}</span>}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
