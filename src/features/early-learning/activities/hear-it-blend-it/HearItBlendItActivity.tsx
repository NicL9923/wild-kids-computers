import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { englishText, t } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { soundsOfWord } from '../../reading/phonics.ts';
import type { HearItBlendItLevel } from './level.ts';
import { strings } from './strings.ts';
import '../../reading/reading.css';
import './hearItBlendIt.css';

/**
 * Plays a word's sounds one at a time while lighting up one dot per sound. The child picks the
 * picture that matches the blended word. When right, the dots close together and the whole word
 * is spoken. Zero reading is required.
 */
export default function HearItBlendItActivity({ level, kit }: ActivityProps<HearItBlendItLevel>) {
  const answerWord = emojiNames[level.answer];
  const sounds = soundsOfWord(englishText(answerWord));
  const [activeDot, setActiveDot] = useState<number | null>(null);
  const interacted = useRef(false);

  useEffect(() => {
    let active = true;
    const roundSounds = soundsOfWord(englishText(emojiNames[level.answer]));
    kit.setInstruction([strings.instruction, ...roundSounds], { speak: false, shown: strings.instruction });
    // Run on the next tick so the shell's mount instruction does not cancel the dot-lit sequence,
    // and guard against StrictMode's throwaway first mount.
    kit.scope.setTimeout(() => {
      if (!active || interacted.current) return;
      void kit.speakSequence([strings.instruction, ...roundSounds], (index) => {
        if (!active || kit.scope.disposed || interacted.current) return;
        const dot = index - 1;
        setActiveDot(dot >= 0 && dot < roundSounds.length ? dot : null);
      });
    }, 0);
    return () => {
      active = false;
    };
  }, [kit, level.answer]);

  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [answerWord],
    onWrong: (word) => {
      interacted.current = true;
      return [emojiNames[word]];
    },
    explain: [...sounds.map((sound) => [sound]), [answerWord]],
  });

  function replaySounds(): void {
    interacted.current = true;
    void kit.speakSequence(sounds, (index) => {
      setActiveDot(index >= 0 && index < sounds.length ? index : null);
    });
  }

  const litDot = round.explaining !== null && round.explaining < sounds.length ? round.explaining : activeDot;

  return (
    <div className='rd-stage hb-stage' data-answer={level.answer}>
      <div className='rd-prompt hb-prompt'>
        <button
          type='button'
          className='rd-listen'
          data-control='hear'
          aria-label={t(strings.hearAgain)}
          onClick={replaySounds}
        >
          <Emoji id='speaker' decorative />
        </button>
        <div className='hb-dots' data-blended={round.answered || round.explaining === sounds.length} aria-hidden='true'>
          {sounds.map((sound, index) => (
            <span
              key={`${sound.id}-${String(index)}`}
              className='hb-dot'
              data-dot={index}
              data-lit={litDot === index}
            />
          ))}
        </div>
      </div>
      <ChoiceRow
        items={level.choices.map((word) => ({
          key: word,
          content: <Emoji id={word} decorative />,
          name: t(emojiNames[word]),
          say: [emojiNames[word]],
        }))}
        round={round}
        kit={kit}
        label={t(strings.pictures)}
        kind='picture'
      />
    </div>
  );
}
