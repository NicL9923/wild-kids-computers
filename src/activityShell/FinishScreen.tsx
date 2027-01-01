import { useNavigate } from '@tanstack/react-router';
import { use, useCallback, useEffect, useSyncExternalStore } from 'react';
import { useLocale, useT } from '../app/i18n/LocaleProvider.tsx';
import { togetherLineFor } from '../app/parent-corner/togetherLines.ts';
import { SessionContext } from '../app/session/sessionContext.ts';
import { useAudio } from '../audio/AudioProvider.tsx';
import type { ActivityDefinition } from '../core/activityKit/defineActivity.ts';
import type { Band } from '../core/bands.ts';
import type { SpokenHandle } from '../core/strings/defineStrings.ts';
import { strings as controls } from '../core/strings/shared/controls.ts';
import { strings as feedback } from '../core/strings/shared/feedback.ts';
import { LOCALE_TAGS } from '../core/strings/locale.ts';
import { Button } from '../components/ui/Button.tsx';
import { CalmPanel } from '../components/ui/CalmPanel.tsx';
import { IconButton } from '../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../components/ui/InterfaceIcon.tsx';
import { activityIconUrl } from './activityIcon.ts';
import { finishLineFor } from './finishLines.ts';
import { AREA_PATH } from './paths.ts';
import { MuteControl } from './ShellControls.tsx';
import { strings } from './strings.ts';
import { useSpokenLabel } from './useSpokenLabel.ts';

const noopSubscribe = () => () => undefined;

/**
 * The calm screen after a set of rounds: the flower, the game's own picture, one plain line about
 * what the child just did, and two equal choices: play again or go back. For ages 3 to 5, also
 * speaks and quietly shows the activity's "try together" idea for a grown-up nearby without ever
 * blocking or delaying leaving. No score, count, or star.
 */
export function FinishScreen({
  definition,
  onPlayAgain,
  band,
}: {
  definition: ActivityDefinition;
  onPlayAgain: () => void;
  /** Optional band override for tests; defaults to the active profile's band from session. */
  band?: Band;
}) {
  const audio = useAudio();
  const { locale } = useLocale();
  const tr = useT();
  const navigate = useNavigate();
  const store = use(SessionContext);
  const sessionBand = useSyncExternalStore(
    store === null ? noopSubscribe : store.subscribe,
    () => store?.getSnapshot().theme.band ?? null,
  );
  const activeBand = band ?? sessionBand;
  const playAgainLabel = useSpokenLabel(strings.playAgain);
  const goBackLabel = useSpokenLabel(strings.goBack);
  const finishLine = finishLineFor(definition);
  const togetherHandle = activeBand === 'band-3-5' ? togetherLineFor(definition) : undefined;
  const headingLine = audio.resolveLine([feedback.allDone], { locale });
  const detailLine = finishLine === undefined ? undefined : audio.resolveLine([finishLine], { locale });
  const togetherLead =
    togetherHandle === undefined ? undefined : audio.resolveLine([strings.tryWithGrownUp], { locale });
  const togetherLeadText = togetherLead === undefined ? undefined : `${togetherLead.text} `;
  const togetherSpoken = togetherHandle?.kind === 'spoken' ? togetherHandle : undefined;
  const togetherTextLine =
    togetherHandle === undefined
      ? undefined
      : togetherSpoken !== undefined
        ? audio.resolveLine([togetherSpoken], { locale })
        : { text: tr(togetherHandle), locale };

  const speakFinish = useCallback(() => {
    const handles: SpokenHandle[] = [feedback.allDone];
    if (finishLine !== undefined) handles.push(finishLine);
    if (togetherHandle !== undefined) {
      handles.push(strings.tryWithGrownUp);
      if (togetherSpoken !== undefined) handles.push(togetherSpoken);
    }
    void audio.speakSequence(handles, { locale });
  }, [audio, finishLine, locale, togetherHandle, togetherSpoken]);

  useEffect(() => {
    speakFinish();
  }, [speakFinish]);

  return (
    <div className='wk-finish' data-screen='finish' data-activity={definition.id}>
      <div className='wk-finish-start'>
        <IconButton
          label={tr(controls.replay)}
          icon={<InterfaceIcon name='replay' />}
          variant='primary'
          data-control='replay'
          onClick={speakFinish}
        />
      </div>
      <div className='wk-finish-end'>
        <MuteControl />
      </div>
      <CalmPanel
        picture='finish'
        heading={headingLine.text}
        headingLang={LOCALE_TAGS[headingLine.locale]}
        detail={
          <>
            <div className='wk-finish-detail'>
              <img className='wk-finish-game-icon' src={activityIconUrl(definition.icon)} alt='' draggable={false} />
              {detailLine !== undefined && (
                <p className='wk-finish-line wk-reading-text' lang={LOCALE_TAGS[detailLine.locale]}>
                  {detailLine.text}
                </p>
              )}
            </div>
            {togetherLead !== undefined && togetherLeadText !== undefined && togetherTextLine !== undefined && (
              <p className='wk-finish-together' data-finish-together='true'>
                <span className='wk-finish-together-lead' lang={LOCALE_TAGS[togetherLead.locale]}>
                  {togetherLeadText}
                </span>
                <span lang={LOCALE_TAGS[togetherTextLine.locale]}>{togetherTextLine.text}</span>
              </p>
            )}
          </>
        }
        actions={
          <>
            <Button
              variant='primary'
              icon={<InterfaceIcon name='play-again' />}
              onClick={onPlayAgain}
              {...playAgainLabel}
            >
              {tr(strings.playAgain)}
            </Button>
            <Button
              variant='primary'
              icon={<InterfaceIcon name='exit' />}
              onClick={() => void navigate({ to: AREA_PATH(definition.area) })}
              {...goBackLabel}
            >
              {tr(strings.goBack)}
            </Button>
          </>
        }
      />
    </div>
  );
}
