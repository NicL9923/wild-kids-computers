import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { isTalkative } from '../harness/talkative.ts';
import {
  DESIGN_PULLS,
  type DesignPullId,
  type PauseAndChooseLevel,
  type ReflectChoiceId,
  type ToyClip,
} from './level.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './pauseAndChoose.css';

const FINISH_PAUSE_MS = 1600;
const TRIES_BEFORE_HINT = 2;

const CLIP_TITLES: Readonly<Record<ToyClip['id'], StringHandle>> = {
  otters: strings.clipOtters,
  clouds: strings.clipClouds,
  frogs: strings.clipFrogs,
  bread: strings.clipBread,
  kites: strings.clipKites,
  snails: strings.clipSnails,
};

const PULL_META: Readonly<Record<DesignPullId, { label: SpokenHandle; setting: SpokenHandle; why: SpokenHandle }>> = {
  autoplay: {
    label: strings.pullAutoplayLabel,
    setting: strings.settingAutoplay,
    why: strings.whyAutoplay,
  },
  endless: {
    label: strings.pullEndlessLabel,
    setting: strings.settingEndless,
    why: strings.whyEndless,
  },
  alert: {
    label: strings.pullAlertLabel,
    setting: strings.settingAlert,
    why: strings.whyAlert,
  },
  'giant-next': {
    label: strings.pullGiantNextLabel,
    setting: strings.settingGiantNext,
    why: strings.whyGiantNext,
  },
};

const REFLECT_LABELS: Readonly<Record<ReflectChoiceId, SpokenHandle>> = {
  right: strings.reflectRight,
  colors: strings.reflectWrongColors,
  sound: strings.reflectWrongSound,
};

type Phase = 'spot' | 'switch' | 'reflect';

/**
 * Healthy use and design tricks: runs an offline toy video app inside a toy window. The child
 * spots what makes stopping hard (autoplay, endless list, bright alert dots, or a giant next
 * button), opens Settings to switch those design pulls off, and sees the calm app that remains.
 * No blame on the child, no fear, no real network, no timers.
 */
