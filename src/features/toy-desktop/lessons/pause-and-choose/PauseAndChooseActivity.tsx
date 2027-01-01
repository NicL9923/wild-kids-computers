import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { afterSpeech } from '../harness/afterSpeech.ts';
import { isTalkative } from '../harness/talkative.ts';
import {
  DESIGN_PULLS,
  TOY_CLIPS,
  type DesignPullId,
  type PauseAndChooseLevel,
  type ReflectChoiceId,
  type ToyClip,
} from './level.ts';
import { strings } from './strings.ts';
import { ToyClipScene } from './ToyClipScene.tsx';
import '../harness/screenLesson.css';
import './pauseAndChoose.css';

export const FINISH_PAUSE_MS = 1600;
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

function PauseIcon() {
  return (
    <svg className='pac-control-svg' viewBox='0 0 24 24' aria-hidden='true'>
      <rect x='5' y='4' width='5' height='16' rx='1.5' fill='currentColor' />
      <rect x='14' y='4' width='5' height='16' rx='1.5' fill='currentColor' />
    </svg>
  );
}

function PlayNextIcon() {
  return (
    <svg className='pac-control-svg' viewBox='0 0 24 24' aria-hidden='true'>
      <polygon points='4,4 15,12 4,20' fill='currentColor' />
      <rect x='17' y='4' width='3.5' height='16' rx='1' fill='currentColor' />
    </svg>
  );
}

