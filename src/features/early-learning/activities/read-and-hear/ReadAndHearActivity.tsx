import { useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { CheckMark } from '../../reading/CheckMark.tsx';
import { graphemesOf, soundStepsOfWord } from '../../reading/phonics.ts';
import type { ReadAndHearLevel } from './level.ts';
import { strings, wordHandle } from './strings.ts';
import '../../choice/choice.css';
import '../../reading/reading.css';
import './readAndHear.css';

const HEAR_LABELS = [strings.hearSpeaker1, strings.hearSpeaker2, strings.hearSpeaker3] as const;
const PICK_LABELS = [strings.pickSpeaker1, strings.pickSpeaker2, strings.pickSpeaker3] as const;

/**
 * Displays a printed word silently with no picture, and three speaker cards below. Each card lets
 * the child listen to its voice freely and then press its pick button to choose it. After two
 * misses, the word sounds out grapheme by grapheme and the matching speaker stands out.
 */
export default function ReadAndHearActivity({ level, kit }: ActivityProps<ReadAndHearLevel>) {
  const answerHandle = wordHandle(level.answer);
  const graphemes = graphemesOf(level.answer);
  const soundSteps = soundStepsOfWord(level.answer);
  const [heard, setHeard] = useState<ReadonlySet<string>>(() => new Set());
  const [playing, setPlaying] = useState<string | null>(null);

  const round = useChoiceRound(kit, {
    choices: level.speakers.length,
    answer: level.answer,
    onRight: [answerHandle],
    onWrong: (word) => [wordHandle(word)],
    explain: [...soundSteps.map((step) => [step.sound]), [answerHandle]],
  });

  const litGraphemes = round.explaining !== null ? (soundSteps[round.explaining]?.indices ?? []) : [];

  function hearSpeaker(word: string): void {
    setHeard((prev) => new Set(prev).add(word));
    setPlaying(word);
    void kit.speakSequence([wordHandle(word)], (index) => {
      if (index === -1) setPlaying((current) => (current === word ? null : current));
    });
  }

  return (
    <div className='rd-stage rh-stage' data-answer={level.answer}>
      <div className='rd-prompt rh-word-card' data-word-card>
        <p className='rh-word' data-read-word>
          {graphemes.map((chunk, index) => (
            // A word's graphemes can repeat, so the position is each chunk's identity.
            <span key={index} data-lit={litGraphemes.includes(index)}>
              {chunk}
            </span>
          ))}
        </p>
      </div>
      <fieldset className='rh-speakers' aria-label={t(strings.speakers)}>
        {level.speakers.map((word, index) => {
          const btnProps = round.button(word, [wordHandle(word)]);
          const hearLabel = HEAR_LABELS[index] ?? strings.hearSpeaker1;
          const pickLabel = PICK_LABELS[index] ?? strings.pickSpeaker1;
          const isTried = btnProps['data-tried'];
          const isAnswer = btnProps['data-answer'];
          const isHint = btnProps['data-hint'];
          return (
            <div
              key={word}
              className='rh-speaker-card'
              data-heard={heard.has(word)}
              data-playing={playing === word}
              data-card-tried={isTried}
              data-card-answer={isAnswer}
              data-card-hint={isHint}
            >
              <button
                type='button'
                className='rd-listen rh-hear-button'
                data-hear={word}
                aria-label={t(hearLabel)}
                onClick={() => hearSpeaker(word)}
              >
                <Emoji id='speaker' decorative />
              </button>
              <button
                type='button'
                className='el-choice rh-pick-button'
                data-choice={word}
                aria-label={t(pickLabel)}
                {...btnProps}
              >
                {isAnswer ? <CheckMark className='rh-check-icon' /> : t(strings.pickLabel)}
              </button>
            </div>
          );
        })}
      </fieldset>
    </div>
  );
}
