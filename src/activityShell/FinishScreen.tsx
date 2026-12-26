import { useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect } from 'react';
import { useLocale, useT } from '../app/i18n/LocaleProvider.tsx';
import { useAudio } from '../audio/AudioProvider.tsx';
import type { ActivityDefinition } from '../core/activityKit/defineActivity.ts';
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

/**
 * The calm screen after a set of rounds: the flower, the game's own picture, one plain line about
 * what the child just did, and two equal choices: play again or go back. No score, count, or star.
 */
export function FinishScreen({ definition, onPlayAgain }: { definition: ActivityDefinition; onPlayAgain: () => void }) {
  const audio = useAudio();
  const { locale } = useLocale();
  const tr = useT();
  const navigate = useNavigate();
  const playAgainLabel = useSpokenLabel(strings.playAgain);
  const goBackLabel = useSpokenLabel(strings.goBack);
  const finishLine = finishLineFor(definition.id);
  const headingLine = audio.resolveLine([feedback.allDone], { locale });
  const detailLine = finishLine === undefined ? undefined : audio.resolveLine([finishLine], { locale });

  const speakFinish = useCallback(() => {
    const handles = finishLine === undefined ? [feedback.allDone] : [feedback.allDone, finishLine];
    void audio.speakSequence(handles, { locale });
  }, [audio, finishLine, locale]);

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
          <div className='wk-finish-detail'>
            <img className='wk-finish-game-icon' src={activityIconUrl(definition.icon)} alt='' draggable={false} />
            {detailLine !== undefined && (
              <p className='wk-finish-line wk-reading-text' lang={LOCALE_TAGS[detailLine.locale]}>
                {detailLine.text}
              </p>
            )}
          </div>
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