/**
 * Healthy use and design tricks: runs an offline toy video app inside a full-stage app window
 * with drawn nature clip scenes. The child spots what makes stopping hard (autoplay, endless list,
 * bright alert dots, or a giant next button), opens Settings to switch those design pulls off, and
 * sees the calm video app that remains. No blame on the child, no fear, no real network, no timers.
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
  const [advancing, setAdvancing] = useState(false);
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

  function finishNow(button?: HTMLElement): void {
    setDone(true);
    setLit(null);
    kit.feedback.correct({ at: button });
    kit.setInstruction(strings.calmBanner, { speak: false });
    afterSpeech(kit, strings.calmBanner, FINISH_PAUSE_MS, () => kit.roundComplete());
  }

  function tapHelpfulControl(button: HTMLElement): void {
    if (phase !== 'spot' || done || advancing) return;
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
    if (phase !== 'spot' || done || advancing || spotted.includes(pull)) return;
    const nextSpotted = [...spotted, pull];
    setSpotted(nextSpotted);
    resetTries();
    if (nextSpotted.length === level.activePulls.length) {
      setAdvancing(true);
      kit.feedback.correct({ at: button });
      kit.setInstruction(PULL_META[pull].why, { speak: false });
      afterSpeech(kit, PULL_META[pull].why, FINISH_PAUSE_MS, () => {
        setAdvancing(false);
        setPhase('switch');
      });
      return;
    }
    kit.feedback.correct({ at: button, say: PULL_META[pull].why });
  }

  function toggleSetting(pull: DesignPullId, button: HTMLElement): void {
    if (phase !== 'switch' || done || advancing) return;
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
        setAdvancing(true);
        kit.feedback.correct({});
        kit.setInstruction(strings.calmBanner, { speak: false });
        afterSpeech(kit, strings.calmBanner, FINISH_PAUSE_MS, () => {
          setAdvancing(false);
          setPhase('reflect');
        });
      } else {
        // Closing settings returns to the calm video view, so center the completion check cleanly.
        finishNow();
      }
    } else {
      kit.feedback.correct({ at: button });
    }
  }

  function pickReflect(choice: ReflectChoiceId, button: HTMLElement): void {
    if (phase !== 'reflect' || done || advancing) return;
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
  const otherClips = TOY_CLIPS.filter((clip) => clip.id !== level.clip.id);
  const upNextClip = otherClips[0] ?? level.clip;
  const sidePreviewClips = otherClips.slice(0, 3);

  return (
    <div className='sl-stage pac-stage' data-phase={phase} data-resting={done}>
      <section className='sl-window pac-window' aria-label={t(strings.windowTitle)}>
        <div className='sl-title-bar pac-title-bar'>
          <span className='pac-title-group'>
            <span className='pac-app-badge' aria-hidden='true'>
              <svg viewBox='0 0 24 24' className='pac-badge-play'>
                <polygon points='8,5 19,12 8,19' fill='currentColor' />
              </svg>
            </span>
            <span className='pac-app-name'>{t(strings.windowTitle)}</span>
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
                if (done || advancing) return;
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
                      <span className='pac-switch-control'>
                        <span className='pac-toggle-track' data-on={isOn} aria-hidden='true'>
                          <span className='pac-toggle-thumb' />
                        </span>
                        <span className='pac-switch-pill' data-on={isOn}>
                          {t(isOn ? strings.switchOn : strings.switchOff)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className='pac-app-layout' data-calm={allCalm} data-reflect={phase === 'reflect'}>
              <div className='pac-main-col'>
                <div className='pac-video-frame'>
                  <div className='pac-screen-art'>
                    <ToyClipScene clipId={level.clip.id} className='pac-scene-svg' />
                    <div className='pac-scrubber' aria-hidden='true'>
                      <span className='pac-scrubber-track'>
                        <span className='pac-scrubber-fill' />
                        <span className='pac-scrubber-knob' />
                      </span>
                    </div>
                  </div>
                  <div className='pac-video-meta'>
                    <span className='pac-clip-heading'>
                      <Emoji id={level.clip.emoji} decorative className='pac-clip-icon' />
                      <span className='pac-clip-title'>{t(CLIP_TITLES[level.clip.id])}</span>
                    </span>
                    <div className='pac-controls'>
                      <button
                        type='button'
                        className='pac-control-btn'
                        data-helpful='pause'
                        {...sayName(strings.pauseButton)}
                        onClick={(event) => tapHelpfulControl(event.currentTarget)}
                      >
                        <PauseIcon />
                        <span>{t(strings.pauseButton)}</span>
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
                            <PlayNextIcon />
                            <span>{t(PULL_META['giant-next'].label)}</span>
                          </button>
                          <span className='pac-tiny-close' aria-hidden='true'>
                            {t(strings.tinyCloseLabel)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {allCalm && (
                  <output className='pac-calm-banner' data-testid='pac-calm-banner'>
                    {t(strings.calmBanner)}
                  </output>
                )}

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
              </div>

              {phase !== 'reflect' && (
                <aside className='pac-side-rail' aria-label={t(strings.upNextHeading)}>
                  <div className='pac-side-heading'>{t(strings.upNextHeading)}</div>

                  {enabled.autoplay && (
                    <button
                      type='button'
                      className='pac-pull-chip pac-autoplay-card'
                      data-pull='autoplay'
                      data-spotted={spotted.includes('autoplay')}
                      data-highlight={lit === 'autoplay'}
                      {...sayName(PULL_META.autoplay.label)}
                      onClick={(event) => tapPull('autoplay', event.currentTarget)}
                    >
                      <span className='pac-thumb-box' aria-hidden='true'>
                        <ToyClipScene clipId={upNextClip.id} className='pac-thumb-svg' />
                      </span>
                      <span className='pac-pull-copy'>
                        <span className='pac-autoplay-pill' aria-hidden='true'>
                          <PlayNextIcon />
                          <span>{t(strings.switchOn)}</span>
                        </span>
                        <span className='pac-pull-title'>{t(PULL_META.autoplay.label)}</span>
                        <span className='pac-pull-sub'>{t(CLIP_TITLES[upNextClip.id])}</span>
                      </span>
                    </button>
                  )}

                  {enabled.endless && (
                    <button
                      type='button'
                      className='pac-pull-chip pac-endless-card'
                      data-pull='endless'
                      data-spotted={spotted.includes('endless')}
                      data-highlight={lit === 'endless'}
                      {...sayName(PULL_META.endless.label)}
                      onClick={(event) => tapPull('endless', event.currentTarget)}
                    >
                      <span className='pac-pull-title'>{t(PULL_META.endless.label)}</span>
                      <span className='pac-endless-stack' aria-hidden='true'>
                        {sidePreviewClips.map((clip) => (
                          <span key={clip.id} className='pac-mini-feed-row'>
                            <span className='pac-mini-thumb'>
                              <ToyClipScene clipId={clip.id} className='pac-thumb-svg' />
                            </span>
                            <span className='pac-mini-feed-title'>{t(CLIP_TITLES[clip.id])}</span>
                          </span>
                        ))}
                      </span>
                    </button>
                  )}

                  {allCalm ? (
                    <p className='pac-calm-side-note'>{t(strings.calmSideNote)}</p>
                  ) : (
                    !enabled.endless && (
                      <div className='pac-static-queue' aria-hidden='true'>
                        {sidePreviewClips.slice(enabled.autoplay ? 1 : 0, 3).map((clip) => (
                          <div key={clip.id} className='pac-static-clip-row'>
                            <span className='pac-mini-thumb'>
                              <ToyClipScene clipId={clip.id} className='pac-thumb-svg' />
                            </span>
                            <span className='pac-static-clip-title'>{t(CLIP_TITLES[clip.id])}</span>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </aside>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