export default function PauseAndChooseActivity({ level, band, kit }: ActivityProps<PauseAndChooseLevel>) {
  const [phase, setPhase] = useState<Phase>('spot');
  const [spotted, setSpotted] = useState<readonly DesignPullId[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [enabled, setEnabled] = useState<Readonly<Record<DesignPullId, boolean>>>(() => ({
    autoplay: level.activePulls.includes('autoplay'),
    endless: level.activePulls.includes('endless'),
    alert: level.activePulls.includes('alert'),
    'giant-next': level.activePulls.includes('giant-next'),
  }));
  const [lit, setLit] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const tries = useRef(0);

  const talkative = isTalkative(band);
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  useEffect(() => {
    if (phase === 'spot') {
      kit.setInstruction(level.activePulls.length > 1 ? strings.instructionTwo : strings.instruction);
    } else if (phase === 'switch') {
      kit.setInstruction(level.activePulls.length > 1 ? strings.switchInstructionTwo : strings.switchInstruction);
    } else {
      kit.setInstruction(strings.reflectInstruction);
    }
  }, [phase, level.activePulls.length, kit]);

  function resetTries(): void {
    tries.current = 0;
    setLit(null);
  }

  function finishNow(button: HTMLElement): void {
    setDone(true);
    setLit(null);
    kit.feedback.correct({ at: button, say: strings.calmBanner });
    kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
  }

  function tapHelpfulControl(button: HTMLElement): void {
    if (phase !== 'spot' || done) return;
    tries.current += 1;
    kit.feedback.wrong({ at: button, say: strings.helpfulControlNudge });
    if (tries.current >= TRIES_BEFORE_HINT) {
      const nextPull = level.activePulls.find((p) => !spotted.includes(p));
      if (nextPull !== undefined) {
        setLit(nextPull);
        kit.hint(feedback.hereItIs);
      }
    }
  }

  function tapPull(pull: DesignPullId, button: HTMLElement): void {
    if (phase !== 'spot' || done || spotted.includes(pull)) return;
    const nextSpotted = [...spotted, pull];
    setSpotted(nextSpotted);
    resetTries();
    kit.feedback.correct({ at: button, say: PULL_META[pull].why });
    if (nextSpotted.length === level.activePulls.length) {
      setPhase('switch');
    }
  }

  function toggleSetting(pull: DesignPullId, button: HTMLElement): void {
    if (phase !== 'switch' || done) return;
    if (!enabled[pull]) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.wrongSettingNudge });
      if (tries.current >= TRIES_BEFORE_HINT) {
        const remaining = level.activePulls.find((p) => enabled[p]);
        if (remaining !== undefined) {
          setLit(`setting:${remaining}`);
          kit.hint(feedback.hereItIs);
        }
      }
      return;
    }
    const nextEnabled = { ...enabled, [pull]: false };
    setEnabled(nextEnabled);
    resetTries();
    kit.play('pop');
    const allOff = level.activePulls.every((p) => !nextEnabled[p]);
    if (allOff) {
      setSettingsOpen(false);
      if (level.askReflect) {
        kit.feedback.correct({ at: button, say: strings.calmBanner });
        setPhase('reflect');
      } else {
        finishNow(button);
      }
    } else {
      kit.feedback.correct({ at: button });
    }
  }

  function pickReflect(choice: ReflectChoiceId, button: HTMLElement): void {
    if (phase !== 'reflect' || done) return;
    if (choice !== 'right') {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.reflectTryAgain });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLit('reflect:right');
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    finishNow(button);
  }

  const allCalm = level.activePulls.every((p) => !enabled[p]);

  return (
    <div className='sl-stage pac-stage' data-phase={phase} data-resting={done}>
      <section className='sl-window pac-window' aria-label={t(strings.windowTitle)}>
        <div className='sl-title-bar pac-title-bar'>
          <span className='pac-title-group'>
            <Emoji id='tv' decorative className='pac-title-icon' />
            <span>{t(strings.windowTitle)}</span>
          </span>
          <div className='pac-bar-actions'>
            {enabled.alert && (
              <button
                type='button'
                className='pac-pull-chip pac-alert-chip'
                data-pull='alert'
                data-spotted={spotted.includes('alert')}
                data-highlight={lit === 'alert'}
                {...sayName(PULL_META.alert.label)}
                onClick={(event) => tapPull('alert', event.currentTarget)}
              >
                <span className='pac-red-dot' aria-hidden='true' />
                <Emoji id='bell' decorative className='pac-mini-icon' />
                <span>{t(PULL_META.alert.label)}</span>
              </button>
            )}
            <button
              type='button'
              className='pac-settings-btn'
              data-action='open-settings'
              data-highlight={phase === 'switch' && !settingsOpen}
              aria-expanded={settingsOpen}
              {...sayName(strings.settingsButton)}
              onClick={() => {
                if (phase === 'spot') {
                  void kit.speak(strings.helpfulControlNudge);
                  return;
                }
                setSettingsOpen((open) => !open);
              }}
            >
              <Emoji id='gear' decorative className='pac-mini-icon' />
              <span>{t(strings.settingsButton)}</span>
            </button>
          </div>
        </div>

        <div className='sl-body pac-body'>
          {settingsOpen ? (
            <div className='pac-settings-panel' data-testid='pac-settings'>
              <div className='pac-settings-head'>
                <h2 className='pac-settings-title'>{t(strings.settingsHeading)}</h2>
                <button type='button' className='sl-button pac-back-btn' onClick={() => setSettingsOpen(false)}>
                  {t(strings.backToVideo)}
                </button>
              </div>
              <div className='pac-switch-list'>
                {DESIGN_PULLS.map((pull) => {
                  const isOn = enabled[pull];
                  return (
                    <button
                      key={pull}
                      type='button'
                      role='switch'
                      aria-checked={isOn}
                      className='pac-switch-row'
                      data-setting={pull}
                      data-on={isOn}
                      data-highlight={lit === `setting:${pull}` || (phase === 'switch' && isOn)}
                      {...sayName(PULL_META[pull].setting)}
                      onClick={(event) => toggleSetting(pull, event.currentTarget)}
                    >
                      <span className='pac-switch-label'>{t(PULL_META[pull].setting)}</span>
                      <span className='pac-switch-pill' data-on={isOn}>
                        {t(isOn ? strings.switchOn : strings.switchOff)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div className='pac-player'>
                <div className='pac-screen-art'>
                  <Emoji id={level.clip.emoji} decorative className='pac-clip-emoji' />
                  <span className='pac-clip-title'>{t(CLIP_TITLES[level.clip.id])}</span>
                </div>

                <div className='pac-controls'>
                  <button
                    type='button'
                    className='pac-control-btn'
                    data-helpful='pause'
                    {...sayName(strings.pauseButton)}
                    onClick={(event) => tapHelpfulControl(event.currentTarget)}
                  >
                    {t(strings.pauseButton)}
                  </button>
                  <button
                    type='button'
                    className='pac-control-btn'
                    data-helpful='volume'
                    {...sayName(strings.volumeLabel)}
                    onClick={(event) => tapHelpfulControl(event.currentTarget)}
                  >
                    <Emoji id='speaker' decorative className='pac-mini-icon' />
                    <span>{t(strings.volumeLabel)}</span>
                  </button>

                  {enabled['giant-next'] && (
                    <div className='pac-giant-wrap'>
                      <button
                        type='button'
                        className='pac-pull-chip pac-giant-next'
                        data-pull='giant-next'
                        data-spotted={spotted.includes('giant-next')}
                        data-highlight={lit === 'giant-next'}
                        {...sayName(PULL_META['giant-next'].label)}
                        onClick={(event) => tapPull('giant-next', event.currentTarget)}
                      >
                        {t(PULL_META['giant-next'].label)}
                      </button>
                      <span className='pac-tiny-close' aria-hidden='true'>
                        {t(strings.tinyCloseLabel)}
                      </span>
                    </div>
                  )}
                </div>

                {enabled.autoplay && (
                  <button
                    type='button'
                    className='pac-pull-chip pac-autoplay-bar'
                    data-pull='autoplay'
                    data-spotted={spotted.includes('autoplay')}
                    data-highlight={lit === 'autoplay'}
                    {...sayName(PULL_META.autoplay.label)}
                    onClick={(event) => tapPull('autoplay', event.currentTarget)}
                  >
                    {t(PULL_META.autoplay.label)}
                  </button>
                )}

                {enabled.endless && (
                  <button
                    type='button'
                    className='pac-pull-chip pac-endless-bar'
                    data-pull='endless'
                    data-spotted={spotted.includes('endless')}
                    data-highlight={lit === 'endless'}
                    {...sayName(PULL_META.endless.label)}
                    onClick={(event) => tapPull('endless', event.currentTarget)}
                  >
                    {t(PULL_META.endless.label)}
                  </button>
                )}

                {allCalm && (
                  <output className='pac-calm-banner' data-testid='pac-calm-banner'>
                    {t(strings.calmBanner)}
                  </output>
                )}
              </div>

              {phase === 'reflect' && (
                <div className='pac-reflect-list' data-testid='pac-reflect'>
                  {level.reflectChoices.map((choice) => (
                    <button
                      key={choice}
                      type='button'
                      className='sl-button pac-reflect-choice'
                      data-reflect-choice={choice}
                      data-highlight={lit === `reflect:${choice}`}
                      {...sayName(REFLECT_LABELS[choice])}
                      onClick={(event) => pickReflect(choice, event.currentTarget)}
                    >
                      {t(REFLECT_LABELS[choice])}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
